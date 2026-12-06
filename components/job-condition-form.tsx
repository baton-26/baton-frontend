"use client";
import { issueBoardNumber } from "@/app/jobs/_lib/actions";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePreviewValue, writePreviewValue } from "./preview-storage";
import { WorkRegionPicker } from "./work-region-picker";
import { useOwnerAcademy } from "./owner/academy-context";
import { mainAcademyId, statusLabel } from "./owner/academy-types";
import { resolveWorkRegion } from "./work-regions";
import { OtherSubjectField } from "./other-subject-field";
import {
  ArrowLeft,
  ArrowRight,
  Check,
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
  GRADES,
  LESSONS,
  SegmentedChoice,
  SUBJECTS,
  WeeklyTimeInputs,
} from "./condition-controls";

import {
  DRAFT_KEY,
  OWNER_EXAMPLES,
  PUBLISHED_KEY,
  OTHER_SUBJECT,
  SAMPLE_DRAFT,
  jobRows,
  readStoredJob,
  useJobSnapshot,
  type JobConditions,
} from "./job-conditions";
import { newPostingRequestKey } from "./job-identifiers";
import { readDayTimes, timeErrors } from "./weekly-hours";

/** Check required selections and cross-field constraints before opening the review step. */
function validateJob(job: JobConditions) {
  const errors: Record<string, string> = {};
  if (!job.title.trim()) errors.title = "구인 제목을 입력해 주세요.";
  if (!job.subjects.length) errors.subjects = "과목을 하나 이상 선택해 주세요.";
  if (job.subjects.includes(OTHER_SUBJECT) && !job.otherSubjectName.trim())
    errors.otherSubjectName = "기타 과목명을 입력해 주세요.";
  if (!job.grades.length)
    errors.grades = "대상 학년을 하나 이상 선택해 주세요.";
  if (!resolveWorkRegion(job.region).full)
    errors.region = "근무할 읍·면·동을 선택해 주세요.";
  if (!job.startFlexible && !job.startDate)
    errors.startDate =
      "근무 시작 예정일을 선택하거나 협의 가능을 체크해 주세요.";
  if (
    job.duration === "단기 근무" &&
    (!job.endDate || (!job.startFlexible && job.endDate <= job.startDate))
  )
    errors.endDate = "근무 시작 예정일보다 늦은 종료일을 선택해 주세요.";
  if (!job.deadline) errors.deadline = "모집 마감일을 선택해 주세요.";
  else if (!job.startFlexible && job.startDate && job.deadline > job.startDate)
    errors.deadline =
      "모집 마감일은 근무 시작 예정일 이전 또는 같은 날로 선택해 주세요.";
  if (!Number.isInteger(Number(job.people)) || Number(job.people) < 1)
    errors.people = "모집 인원은 1명 이상의 정수로 입력해 주세요.";
  if (!job.days.length) errors.days = "근무 요일을 하나 이상 선택해 주세요.";
  Object.assign(errors, timeErrors(job.days, job.dayTimes));
  if (
    !job.payMin ||
    Number(job.payMin) <= 0 ||
    !job.payMax ||
    Number(job.payMax) < Number(job.payMin)
  )
    errors.pay = "급여 하한은 0보다 크게, 상한은 하한 이상으로 입력해 주세요.";
  if (!job.description.trim())
    errors.description = "담당 수업과 필수 조건을 입력해 주세요.";
  return errors;
}

/** Build the owner form from structured conditions and reflect every selection in the review. */
export function JobConditionForm({
  state,
  jobId = "job-101",
}: {
  state?: string;
  jobId?: string;
}) {
  const router = useRouter();
  const { academy } = useOwnerAcademy();
  const published = useJobSnapshot(jobId);
  const editing = state === "edit";
  const draftKey =
    DRAFT_KEY +
    (editing
      ? ":edit:" + jobId
      : academy.id === mainAcademyId
        ? ":new"
        : ":new:" + academy.id);
  const legacyKey = DRAFT_KEY + ":" + (editing ? jobId : "job-101");
  const currentDraft = usePreviewValue(draftKey);
  const legacyDraft = usePreviewValue(legacyKey);
  const draft =
    currentDraft ??
    (editing || academy.id === mainAcademyId ? legacyDraft : null);
  const activeDraft = useRef<{ key: string; raw: string } | null>(null);
  const academyRegion = academy.region;
  const submitting = useRef(false);
  const registrationKey = useRef<string | null>(null);
  const [edited, setJob] = useState<JobConditions | null>(null);
  const initial =
    state === "edit"
      ? published
      : state === "error"
        ? { ...SAMPLE_DRAFT, title: "", subjects: [], region: "" }
        : { ...SAMPLE_DRAFT, region: academyRegion };
  const job = edited ?? initial;
  const otherSubjectInput = useRef<HTMLInputElement>(null);
  const hasOtherSubject = job.subjects.includes(OTHER_SUBJECT);
  const [errors, setErrors] = useState<Record<string, string>>(() =>
    state === "error" ? validateJob(job) : {},
  );
  const [review, setReview] = useState(false);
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

  /** 불러오거나 직접 저장한 버전만 정리해 다른 탭의 새 초안을 보존한다. */
  function clearActiveDraft() {
    const active = activeDraft.current;
    if (active && localStorage.getItem(active.key) === active.raw)
      writePreviewValue(active.key, null);
    activeDraft.current = null;
  }

  /** Persist a local draft only after an explicit save action. */
  function saveDraft() {
    try {
      const raw = JSON.stringify(job);
      writePreviewValue(draftKey, raw);
      if (activeDraft.current?.key === legacyKey) clearActiveDraft();
      activeDraft.current = { key: draftKey, raw };
      setMessage(
        "이 브라우저에 임시 저장했어요. 다음에 이어서 작성할 수 있습니다.",
      );
    } catch {
      setMessage("임시 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.");
    }
  }

  /** Restore a saved draft without silently replacing the currently visible sample. */
  function restoreDraft() {
    try {
      const stored = draft;
      if (stored) {
        setJob(readStoredJob(stored));
        activeDraft.current = {
          key: currentDraft ? draftKey : legacyKey,
          raw: stored,
        };
        setErrors({});
        setMessage("임시 저장한 조건을 불러왔어요.");
      }
    } catch {
      setMessage("저장한 초안을 불러오지 못했어요.");
    }
  }

  /** 검토 또는 등록 직전의 조건을 검사하고 첫 번째 오류로 포커스를 옮긴다. */
  function canSubmitJob() {
    const next = validateJob(job);
    setErrors(next);
    if (Object.keys(next).length) {
      setReview(false);
      requestAnimationFrame(() => {
        const field = document.querySelector<HTMLElement>(
          ".cf-invalid input, .cf-invalid button, .cf-invalid textarea, .wr-trigger[data-invalid]",
        );
        field?.focus();
        field?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
      return false;
    }
    return true;
  }

  /** 필수 입력을 마쳤으면 모집 전 검토 창을 연다. */
  function openReview() {
    if (canSubmitJob()) setReview(true);
  }

  /** 공개 가능 상태는 공고 하나의 저장으로 전환하고 수정 시 최초 게시 시각을 유지한다. */
  async function confirmReview() {
    if (submitting.current || !canSubmitJob()) return;
    submitting.current = true;
    try {
      registrationKey.current ??= newPostingRequestKey();
      // 계정 없는 이전 시연도 이 기기에 저장할 수 있지만 공개 번호는 발급하지 않는다.
      const issued = editing
        ? jobId
        : await issueBoardNumber(registrationKey.current, academy.id);
      if (issued === false) {
        submitting.current = false;
        setReview(false);
        setMessage("선택한 학원의 인증이 완료된 뒤 모집을 시작할 수 있어요.");
        router.refresh();
        return;
      }
      const id = issued ?? "local-" + registrationKey.current;
      const key = PUBLISHED_KEY + ":" + id;
      const previous = localStorage.getItem(key);
      const original = previous && JSON.parse(previous);
      const publishedAt =
        original?.publishedAt ??
        OWNER_EXAMPLES[id]?.publishedAt ??
        new Date().toISOString();
      writePreviewValue(
        key,
        JSON.stringify({
          ...job,
          academyId: academy.id,
          otherSubjectName: job.otherSubjectName.trim(),
          publishedAt,
        }),
      );
      // 게시가 끝났으면 초안 정리 실패 때문에 같은 공고를 재등록하지 않는다.
      try {
        clearActiveDraft();
      } catch {
        /* 저장된 공고는 계속 열 수 있다. */
      }
      setReview(false);
      router.push(`/owner/jobs/${id}`);
    } catch {
      submitting.current = false;
      setMessage("조건을 저장하지 못했어요. 다시 시도해 주세요.");
      setReview(false);
    }
  }

  return (
    <div className="cf-form-page">
      <a className="cf-back" href="/owner">
        <ArrowLeft size={15} /> 내 구인으로
      </a>
      <div className="svc-page-heading">
        <div>
          <div className="svc-label">구인 관리 / 새 구인</div>
          <h1>{state === "edit" ? "구인 조건 수정" : "구인 조건 작성"}</h1>
          <p>조건을 선택하면 미리보기에 바로 반영돼요.</p>
        </div>
        <span className="cf-draft-badge">모집 초안</span>
      </div>
      <div className="cf-form-intro">
        <span>
          <b>*</b> 필수 입력
        </span>
        <span>
          <ShieldCheck size={15} /> {academy.label} ·{" "}
          {statusLabel[academy.status]}
        </span>
      </div>
      {academy.status !== "approved" && (
        <p className="cf-draft-notice">
          이 학원은 초안을 저장할 수 있어요. 인증이 완료되면 모집을 시작할 수
          있어요.
        </p>
      )}
      {draft && (
        <div className="cf-draft-notice">
          <span>이 브라우저에 저장한 초안이 있어요.</span>
          <button type="button" onClick={restoreDraft}>
            이어서 작성
          </button>
        </div>
      )}
      {Object.keys(errors).length > 0 && (
        <div className="cf-error-summary" role="alert">
          <b>{Object.keys(errors).length}개 항목을 확인해 주세요</b>
          <span>표시된 안내에 따라 수정한 뒤 다시 검토할 수 있어요.</span>
        </div>
      )}
      <div className="cf-layout">
        <div className="cf-form-stack">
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
              label="대상 학년"
              required
              error={errors.grades}
              hint="여러 학년을 함께 선택할 수 있어요."
            >
              <ChoicePopover
                label="대상 학년"
                options={GRADES}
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
                options={["장기 근무", "단기 근무", "협의 가능"]}
                value={job.duration}
                onChange={(value) => update("duration", value)}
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
                max={job.startFlexible ? undefined : job.startDate}
                value={job.deadline}
                onChange={(event) => update("deadline", event.target.value)}
              />
            </ConditionField>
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
                급여 단위를 바꾸면 금액을 다시 입력해 주세요. 후보의 희망 급여와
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
                options={[
                  "경력 무관",
                  "신입 가능",
                  "1년 이상",
                  "3년 이상",
                  "5년 이상",
                  "10년 이상",
                ]}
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
                <p>‘필수’ 조건은 후보를 확인할 때 우선 비교해요.</p>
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
          <div className="cf-save-bar">
            <span>모집 시작 전 조건을 한 번 더 확인해요.</span>
            <div>
              <button
                type="button"
                className="cf-button quiet"
                onClick={saveDraft}
              >
                임시 저장
              </button>
              <button
                type="button"
                className="cf-button primary"
                onClick={openReview}
              >
                입력 내용 검토 <ArrowRight size={16} />
              </button>
            </div>
          </div>
          <p className="cf-save-message" role="status">
            {message}
          </p>
        </div>
        <ConditionPreview
          title={job.title || "구인 제목 입력 전"}
          subtitle="익명 구인 조건 · 모집 초안"
          rows={jobRows(job)}
        >
          <div className="cf-preview-footnote">
            <MapPin size={14} /> 상세 주소는 공개 동의 전 표시하지 않아요.
          </div>
        </ConditionPreview>
      </div>
      <ConditionDialog
        open={review}
        onClose={() => setReview(false)}
        title={
          state === "edit"
            ? "수정한 조건을 저장할까요?"
            : "이 조건으로 모집을 시작할까요?"
        }
      >
        <p className="cf-review-description">{job.title}</p>
        <dl className="cf-review-rows">
          {[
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
            onClick={() => setReview(false)}
          >
            돌아가서 수정
          </button>
          <button
            type="button"
            className="cf-button primary"
            disabled={!editing && academy.status !== "approved"}
            onClick={confirmReview}
          >
            <Check size={16} />{" "}
            {state === "edit" ? "수정 내용 저장" : "모집 시작"}
          </button>
        </div>
      </ConditionDialog>
    </div>
  );
}
