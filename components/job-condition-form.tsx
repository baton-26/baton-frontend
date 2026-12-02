"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { usePreviewValue, writePreviewValue } from "./preview-storage";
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
  displayDate,
  DUTIES,
  GRADES,
  LESSONS,
  REGIONS,
  SegmentedChoice,
  SUBJECTS,
  TimeRange,
} from "./condition-controls";

const DRAFT_KEY = "baton:job-draft:v2";
const PUBLISHED_KEY = "baton:job-preview:v2";
export const DEFAULT_JOB = {
  title: "중등 수학 정규 강사",
  subjects: ["수학"],
  grades: ["중1", "중2", "중3"],
  lesson: "정규 강의",
  region: "구미시 인동동",
  duration: "장기 근무",
  startDate: "2027-01-04",
  endDate: "",
  startFlexible: false,
  deadline: "2026-12-20",
  people: "1",
  days: ["월", "수", "금"],
  startTime: "16:00",
  endTime: "20:00",
  payUnit: "월급",
  payMin: "220",
  payMax: "250",
  experience: "1년 이상",
  duties: ["교재 연구", "학생 상담"],
  description: "중등 수학 내신 수업 가능, 수업 준비 및 학생 피드백",
  note: "급여는 경력에 따라 협의 가능합니다.",
  flexibility: {
    "과목·학년": "필수",
    "근무 일정": "필수",
    "근무 기간": "필수",
    급여: "협의 가능",
    "필요 경력": "필수",
    "수업 외 업무": "협의 가능",
  } as Record<string, string>,
};
const ENGLISH_JOB = {
  ...DEFAULT_JOB,
  title: "초등 영어 파트 강사",
  subjects: ["영어"],
  grades: ["초4", "초5", "초6"],
  lesson: "파트 강의",
  days: ["화", "목"],
  startTime: "14:00",
  endTime: "18:00",
  payUnit: "시급",
  payMin: "2.8",
  payMax: "3.2",
  description: "초등 영어 수업, 수업 준비 및 학생 피드백",
};
/** 구인 작성과 검토 화면에서 공유하는 조건 값이다. */
export type JobConditions = typeof DEFAULT_JOB;

const SAMPLE_DRAFT: JobConditions = {
  ...DEFAULT_JOB,
  title: "중등 수학·과학 정규 강사",
  subjects: ["수학", "과학"],
  description: "중등 수학·과학 내신 수업, 수업 준비 및 학생 피드백",
};

/** Read both the original single-subject drafts and the current multi-subject format. */
function readStoredJob(raw: string): JobConditions {
  const saved = JSON.parse(raw);
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    throw new Error("구인 조건을 읽을 수 없습니다.");
  }

  const { subject, subjects, ...conditions } = saved;
  const selected = Array.isArray(subjects) ? subjects : [subject];
  return {
    ...DEFAULT_JOB,
    ...conditions,
    subjects: SUBJECTS.filter((option) => selected.includes(option)),
  };
}

/** Show all selected subjects and grades on separate lines wherever a job is reviewed. */
export function jobTeachingRows(job: JobConditions): [string, string][] {
  return [
    ["과목", job.subjects.join(" · ") || "선택 전"],
    ["대상 학년", job.grades.join(" · ") || "선택 전"],
  ];
}

/** Convert the selected pay basis into a consistent readable amount. */
export function jobPay(job: JobConditions) {
  const basis =
    job.payUnit === "월급" ? "월" : job.payUnit === "시급" ? "시급" : "회당";
  return `${basis} ${job.payMin || "—"}–${job.payMax || "—"}만 원 · 세전`;
}

/** Reuse the same values in the preview, review step, and saved job detail. */
export function jobRows(job: JobConditions): [string, string][] {
  return [
    ["지역", job.region],
    ...jobTeachingRows(job),
    ["형태·기간", `${job.lesson} · ${job.duration}`],
    [
      "일정",
      `${job.days.join("·") || "요일 선택 전"} ${job.startTime}–${job.endTime}`,
    ],
    ["급여", jobPay(job)],
    [
      "근무 시작 예정일",
      job.startFlexible ? "협의 가능" : displayDate(job.startDate),
    ],
    ...(job.duration === "단기 근무"
      ? [["종료일", displayDate(job.endDate)] as [string, string]]
      : []),
    ["모집", `${job.people || "—"}명 · ${displayDate(job.deadline)} 마감`],
  ];
}

/** Restore the explicit preview publication without treating it as a server-side record. */
export function useJobSnapshot(jobId = "job-101") {
  const stored = usePreviewValue(PUBLISHED_KEY + ":" + jobId);
  if (stored) {
    try {
      return readStoredJob(stored);
    } catch {
      /* 이전 형식 또는 손상된 초안은 예시로 표시한다. */
    }
  }
  return jobId === "job-102" ? ENGLISH_JOB : DEFAULT_JOB;
}

/** Check required selections and cross-field constraints before opening the review step. */
function validateJob(job: JobConditions) {
  const errors: Record<string, string> = {};
  if (!job.title.trim()) errors.title = "구인 제목을 입력해 주세요.";
  if (!job.subjects.length) errors.subjects = "과목을 하나 이상 선택해 주세요.";
  if (!job.grades.length)
    errors.grades = "대상 학년을 하나 이상 선택해 주세요.";
  if (!job.region) errors.region = "근무 지역을 선택해 주세요.";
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
  if (!job.startTime || !job.endTime || job.startTime >= job.endTime)
    errors.time = "종료 시간은 시작 시간보다 늦어야 합니다.";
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
  const published = useJobSnapshot(jobId);
  const draftKey = DRAFT_KEY + ":" + jobId;
  const draft = usePreviewValue(draftKey);
  const [edited, setJob] = useState<JobConditions | null>(null);
  const initial =
    state === "edit"
      ? published
      : state === "error"
        ? { ...SAMPLE_DRAFT, title: "", subjects: [], region: "" }
        : SAMPLE_DRAFT;
  const job = edited ?? initial;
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
    setJob((current) => ({ ...(current ?? initial), [key]: value }));
    setMessage("");
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      if (key === "startTime" || key === "endTime") delete next.time;
      if (key === "payMin" || key === "payMax") delete next.pay;
      return next;
    });
  }

  /** Persist a local draft only after an explicit save action. */
  function saveDraft() {
    try {
      writePreviewValue(draftKey, JSON.stringify(job));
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
      const stored = localStorage.getItem(draftKey);
      if (stored) {
        setJob(readStoredJob(stored));
        setErrors({});
        setMessage("임시 저장한 조건을 불러왔어요.");
      }
    } catch {
      setMessage("저장한 초안을 불러오지 못했어요.");
    }
  }

  /** Stop on invalid values and move focus to the first field that needs attention. */
  function openReview() {
    const next = validateJob(job);
    setErrors(next);
    if (Object.keys(next).length) {
      requestAnimationFrame(() => {
        const field = document.querySelector<HTMLElement>(
          ".cf-invalid input, .cf-invalid button, .cf-invalid textarea",
        );
        field?.focus();
        field?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    } else setReview(true);
  }

  /** Carry the reviewed conditions into the next prototype screen. */
  function confirmReview() {
    try {
      writePreviewValue(PUBLISHED_KEY + ":" + jobId, JSON.stringify(job));
      writePreviewValue(draftKey, null);
      setReview(false);
      router.push(`/owner/jobs/${jobId}`);
    } catch {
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
          <ShieldCheck size={15} /> 학원 인증 완료 · 구인 조건은 비공개로
          제안돼요
        </span>
      </div>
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
              hint="담당할 과목을 하나 이상 선택해 주세요."
            >
              <ChoicePopover
                label="과목"
                options={SUBJECTS}
                values={job.subjects}
                onChange={(values) => update("subjects", values)}
                invalid={Boolean(errors.subjects)}
              />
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
              error={errors.region}
              hint="등록한 학원의 지역을 기본으로 표시해요."
            >
              <ChoicePopover
                label="근무 지역"
                options={REGIONS}
                values={job.region ? [job.region] : []}
                onChange={(value) => update("region", value[0] || "")}
                search
                single
                invalid={Boolean(errors.region)}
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
            <ConditionField
              label="근무 요일"
              required
              error={errors.days}
              hint="복수 선택 가능 · 선택한 요일에 같은 시간이 적용돼요."
            >
              <DayPicker
                values={job.days}
                onChange={(value) => update("days", value)}
              />
            </ConditionField>
            <ConditionField label="근무 시간" required error={errors.time}>
              <TimeRange
                start={job.startTime}
                end={job.endTime}
                onStart={(value) => update("startTime", value)}
                onEnd={(value) => update("endTime", value)}
              />
            </ConditionField>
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
            구인은 공개 검색되지 않습니다. 모집 시작 후 익명 후보를 확인하고
            개별 제안을 보낼 수 있어요.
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
