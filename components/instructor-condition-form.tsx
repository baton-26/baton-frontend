"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ShieldCheck } from "lucide-react";
import {
  saveExcludedSchools,
  saveInstructorProfile,
} from "@/app/instructor/_lib/profile-actions";
import { usePreviewValue } from "./preview-storage";
import { ChangeDialog } from "./member/condition-change";
import type { ChangeReview } from "./member/condition-revision";
import { WorkRegionPicker } from "./work-region-picker";
import { readPreferredRegions, resolveWorkRegion } from "./work-regions";
import {
  ChoicePopover,
  ConditionField,
  ConditionPreview,
  ConditionSection,
  ConditionSelect,
  DayPicker,
  DUTIES,
  LESSONS,
  SegmentedChoice,
  WeeklyTimeInputs,
  displayDate,
} from "./condition-controls";
import { readDayTimes, timeErrors, weeklySummary } from "./weekly-hours";
import {
  DURATIONS,
  FLEXIBILITY,
  LEGACY_PROFILE_KEY,
  PAY_UNITS,
  preferredPay,
  readLegacyProfile,
  instructorRegionSummary,
  teachingRows,
  type InstructorProfile,
  type ProfileErrors,
} from "./instructor/profile";
import { TeachingFields, ExcludedSchools } from "./instructor/profile-rows";
import { focusHeading, ProfileResult } from "./instructor/profile-result";
import "./instructor/profile.css";

/** 디자인 상태 링크를 열면 해당 입력만 예시로 채운다. 편집·저장은 일반 화면과 동일하다. */
function exampleState(
  profile: InstructorProfile,
  state?: string,
): InstructorProfile {
  if (state === "profile-change" || state === "interview-changed")
    return { ...profile, payMin: "250" };
  if (state === "contact") return { ...profile, scope: "연락처 010-0000-0000" };
  if (state === "short") return { ...profile, duration: "단기" };
  if (state === "exclude" && !profile.excluded.length)
    return {
      ...profile,
      excluded: [
        { id: "school-example", name: "", municipality: "", phone: "" },
      ],
    };
  return profile;
}

/** 과목별 담당 대상과 비공개 제외 목록을 편집하고 명시적 저장 때만 서버에 보낸다. */
export function InstructorConditionForm({
  initial,
  revision,
  context,
  state,
  initialErrors,
  initialChange,
}: {
  initial: InstructorProfile;
  revision: number;
  context: string;
  state?: string;
  initialErrors: ProfileErrors;
  initialChange?: ChangeReview | null;
}) {
  const router = useRouter();
  const legacy = usePreviewValue(LEGACY_PROFILE_KEY);
  const [savedRevision, setSavedRevision] = useState(revision);
  const [approvedOther, setApprovedOther] = useState(initial.otherSubjectName);
  const [edited, setProfile] = useState<InstructorProfile | null>(null);
  const baseline =
    context === "demo" && revision === 0 && legacy
      ? readLegacyProfile(legacy)
      : initial;
  const profile = edited ?? exampleState(baseline, state);
  const { paths: selectedRegions, legacy: legacyRegions } =
    readPreferredRegions(profile.regions);
  const pendingAreas = legacyRegions.map(
    (path) => resolveWorkRegion(path).full,
  );
  const [errors, setErrors] = useState<ProfileErrors>(initialErrors);
  const [saved, setSaved] = useState<"profile" | "excluded" | null>(null);
  const [failure, setFailure] = useState<"profile" | "excluded" | null>(null);
  const [onlyExcluded, setOnlyExcluded] = useState(false);
  const [changeReview, setChangeReview] = useState<ChangeReview | null>(
    initialChange ?? null,
  );
  const [conflict, setConflict] = useState(false);
  const [pending, startTransition] = useTransition();
  const submitting = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const id =
      state === "exclude"
        ? "excluded-academies"
        : state === "short"
          ? "end-date"
          : state === "contact"
            ? "profile-scope"
            : undefined;
    if (id)
      document
        .getElementById(id)
        ?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [state]);

  /** 함께 변하는 필드를 한 번에 바꾸며 현재 입력과 관련된 오류만 지운다. */
  function change(
    patch: Partial<InstructorProfile>,
    clear = Object.keys(patch),
  ) {
    setProfile((current) => ({ ...(current ?? profile), ...patch }));
    setFailure(null);
    if (patch.excluded) setSaved(null);
    setErrors((current) => {
      const result = { ...current };
      delete result.form;
      for (const field of Object.keys(result)) {
        if (
          clear.some((key) =>
            key.endsWith(".*")
              ? field.startsWith(key.slice(0, -1))
              : field === key,
          )
        )
          delete result[field];
      }
      if (patch.days || patch.dayTimes) {
        const remaining = timeErrors(
          patch.days ?? profile.days,
          patch.dayTimes ?? profile.dayTimes,
        );
        for (const field of Object.keys(result))
          if (field.startsWith("time-") && !remaining[field])
            delete result[field];
      }
      return result;
    });
  }

  /** 단일 입력을 갱신하고 기간·요일의 종속 필드를 함께 정리한다. */
  function update<K extends keyof InstructorProfile>(
    key: K,
    value: InstructorProfile[K],
  ) {
    const patch: Partial<InstructorProfile> = { [key]: value };
    if (patch.days) patch.dayTimes = readDayTimes(patch.days, profile.dayTimes);
    if (patch.duration && patch.duration !== "단기") patch.endDate = "";
    change(patch);
  }

  /** 검증과 저장이 끝날 때까지 중복 제출을 막고 실패하면 같은 값으로 다시 시도할 수 있게 한다. */
  function saveProfile(confirmation?: string, exclusionsOnly = false) {
    if (submitting.current || conflict) return;
    submitting.current = true;
    setOnlyExcluded(exclusionsOnly);
    setFailure(null);
    setSaved(null);
    startTransition(async () => {
      try {
        /** 같은 브라우저의 첫 체험 저장도 한 번씩 처리해 다른 탭과 저장 공간을 공유한다. */
        function submit() {
          if (exclusionsOnly)
            return saveExcludedSchools(
              profile.excluded,
              savedRevision,
              context,
            );
          return saveInstructorProfile(
            profile,
            savedRevision,
            context,
            confirmation,
          );
        }
        const result =
          context === "demo" && savedRevision === 0 && navigator.locks
            ? await navigator.locks.request(
                "baton-instructor-first-save",
                submit,
              )
            : await submit();
        if (result.kind === "review") {
          setChangeReview(result.review);
          return;
        }
        setChangeReview(null);
        if (result.kind === "invalid") {
          if (result.errors.form) {
            setFailure("profile");
            return;
          }
          setErrors((current) =>
            exclusionsOnly ? { ...current, ...result.errors } : result.errors,
          );
          requestAnimationFrame(() =>
            (exclusionsOnly
              ? form.current?.querySelector("#excluded-academies")
              : form.current
            )
              ?.querySelector<HTMLElement>(
                ".cf-invalid input, .cf-invalid select, .cf-invalid textarea, .cf-invalid button, [data-invalid]",
              )
              ?.focus(),
          );
        } else if (result.kind === "conflict") {
          setConflict(true);
        } else if (result.kind === "denied") {
          window.location.reload();
        } else {
          setSavedRevision(result.state.revision);
          if (exclusionsOnly) {
            change({ excluded: result.state.profile.excluded }, ["excluded.*"]);
            setSaved("excluded");
          } else {
            setProfile(result.state.profile);
            setApprovedOther(result.state.profile.otherSubjectName);
            setErrors({});
            setSaved("profile");
            if (state) router.replace("/instructor/profile", { scroll: false });
          }
        }
      } catch {
        setChangeReview(null);
        setFailure(exclusionsOnly ? "excluded" : "profile");
      } finally {
        submitting.current = false;
      }
    });
  }

  if (saved === "profile")
    return (
      <ProfileResult
        profile={profile}
        onBack={() => {
          setSaved(null);
          requestAnimationFrame(() =>
            focusHeading(form.current?.querySelector("h1") ?? null),
          );
        }}
      />
    );
  const timeSummary = weeklySummary(profile.days, profile.dayTimes);
  return (
    <form
      ref={form}
      className="cf-form-page ip-editor"
      onSubmit={(event) => {
        event.preventDefault();
        saveProfile();
      }}
      noValidate
    >
      <div className="svc-page-heading">
        <div>
          <div className="svc-label">내 프로필 / 희망 조건</div>
          <h1 tabIndex={-1}>어떤 수업을 찾고 계신가요?</h1>
          <p>희망 조건을 선택하면 학원에 보이는 익명 프로필에 반영돼요.</p>
        </div>
        <span className="cf-draft-badge">
          <ShieldCheck size={14} /> 익명 프로필
        </span>
      </div>
      <div className="cf-form-intro">
        <span>
          <b>*</b> 필수 입력
        </span>
        <span>경력은 본인 입력 정보이며, 서류 확인과 구분돼요.</span>
      </div>
      {context !== "demo" && savedRevision === 0 && legacy && !edited && (
        <button
          type="button"
          className="cf-button outline"
          onClick={() => {
            setProfile(readLegacyProfile(legacy));
            setErrors({});
            setSaved(null);
            setFailure(null);
          }}
        >
          이 브라우저의 이전 희망 조건 불러오기
        </button>
      )}
      {Object.keys(errors).length > 0 && (
        <div className="cf-error-summary" role="alert">
          <b>{Object.keys(errors).length}개 항목을 확인해 주세요</b>
          <span>
            {errors.form || "입력 안내를 확인하고 다시 저장해 주세요."}
          </span>
        </div>
      )}
      <div className="cf-layout">
        <fieldset
          className="cf-form-stack"
          disabled={pending}
          aria-label="내 희망 조건"
        >
          <ConditionSection
            number={1}
            title="수업 경험"
            description="가르칠 수 있는 과목과 학년, 수업 경력을 알려주세요."
          >
            <TeachingFields
              rows={profile.teaching}
              otherName={profile.otherSubjectName}
              errors={errors}
              onChange={(teaching, otherSubjectName, clear) =>
                change({ teaching, otherSubjectName }, clear)
              }
            />
            <ConditionField
              label="수업 경력"
              error={errors.experience}
              required
              wide
              hint="본인 입력 · 경력 서류 확인 전"
            >
              <div className="cf-experience">
                <ConditionSelect
                  label="경력 연수"
                  options={Array.from(
                    { length: 41 },
                    (_, index) => `${index}년`,
                  )}
                  value={`${profile.years}년`}
                  onChange={(value) => update("years", value.replace("년", ""))}
                />
                <ConditionSelect
                  label="경력 개월"
                  options={Array.from(
                    { length: 12 },
                    (_, index) => `${index}개월`,
                  )}
                  value={`${profile.months}개월`}
                  onChange={(value) =>
                    update("months", value.replace("개월", ""))
                  }
                />
              </div>
            </ConditionField>
            <ConditionField label="희망 근무 지역" required wide>
              <WorkRegionPicker
                multiple
                values={selectedRegions}
                error={errors.regions}
                onChange={(value, clearedArea) => {
                  const retained = legacyRegions.filter(
                    (path) => resolveWorkRegion(path).parents !== clearedArea,
                  );
                  update("regions", [
                    ...value.filter((path) => !pendingAreas.includes(path)),
                    ...retained,
                  ]);
                }}
              />
              {legacyRegions.map((path) => {
                const target = resolveWorkRegion(path);
                const others = profile.regions.filter((item) => item !== path);
                return (
                  <div className="wr-legacy" key={path}>
                    <span>이전 선택 · {path}</span>
                    {target.former && (
                      <>
                        <p>
                          확인하기 전까지 기존 분동만 희망 지역으로 유지해요.
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            update("regions", [...others, target.full])
                          }
                        >
                          {target.locality} 전체로 변경
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => update("regions", others)}
                    >
                      이전 선택 해제
                    </button>
                  </div>
                );
              })}
            </ConditionField>
            <ConditionField label="수업 소개" wide error={errors.scope}>
              <textarea
                id="profile-scope"
                aria-label="수업 소개"
                aria-invalid={Boolean(errors.scope)}
                rows={2}
                value={profile.scope}
                onChange={(event) => update("scope", event.target.value)}
              />
            </ConditionField>
          </ConditionSection>
          <ConditionSection
            number={2}
            title="가능한 일정"
            description="요일과 시간을 선택해 주세요. 요일마다 다른 시간도 설정할 수 있어요."
          >
            <ConditionField
              label="가능한 요일"
              required
              wide
              error={errors.days}
            >
              <DayPicker
                values={profile.days}
                onChange={(value) => update("days", value)}
              />
            </ConditionField>
            <WeeklyTimeInputs
              label="요일별 가능 시간"
              days={profile.days}
              times={profile.dayTimes}
              errors={errors}
              onChange={(value) => update("dayTimes", value)}
            />
            <ConditionField
              label="일정 추가 안내"
              wide
              error={errors.scheduleNote}
            >
              <input
                aria-label="일정 추가 안내"
                aria-invalid={Boolean(errors.scheduleNote)}
                value={profile.scheduleNote}
                onChange={(event) => update("scheduleNote", event.target.value)}
              />
            </ConditionField>
          </ConditionSection>
          <ConditionSection
            number={3}
            title="희망 근무 조건"
            description="희망하는 조건과 협의할 수 있는 범위를 선택해 주세요."
          >
            <ConditionField label="수업 형태" required error={errors.lesson}>
              <ConditionSelect
                label="수업 형태"
                options={[...LESSONS, "협의 가능"]}
                value={profile.lesson}
                onChange={(value) => update("lesson", value)}
              />
            </ConditionField>
            <ConditionField label="희망 기간" required error={errors.duration}>
              <SegmentedChoice
                label="희망 기간"
                options={DURATIONS}
                value={profile.duration}
                onChange={(value) => update("duration", value)}
              />
            </ConditionField>
            {profile.duration === "단기" && (
              <ConditionField
                label="종료 가능일 (선택)"
                error={errors.endDate}
                wide
              >
                <input
                  id="end-date"
                  type="date"
                  aria-label="종료 가능일 (선택)"
                  aria-invalid={Boolean(errors.endDate)}
                  min={
                    (!profile.startFlexible && profile.startDate) || undefined
                  }
                  value={profile.endDate}
                  onChange={(event) => update("endDate", event.target.value)}
                />
              </ConditionField>
            )}
            <ConditionField label="급여 단위" required error={errors.payUnit}>
              <ConditionSelect
                label="급여 단위"
                options={PAY_UNITS}
                value={profile.payUnit}
                onChange={(payUnit) => change({ payUnit, payMin: "" })}
              />
            </ConditionField>
            <ConditionField
              label="희망 최소 급여"
              required
              hint="세전 금액 기준"
              error={errors.payMin}
            >
              <div className="cf-unit-input">
                <input
                  type="number"
                  aria-label="희망 최소 급여"
                  min="0.01"
                  step="0.01"
                  value={profile.payMin}
                  placeholder={profile.payUnit === "월급" ? "예: 240" : "예: 3"}
                  onChange={(event) => update("payMin", event.target.value)}
                />
                <span>만 원</span>
              </div>
            </ConditionField>
            <ConditionField
              label="시작 가능일"
              required
              error={errors.startDate}
            >
              <input
                type="date"
                aria-label="시작 가능일"
                disabled={profile.startFlexible}
                value={profile.startDate}
                onChange={(event) => update("startDate", event.target.value)}
              />
            </ConditionField>
            <ConditionField label="가능한 수업 외 업무" error={errors.duties}>
              <ChoicePopover
                label="가능한 수업 외 업무"
                options={DUTIES}
                values={profile.duties}
                onChange={(value) => update("duties", value)}
              />
            </ConditionField>
            <div className="cf-flexibility cf-wide">
              <h3>조건별 협의 여부</h3>
              <div className="cf-flexibility-grid">
                {FLEXIBILITY.map((label) => (
                  <ConditionField key={label} label={label}>
                    <SegmentedChoice
                      label={`${label} 협의 여부`}
                      options={["필수", "협의 가능"]}
                      value={profile.flexibility[label]}
                      onChange={(next) =>
                        update("flexibility", {
                          ...profile.flexibility,
                          [label]: next,
                        })
                      }
                    />
                  </ConditionField>
                ))}
              </div>
            </div>
            <label className="cf-check">
              <input
                type="checkbox"
                checked={profile.startFlexible}
                onChange={(event) =>
                  update("startFlexible", event.target.checked)
                }
              />{" "}
              시작일 협의 가능
            </label>
          </ConditionSection>
          <ExcludedSchools
            onSave={() => saveProfile(undefined, true)}
            saved={saved === "excluded"}
            locked={conflict || pending}
            saving={pending && onlyExcluded}
            rows={profile.excluded}
            errors={errors}
            onChange={(excluded, clear) => change({ excluded }, clear)}
          />
        </fieldset>
        <ConditionPreview
          title="내 익명 프로필"
          subtitle="강사 번호는 매칭마다 새로 부여돼요."
          rows={[
            ...teachingRows(profile, approvedOther),
            ["경력", `${profile.years}년 ${profile.months}개월 · 본인 입력`],
            ["희망 근무 지역", instructorRegionSummary(profile.regions)],
            ["가능 일정", timeSummary],
            ["희망 급여", preferredPay(profile) + " · 세전"],
            [
              "시작일",
              profile.startFlexible
                ? "협의 가능"
                : displayDate(profile.startDate),
            ],
            ["수업 외 업무", profile.duties.join(" · ") || "선택 없음"],
          ]}
        >
          <div className="cf-preview-footnote">
            <ShieldCheck size={14} /> 이메일 확인됨 · 경력 미확인
          </div>
        </ConditionPreview>
      </div>
      <div className="cf-save-bar">
        <span>안내 문구만 고치면 응답과 마감은 그대로예요.</span>
        <button
          type="submit"
          className="cf-button primary"
          disabled={pending || conflict}
        >
          <Check size={16} />{" "}
          {pending && !onlyExcluded ? "저장 중…" : "희망 조건 저장"}
        </button>
      </div>
      {failure && (
        <section role="alert" className="cf-card ip-result">
          <h2 tabIndex={-1} ref={focusHeading}>
            {failure === "excluded" ? "제외 목록을" : "희망 조건을"} 저장하지
            못했어요
          </h2>
          <p>
            입력한 내용은 그대로 남아 있어요. 연결 상태를 확인하고 다시 시도해
            주세요.
          </p>
          <div className="ip-actions">
            <button
              type="button"
              className="cf-button outline"
              onClick={() => {
                setFailure(null);
                const target =
                  failure === "excluded"
                    ? "#excluded-academies input, #excluded-academies button"
                    : "input:not(:disabled)";
                form.current?.querySelector<HTMLElement>(target)?.focus();
              }}
            >
              내용 수정
            </button>
            <button
              type="button"
              className="cf-button primary"
              disabled={pending}
              onClick={() => saveProfile(undefined, failure === "excluded")}
            >
              다시 시도
            </button>
          </div>
        </section>
      )}
      <ChangeDialog
        review={changeReview}
        onRecheck={() =>
          setChangeReview(
            (current) => current && { ...current, outdated: false },
          )
        }
        role="instructor"
        busy={pending}
        onCancel={() => {
          if (!pending) setChangeReview(null);
        }}
        onConfirm={() => saveProfile(changeReview?.token)}
      />
      {conflict && (
        <div role="alert" ref={focusHeading} tabIndex={-1}>
          <p>
            다른 탭에서 희망 조건을 저장했어요. 최신 내용을 다시 불러와 주세요.
          </p>
          <button
            type="button"
            className="cf-button outline"
            onClick={() => window.location.reload()}
          >
            최신 프로필 다시 불러오기
          </button>
        </div>
      )}
    </form>
  );
}
