"use client";
import {
  reviewRecruitment,
  saveRecruitment,
  previewRecruitmentChange,
} from "@/app/owner/_lib/recruitment-actions";
import {
  effectiveState,
  recruitmentLabels,
  validateJob,
  type OwnerRecruitment,
} from "./recruitment";
import { AUDIENCES, EXPERIENCE } from "./job-options";
import { announceAcademyChange } from "./owner/academy-context";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePreviewValue, writePreviewValue } from "./preview-storage";
import { ChangeDialog } from "./member/condition-change";
import type { ChangeReview } from "./member/condition-revision";
import { WorkRegionPicker } from "./work-region-picker";
import { useOwnerAcademy } from "./owner/academy-context";
import { mainAcademyId, statusLabel } from "./owner/academy-types";
import { OtherSubjectField } from "./other-subject-field";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import {
  ChoicePopover,
  ConditionDialog,
  ConditionField,
  ConditionPreview,
  ConditionSection,
  ConditionSelect,
  DayPicker,
  DUTIES,
  LESSONS,
  SegmentedChoice,
  SUBJECTS,
  WeeklyTimeInputs,
} from "./condition-controls";

import {
  DRAFT_KEY,
  PUBLISHED_KEY,
  OTHER_SUBJECT,
  SAMPLE_DRAFT,
  jobRows,
  jobChanges,
  readStoredJob,
  type JobConditions,
} from "./job-conditions";
import { newPostingRequestKey } from "./job-identifiers";
import { readDayTimes, timeErrors } from "./weekly-hours";

/** Build the owner form from structured conditions and reflect every selection in the review. */
export function JobConditionForm({
  state,
  jobId = "job-101",
  record,
  initialErrors,
  initialChange,
}: {
  state?: string;
  jobId?: string;
  record?: OwnerRecruitment;
  initialErrors?: Record<string, string>;
  initialChange?: ChangeReview | null;
}) {
  const router = useRouter();
  const { academy, academies, jobs, now, setPublished } = useOwnerAcademy();
  const [academyId, setAcademyId] = useState(record?.academyId ?? academy.id);
  const school = academies.find((a) => a.id === academyId) ?? academy;
  const postingRegion =
    school.id === academy.id ? academy.region : school.region;
  const editing = !!record && record.state !== "draft";
  const [baseVersion] = useState(record?.version);
  const stage = record ? effectiveState(record, now) : "draft";
  const legacyState = record?.version === -1 ? stage : undefined;
  const [activeDraft, setActiveDraft] = useState<{
    id: string;
    version: number;
  } | null>(
    record?.state === "draft"
      ? { id: record.id, version: record.version }
      : null,
  );
  const draftKey =
    DRAFT_KEY +
    (editing
      ? ":edit:" + jobId
      : school.id === mainAcademyId
        ? ":new"
        : ":new:" + school.id);
  const legacyKey = DRAFT_KEY + ":" + (editing ? jobId : "job-101");
  const currentDraft = usePreviewValue(draftKey);
  const legacyDraft = usePreviewValue(legacyKey);
  const localDraft =
    currentDraft ??
    (editing || school.id === mainAcademyId ? legacyDraft : null);
  const remoteDraft =
    !record && !activeDraft
      ? jobs.find((j) => j.academyId === school.id && j.state === "draft")
      : undefined;
  const draft = remoteDraft || localDraft;
  const loadedLocal = useRef<{ key: string; raw: string } | null>(null);
  const submitting = useRef(false);
  const registrationKey = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [changeReview, setChangeReview] = useState<ChangeReview | null>(
    initialChange ?? null,
  );
  const [edited, setJob] = useState<JobConditions | null>(() =>
    (state === "change" || state === "interview-changed") && record
      ? { ...record.job, payMin: "240", payMax: "260" }
      : null,
  );
  const initial: JobConditions = record?.job ?? {
    ...SAMPLE_DRAFT,
    region: postingRegion,
    ...(state === "error" ? { title: "", subjects: [], region: "" } : {}),
    ...(state === "contact"
      ? { title: "중등 수학 · 연락처 010-0000-0000" }
      : {}),
    ...(state === "short" ? { duration: "단기 근무" } : {}),
    ...(state === "review" ? { deadlineTime: "18:00" } : {}),
  };
  const job = edited ?? initial;
  const changes = editing ? jobChanges(record.job, job) : [];
  const schoolInput = useRef<HTMLSelectElement>(null);
  const [showStatus, setShowStatus] = useState(false);
  const otherSubjectInput = useRef<HTMLInputElement>(null);
  const hasOtherSubject = job.subjects.includes(OTHER_SUBJECT);
  const [errors, setErrors] = useState<Record<string, string>>(
    () => initialErrors ?? (state === "error" ? validateJob(job, now) : {}),
  );
  const [review, setReview] = useState(state === "review");
  const [message, setMessage] = useState("");
  /** Clear stale feedback for edited data; full validation runs again on review. */
  function update<K extends keyof JobConditions>(
    key: K,
    value: JobConditions[K],
  ) {
    const clearOther =
      key === "subjects" &&
      Array.isArray(value) &&
      !value.includes(OTHER_SUBJECT);
    setJob((current) => {
      const next = { ...(current ?? initial), [key]: value };
      if (key === "days")
        next.dayTimes = readDayTimes(next.days, next.dayTimes);
      if (clearOther) next.otherSubjectName = "";
      if (key === "duration" && value !== "단기 근무") next.endDate = "";
      return next;
    });
    setMessage("");
    setErrors((current) => {
      if (key === "region" && !value && current.region) return current;
      if (
        key === "otherSubjectName" &&
        typeof value === "string" &&
        !value.trim() &&
        current.otherSubjectName
      )
        return current;
      const next = { ...current };
      delete next[key];
      delete next.form;
      if (key === "deadline") delete next.deadlineTime;
      if (key === "duration") delete next.endDate;
      if (clearOther) delete next.otherSubjectName;
      if (key === "dayTimes" || key === "days") {
        const schedule = { ...job, [key]: value };
        const remaining = timeErrors(schedule.days, schedule.dayTimes);
        for (const field of Object.keys(next)) {
          if (field.startsWith("time-") && !remaining[field])
            delete next[field];
        }
      }
      if (key === "payMin" || key === "payMax") delete next.pay;
      return next;
    });
  }

  /** 소속을 고르면 이 공고의 지역만 바꾸고 나머지 작성 내용은 유지한다. */
  function chooseAcademy(id: string) {
    const next = academies.find((a) => a.id === id);
    if (!next || editing) return;
    setAcademyId(id);
    update("region", id === academy.id ? academy.region : next.region);
    setErrors({});
  }

  /** 불러온 구버전 초안만 지우고 다른 탭이 바꾼 값은 보존한다. */
  function clearLoadedDraft() {
    const saved = loadedLocal.current;
    if (saved && localStorage.getItem(saved.key) === saved.raw)
      writePreviewValue(saved.key, null);
    loadedLocal.current = null;
  }

  /** 선택한 원격 초안 또는 이 브라우저에 남은 예전 초안을 이어 쓴다. */
  function restoreDraft() {
    try {
      if (remoteDraft) {
        setActiveDraft({ id: remoteDraft.id, version: remoteDraft.version });
        setJob(remoteDraft.job);
      } else if (localDraft) {
        setJob(readStoredJob(localDraft));
        loadedLocal.current = {
          key: currentDraft ? draftKey : legacyKey,
          raw: localDraft,
        };
      }
      registrationKey.current = null;
      setChangeReview(null);
      setErrors({});
      setMessage("임시 저장한 조건을 불러왔어요.");
    } catch {
      setMessage("저장한 초안을 불러오지 못했어요.");
    }
  }

  /** 서버가 지정한 입력란에 오류를 표시하고 첫 번째 항목으로 이동한다. */
  function showErrors(next: Record<string, string>) {
    setErrors(next);
    setReview(false);
    requestAnimationFrame(() => {
      const field = document.querySelector<HTMLElement>(
        ".cf-invalid input,.cf-invalid select,.cf-invalid button,.cf-invalid textarea,.wr-trigger[data-invalid]",
      );
      field?.focus();
      field?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }

  /** 사용자가 검토를 눌렀을 때 필수 조건과 식별 정보에 대한 서버 판단을 확인한다. */
  async function openReview() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      const errors = await reviewRecruitment(
        job,
        school.id,
        false,
        editing ? jobId : undefined,
        legacyState === "closed",
      );
      if (Object.keys(errors).length) {
        showErrors(errors);
        return;
      }
      setErrors({});
      const impact =
        editing && baseVersion !== -1
          ? await previewRecruitmentChange(jobId, job)
          : null;
      if (impact) setChangeReview(impact);
      else setReview(true);
    } catch {
      showErrors({
        form: "검토하지 못했어요. 입력한 내용으로 다시 시도해 주세요.",
      });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  /** 임시 저장과 모집 확정을 구분하고 완료한 요청만 원장 홈과 게시판에 반영한다. */
  async function save(draftOnly: boolean) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (draftOnly && editing) {
        const problems = await reviewRecruitment(job, school.id, true);
        if (Object.keys(problems).length) {
          showErrors(problems);
          return;
        }
        const raw = JSON.stringify(job);
        writePreviewValue(draftKey, raw);
        loadedLocal.current = { key: draftKey, raw };
        setMessage(
          "수정 중인 조건을 임시 저장했어요. 모집 중인 공고에는 반영되지 않아요.",
        );
        return;
      }
      registrationKey.current ??= newPostingRequestKey();
      const saved = await saveRecruitment({
        confirmation: changeReview?.token,
        contextId: academy.id,
        academyId: school.id,
        id: editing ? jobId : activeDraft?.id,
        version: editing ? baseVersion : activeDraft?.version,
        legacyState,
        requestKey: registrationKey.current,
        job,
        draft: draftOnly,
      });
      if (!saved.ok) {
        if (saved.review) {
          setReview(false);
          setChangeReview(saved.review);
          return;
        }
        setChangeReview(null);
        showErrors(saved.errors);
        router.refresh();
        return;
      }
      registrationKey.current = null;
      setErrors({});
      try {
        clearLoadedDraft();
        if (!draftOnly && baseVersion === -1 && jobId !== saved.id)
          writePreviewValue(PUBLISHED_KEY + ":" + jobId, null);
      } catch {
        /* 이미 반영된 공고는 다시 발행하지 않는다. */
      }
      if (draftOnly) {
        setActiveDraft({ id: saved.id, version: saved.version });
        setJob(job);
        setMessage(
          "구인 초안을 임시 저장했어요. 다음에 이어서 작성할 수 있어요.",
        );
      } else {
        setReview(false);
        if (!editing) setPublished({ id: saved.id, version: saved.version });
        router.replace("/owner/jobs/" + saved.id);
      }
      announceAcademyChange();
    } catch {
      setChangeReview(null);
      showErrors({
        form: "조건을 저장하지 못했어요. 입력한 내용으로 다시 시도해 주세요.",
      });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="cf-form-page">
      <a className="cf-back" href={editing ? "/owner/jobs/" + jobId : "/owner"}>
        <ArrowLeft size={15} /> {editing ? "수정 취소" : "내 구인으로"}
      </a>
      <div className="svc-page-heading">
        <div>
          <div className="svc-label">
            구인 관리 / {editing ? "구인 수정" : "새 구인"}
          </div>
          <h1>{editing ? "구인 조건 수정" : "구인 조건 작성"}</h1>
          <p>
            {editing
              ? "기존 공고에 저장된 조건을 불러왔어요. 변경할 내용을 확인해 주세요."
              : activeDraft
                ? "임시 저장한 근무 지역과 구인 조건을 불러왔어요."
                : "조건을 선택하면 미리보기에 바로 반영돼요."}
          </p>
        </div>
        <span className="cf-draft-badge">{recruitmentLabels[stage]}</span>
      </div>
      <div className="cf-form-intro">
        <span>
          <b>*</b> 필수 입력
        </span>
        <span>
          <ShieldCheck size={15} /> {school.label} ·{" "}
          {statusLabel[school.status]}
        </span>
      </div>
      {!editing && school.status !== "approved" && (
        <section
          className="svc-panel jr-verification"
          aria-label="모집 시작 제한"
        >
          <h2>
            {school.status === "pending"
              ? "학원 인증을 기다리고 있어요"
              : "학원 인증이 필요해요"}
          </h2>
          <p>
            인증이 끝난 뒤 모집을 시작할 수 있어요. 작성 중인 공고는 임시 저장할
            수 있어요.
          </p>
          <div className="jr-next-actions">
            <button
              type="button"
              className="cf-button outline"
              onClick={() => setShowStatus(true)}
            >
              인증 상태 확인
            </button>
            {academies.length > 1 && (
              <button
                type="button"
                className="cf-button outline"
                onClick={() => schoolInput.current?.focus()}
              >
                다른 학원 선택
              </button>
            )}
            <button
              type="button"
              className="cf-button primary"
              disabled={busy}
              onClick={() => save(true)}
            >
              초안 임시 저장
            </button>
          </div>
          <ConditionDialog
            open={showStatus}
            onClose={() => setShowStatus(false)}
            title={school.label + " 인증 상태"}
          >
            <p className="cf-review-description">
              {statusLabel[school.status]} · 신청 {school.submissions.length}회
            </p>
            <p>
              인증 정보 변경과 보완 신청은 해당 학원의 학원 정보에서 할 수
              있어요.
            </p>
            <button
              type="button"
              className="cf-button primary"
              onClick={() => setShowStatus(false)}
            >
              구인 초안 작성
            </button>
          </ConditionDialog>
        </section>
      )}
      {draft && (
        <div className="cf-draft-notice">
          <span>
            {remoteDraft
              ? `임시 저장한 공고 · ${remoteDraft.job.title || "제목 미입력"} · ${remoteDraft.job.region || "지역 미선택"} · ${remoteDraft.job.board ? "게시판 공개" : "비공개"}`
              : "이어서 작성할 초안이 있어요."}
          </span>
          <button type="button" disabled={busy} onClick={restoreDraft}>
            이어서 작성
          </button>
        </div>
      )}
      {Object.keys(errors).length > 0 && (
        <div className="cf-error-summary" role="alert">
          <b>{Object.keys(errors).length}개 항목을 확인해 주세요</b>
          {errors.form && <p>{errors.form}</p>}
          <span>표시된 안내에 따라 수정한 뒤 다시 검토할 수 있어요.</span>
        </div>
      )}
      <div className="cf-layout">
        <div className="cf-form-stack" inert={busy} aria-busy={busy}>
          <section className="svc-panel jr-academy">
            <label htmlFor="jr-academy">
              <b>공고를 등록할 학원</b>
            </label>
            <p>
              선택한 학원의 기본 지역을 불러와요. 공고별로 변경할 수 있어요.
            </p>
            <div className="cf-select">
              <select
                ref={schoolInput}
                id="jr-academy"
                value={school.id}
                disabled={editing || busy}
                onChange={(e) => chooseAcademy(e.target.value)}
              >
                {academies.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                    {item.status === "approved"
                      ? ""
                      : " · " + statusLabel[item.status]}
                  </option>
                ))}
              </select>
              <ChevronDown size={17} />
            </div>
          </section>
          {editing && (
            <section className="svc-panel jr-edits">
              <h2>변경 내용</h2>
              {changes.length ? (
                <dl>
                  {changes.map(({ label, from, to }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        <span>변경 전</span> {from}
                      </dd>
                      <dd>
                        <span>변경 후</span> {to}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p>수정한 조건이 여기에 표시돼요.</p>
              )}
            </section>
          )}
          <ConditionSection
            number={1}
            title="담당 수업"
            description="과목과 학년을 선택하고, 어떤 수업인지 알려주세요."
          >
            <ConditionField
              label="구인 제목"
              required
              error={errors.title}
              wide
            >
              <input
                aria-label="구인 제목"
                aria-invalid={Boolean(errors.title)}
                value={job.title}
                maxLength={60}
                placeholder="예: 중등 수학 정규 강사"
                onChange={(event) => update("title", event.target.value)}
              />
            </ConditionField>
            <ConditionField
              label="과목 (복수 선택)"
              required
              error={errors.subjects}
              hint={
                hasOtherSubject
                  ? undefined
                  : "담당할 과목을 하나 이상 선택해 주세요."
              }
            >
              <ChoicePopover
                label="과목"
                options={SUBJECTS}
                values={job.subjects}
                onChange={(values) => update("subjects", values)}
                invalid={Boolean(errors.subjects)}
                detailInput={{ option: OTHER_SUBJECT, ref: otherSubjectInput }}
              />
              {hasOtherSubject && (
                <OtherSubjectField
                  inputRef={otherSubjectInput}
                  value={job.otherSubjectName}
                  error={errors.otherSubjectName}
                  onChange={(value) => update("otherSubjectName", value)}
                />
              )}
            </ConditionField>
            <ConditionField
              label="수강 대상"
              required
              error={errors.grades}
              hint="여러 학년을 함께 선택할 수 있어요."
            >
              <ChoicePopover
                label="수강 대상"
                options={AUDIENCES}
                values={job.grades}
                onChange={(value) => update("grades", value)}
                invalid={Boolean(errors.grades)}
              />
            </ConditionField>
            <ConditionField label="수업 형태" required>
              <ConditionSelect
                label="수업 형태"
                value={job.lesson}
                options={LESSONS}
                onChange={(value) => update("lesson", value)}
              />
            </ConditionField>
            <ConditionField label="모집 인원" required error={errors.people}>
              <div className="cf-unit-input">
                <input
                  type="number"
                  aria-label="모집 인원"
                  min="1"
                  step="1"
                  value={job.people}
                  onChange={(event) => update("people", event.target.value)}
                />
                <span>명</span>
              </div>
            </ConditionField>
          </ConditionSection>
          <ConditionSection
            number={2}
            title="근무 조건"
            description="지역과 일정, 급여를 정해 주세요."
          >
            <ConditionField
              label="근무 지역"
              required
              wide
              hint="학원 기본 정보의 지역을 먼저 표시해요. 이 공고의 근무지는 변경할 수 있어요."
            >
              <WorkRegionPicker
                value={job.region}
                error={errors.region}
                onChange={(value) => update("region", value)}
              />
            </ConditionField>
            <ConditionField label="근무 기간" required>
              <SegmentedChoice
                label="근무 기간"
                options={["장기", "단기", "협의 가능"]}
                value={job.duration.replace(" 근무", "")}
                onChange={(value) =>
                  update(
                    "duration",
                    value === "협의 가능" ? value : value + " 근무",
                  )
                }
              />
            </ConditionField>
            <ConditionField
              label="근무 시작 예정일"
              required
              error={errors.startDate}
            >
              <input
                type="date"
                aria-label="근무 시작 예정일"
                disabled={job.startFlexible}
                value={job.startDate}
                onChange={(event) => update("startDate", event.target.value)}
              />
              <label className="cf-check">
                <input
                  type="checkbox"
                  checked={job.startFlexible}
                  onChange={(event) =>
                    update("startFlexible", event.target.checked)
                  }
                />{" "}
                근무 시작 예정일 협의 가능
              </label>
            </ConditionField>
            {job.duration === "단기 근무" && (
              <ConditionField
                label="근무 종료일"
                required
                error={errors.endDate}
              >
                <input
                  type="date"
                  aria-label="근무 종료일"
                  min={job.startFlexible ? undefined : job.startDate}
                  value={job.endDate}
                  onChange={(event) => update("endDate", event.target.value)}
                />
              </ConditionField>
            )}
            <ConditionField
              label="모집 마감일"
              required
              error={errors.deadline}
            >
              <input
                type="date"
                aria-label="모집 마감일"
                aria-invalid={Boolean(errors.deadline)}
                max={job.startFlexible ? undefined : job.startDate}
                value={job.deadline}
                onChange={(event) => update("deadline", event.target.value)}
              />
            </ConditionField>
            <ConditionField
              label="모집 마감 시각"
              required
              error={errors.deadlineTime}
            >
              <input
                type="time"
                aria-label="모집 마감 시각"
                aria-invalid={Boolean(errors.deadlineTime)}
                value={job.deadlineTime}
                onChange={(e) => update("deadlineTime", e.target.value)}
              />
            </ConditionField>
            <p className="cf-wide cf-hint">
              한국 시간 기준이에요. 추천 응답은 이 시각까지 받을 수 있어요.
            </p>
            <ConditionField label="근무 요일" required error={errors.days} wide>
              <DayPicker
                values={job.days}
                onChange={(value) => update("days", value)}
              />
            </ConditionField>
            <WeeklyTimeInputs
              label="요일별 근무 시간"
              days={job.days}
              times={job.dayTimes}
              errors={errors}
              onChange={(value) => update("dayTimes", value)}
            />
            <div className="cf-pay-block cf-wide">
              <div className="cf-pay-heading">
                <h3>
                  급여 조건 <span>*</span>
                </h3>
                <span>세전 금액 기준</span>
              </div>
              <div className="cf-pay-grid">
                <ConditionField label="급여 단위">
                  <ConditionSelect
                    label="급여 단위"
                    value={job.payUnit}
                    options={["월급", "시급", "회당"]}
                    onChange={(value) => {
                      update("payUnit", value);
                      update("payMin", "");
                      update("payMax", "");
                    }}
                  />
                </ConditionField>
                <ConditionField label="급여 하한" error={errors.pay}>
                  <div className="cf-unit-input">
                    <input
                      aria-label="급여 하한"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={job.payMin}
                      placeholder={
                        job.payUnit === "월급" ? "예: 220" : "예: 2.8"
                      }
                      onChange={(event) => update("payMin", event.target.value)}
                    />
                    <span>만 원</span>
                  </div>
                </ConditionField>
                <ConditionField label="급여 상한">
                  <div className="cf-unit-input">
                    <input
                      aria-label="급여 상한"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={job.payMax}
                      placeholder={
                        job.payUnit === "월급" ? "예: 250" : "예: 3.2"
                      }
                      onChange={(event) => update("payMax", event.target.value)}
                    />
                    <span>만 원</span>
                  </div>
                </ConditionField>
              </div>
              <p>
                급여 단위를 바꾸면 금액을 다시 입력해 주세요. 강사의 희망 급여와
                함께 비교됩니다.
              </p>
            </div>
          </ConditionSection>
          <ConditionSection
            number={3}
            title="경력 및 협의 범위"
            description="반드시 필요한 조건과 이야기 나눌 수 있는 조건을 구분해 주세요."
          >
            <ConditionField label="필요 경력" required>
              <ConditionSelect
                label="필요 경력"
                value={job.experience}
                options={EXPERIENCE}
                onChange={(value) => update("experience", value)}
              />
            </ConditionField>
            <ConditionField label="수업 외 업무">
              <ChoicePopover
                label="수업 외 업무"
                options={DUTIES}
                values={job.duties}
                onChange={(value) => update("duties", value)}
              />
            </ConditionField>
            <ConditionField
              label="담당 수업·필수 조건"
              required
              error={errors.description}
              wide
            >
              <textarea
                aria-label="담당 수업·필수 조건"
                rows={3}
                value={job.description}
                onChange={(event) => update("description", event.target.value)}
              />
            </ConditionField>
            <div className="cf-flexibility cf-wide">
              <div>
                <h3>조건별 협의 여부</h3>
                <p>
                  원장과 강사가 모두 필수로 정한 조건이 맞지 않으면 추천되지
                  않아요.
                </p>
              </div>
              <div className="cf-flexibility-grid">
                {Object.entries(job.flexibility).map(([label, value]) => (
                  <ConditionField key={label} label={label}>
                    <SegmentedChoice
                      label={`${label} 협의 여부`}
                      options={["필수", "협의 가능"]}
                      value={value}
                      onChange={(next) =>
                        update("flexibility", {
                          ...job.flexibility,
                          [label]: next,
                        })
                      }
                    />
                  </ConditionField>
                ))}
              </div>
            </div>
            <ConditionField
              label="추가 안내"
              error={errors.note}
              hint="조정할 수 있는 범위나 수업 운영 방식을 적어 주세요."
              wide
            >
              <textarea
                aria-label="추가 안내"
                rows={2}
                value={job.note}
                onChange={(event) => update("note", event.target.value)}
              />
            </ConditionField>
          </ConditionSection>
          <section className="svc-panel jr-board">
            <label>
              <input
                type="checkbox"
                checked={job.board}
                onChange={(e) => update("board", e.target.checked)}
              />{" "}
              <b>게시판에도 공개</b>
            </label>
            <p>켜면 익명 공고 게시판에 올라가요. 꺼 두어도 추천은 진행돼요.</p>
          </section>
        </div>
        <ConditionPreview
          title={
            errors.title
              ? "구인 제목 확인 필요"
              : job.title || "구인 제목 입력 전"
          }
          subtitle={"익명 구인 조건 · " + recruitmentLabels[stage]}
          rows={jobRows(job)}
        >
          <div className="cf-preview-footnote">
            <MapPin size={14} /> 상세 주소는 공개 동의 전 표시하지 않아요.
          </div>
        </ConditionPreview>
        <div className="cf-save-bar">
          <span>모집 시작 전 조건을 한 번 더 확인해요.</span>
          <div>
            <button
              type="button"
              className="cf-button quiet"
              disabled={busy}
              onClick={() => save(true)}
            >
              임시 저장
            </button>
            <button
              type="button"
              className="cf-button primary"
              disabled={busy}
              onClick={openReview}
            >
              {editing ? "변경 내용 검토" : "입력 내용 검토"}{" "}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <p className="cf-save-message" role="status">
          {message}
        </p>
      </div>
      <ChangeDialog
        review={changeReview}
        onRecheck={() =>
          setChangeReview(
            (current) => current && { ...current, outdated: false },
          )
        }
        role="owner"
        busy={busy}
        onCancel={() => {
          if (!busy) setChangeReview(null);
        }}
        onConfirm={() => save(false)}
      />
      <ConditionDialog
        open={review}
        onClose={() => {
          if (!busy) setReview(false);
        }}
        title={
          editing
            ? "수정한 조건을 저장할까요?"
            : "이 조건으로 모집을 시작할까요?"
        }
      >
        <p className="cf-review-description">{job.title}</p>
        {editing && changes.length > 0 && (
          <div className="cf-review-notes">
            <b>기존 공고에서 달라지는 내용</b>
            {changes.map(({ label, from, to }) => (
              <p key={label}>
                {label} · {from} → {to}
              </p>
            ))}
          </div>
        )}
        <dl className="cf-review-rows">
          {[
            ["공고를 등록할 학원", school.label],
            ...jobRows(job),
            ["경력", job.experience],
            ["수업 외 업무", job.duties.join(" · ") || "선택 없음"],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="cf-review-notes">
          <b>담당 수업·필수 조건</b>
          <p>{job.description}</p>
          <b>협의 가능한 조건</b>
          <p>
            {Object.entries(job.flexibility)
              .filter(([, value]) => value === "협의 가능")
              .map(([label]) => label)
              .join(" · ") || "없음"}
          </p>
          {job.note && (
            <>
              <b>추가 안내</b>
              <p>{job.note}</p>
            </>
          )}
        </div>
        <div className="cf-review-privacy">
          <ShieldCheck size={18} />
          <span>
            게시판에서 비회원과 원장은 시·군까지, 로그인한 강사는 동네와 요일별
            시간까지 볼 수 있어요. 학원명·상세 주소·연락처는 양측 동의 전까지
            비공개예요.
          </span>
        </div>
        <div className="cf-dialog-actions">
          <button
            type="button"
            className="cf-button outline"
            disabled={busy}
            onClick={() => setReview(false)}
          >
            돌아가서 수정
          </button>
          <button
            type="button"
            className="cf-button primary"
            disabled={busy || (!editing && school.status !== "approved")}
            onClick={() => save(false)}
          >
            <Check size={16} /> {editing ? "수정 내용 저장" : "모집 시작"}
          </button>
        </div>
      </ConditionDialog>
    </div>
  );
}
