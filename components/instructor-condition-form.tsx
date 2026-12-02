"use client";

import { useState } from "react";
import { usePreviewValue, writePreviewValue } from "./preview-storage";
import { Check, ShieldCheck } from "lucide-react";
import {
  ChoicePopover,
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

const PROFILE_KEY = "baton:profile-conditions:v2";
const DEFAULT_PROFILE = {
  subject: "수학",
  grades: ["중1", "중2", "중3"],
  scope: "중등 내신, 개념·문제 풀이",
  years: "3",
  months: "6",
  regions: ["구미시 인동동", "구미시 진미동"],
  days: ["월", "수", "금"],
  startTime: "16:00",
  endTime: "20:00",
  separateTimes: false,
  dayTimes: {} as Record<string, { start: string; end: string }>,
  scheduleNote: "월·수·금 15:30 이후 시작 협의 가능",
  lesson: "정규 강의",
  duration: "장기 근무",
  payUnit: "월급",
  payMin: "240",
  startDate: "2027-01-04",
  startFlexible: true,
  duties: ["학생 상담"],
  flexibility: {
    "과목·학년": "필수",
    "희망 지역": "필수",
    "근무 일정": "협의 가능",
    급여: "필수",
    "수업 외 업무": "협의 가능",
  } as Record<string, string>,
};

/** 저장된 희망 조건을 예시 값과 결합해 새 항목을 보완한다. */
function readProfile(raw: string | null): typeof DEFAULT_PROFILE {
  try {
    return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : DEFAULT_PROFILE;
  } catch {
    return DEFAULT_PROFILE;
  }
}

/** Let instructors define matching conditions using the same language as owner job forms. */
export function InstructorConditionForm() {
  const saved = usePreviewValue(PROFILE_KEY);
  const [edited, setProfile] = useState<typeof DEFAULT_PROFILE | null>(null);
  const profile = edited ?? readProfile(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  /** Update one field without changing the instructor's separate job-seeking setting. */
  function update<K extends keyof typeof DEFAULT_PROFILE>(
    key: K,
    value: (typeof DEFAULT_PROFILE)[K],
  ) {
    setProfile((current) => ({ ...(current ?? profile), [key]: value }));
    setMessage("");
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      if (
        key === "startTime" ||
        key === "endTime" ||
        key === "dayTimes" ||
        key === "separateTimes" ||
        key === "days"
      )
        delete next.time;
      return next;
    });
  }

  /** Validate the editable range, then persist the preview without toggling job seeking. */
  function saveProfile() {
    const next: Record<string, string> = {};
    if (!profile.grades.length)
      next.grades = "담당 학년을 하나 이상 선택해 주세요.";
    if (!profile.regions.length)
      next.regions = "희망 지역을 하나 이상 선택해 주세요.";
    if (!profile.days.length)
      next.days = "가능한 요일을 하나 이상 선택해 주세요.";
    const times = profile.separateTimes
      ? profile.days.map(
          (day) =>
            profile.dayTimes[day] || {
              start: profile.startTime,
              end: profile.endTime,
            },
        )
      : [{ start: profile.startTime, end: profile.endTime }];
    if (
      times.some((time) => !time.start || !time.end || time.start >= time.end)
    )
      next.time = "각 요일의 종료 시간은 시작 시간보다 늦어야 합니다.";
    if (!profile.payMin || Number(profile.payMin) <= 0)
      next.payMin = "희망 최소 급여를 0보다 크게 입력해 주세요.";
    if (!profile.startFlexible && !profile.startDate)
      next.startDate = "시작 가능일을 선택하거나 협의 가능을 체크해 주세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(".cf-invalid input, .cf-invalid button")
          ?.focus(),
      );
      return;
    }
    try {
      writePreviewValue(PROFILE_KEY, JSON.stringify(profile));
      setMessage(
        "이 브라우저에 희망 조건을 저장했어요. 구직 상태는 그대로 유지됩니다.",
      );
    } catch {
      setMessage("저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.");
    }
  }

  const payBasis =
    profile.payUnit === "월급"
      ? "월"
      : profile.payUnit === "시급"
        ? "시급"
        : "회당";
  const timeSummary = profile.separateTimes
    ? profile.days
        .map((day) => {
          const time = profile.dayTimes[day] || {
            start: profile.startTime,
            end: profile.endTime,
          };
          return `${day} ${time.start}–${time.end}`;
        })
        .join(" / ")
    : `${profile.days.join("·") || "요일 선택 전"} ${profile.startTime}–${profile.endTime}`;
  return (
    <div className="cf-form-page">
      <div className="svc-page-heading">
        <div>
          <div className="svc-label">내 프로필 / 희망 조건</div>
          <h1>어떤 수업을 찾고 계신가요?</h1>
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
      {Object.keys(errors).length > 0 && (
        <div className="cf-error-summary" role="alert">
          <b>{Object.keys(errors).length}개 항목을 확인해 주세요</b>
          <span>입력 안내를 확인하고 다시 저장해 주세요.</span>
        </div>
      )}
      <div className="cf-layout">
        <div className="cf-form-stack">
          <ConditionSection
            number={1}
            title="수업 경험"
            description="가르칠 수 있는 과목과 학년, 수업 경력을 알려주세요."
          >
            <ConditionField label="과목" required>
              <ConditionSelect
                label="과목"
                options={SUBJECTS}
                value={profile.subject}
                onChange={(value) => update("subject", value)}
              />
            </ConditionField>
            <ConditionField label="담당 학년" required error={errors.grades}>
              <ChoicePopover
                label="담당 학년"
                options={GRADES}
                values={profile.grades}
                onChange={(value) => update("grades", value)}
              />
            </ConditionField>
            <ConditionField
              label="수업 경력"
              required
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
            <ConditionField
              label="희망 지역"
              required
              error={errors.regions}
              hint="출근할 수 있는 지역을 여러 개 선택해 주세요."
            >
              <ChoicePopover
                label="희망 지역"
                options={REGIONS}
                values={profile.regions}
                onChange={(value) => update("regions", value)}
                search
              />
            </ConditionField>
            <ConditionField label="수업 소개" wide>
              <textarea
                aria-label="수업 소개"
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
            <ConditionField label="가능한 요일" required error={errors.days}>
              <DayPicker
                values={profile.days}
                onChange={(value) => update("days", value)}
              />
            </ConditionField>
            <ConditionField
              label="기본 가능 시간"
              required
              error={!profile.separateTimes ? errors.time : undefined}
            >
              <TimeRange
                start={profile.startTime}
                end={profile.endTime}
                onStart={(value) => update("startTime", value)}
                onEnd={(value) => update("endTime", value)}
              />
            </ConditionField>
            <label className="cf-check cf-wide">
              <input
                type="checkbox"
                checked={profile.separateTimes}
                onChange={(event) =>
                  update("separateTimes", event.target.checked)
                }
              />{" "}
              요일별로 다른 시간 설정
            </label>
            {profile.separateTimes && (
              <ConditionField label="요일별 가능 시간" error={errors.time} wide>
                <div className="cf-day-time-list">
                  {profile.days.map((day) => {
                    const time = profile.dayTimes[day] || {
                      start: profile.startTime,
                      end: profile.endTime,
                    };
                    return (
                      <div key={day}>
                        <b>{day}요일</b>
                        <TimeRange
                          label={day}
                          start={time.start}
                          end={time.end}
                          onStart={(value) =>
                            update("dayTimes", {
                              ...profile.dayTimes,
                              [day]: { ...time, start: value },
                            })
                          }
                          onEnd={(value) =>
                            update("dayTimes", {
                              ...profile.dayTimes,
                              [day]: { ...time, end: value },
                            })
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </ConditionField>
            )}
            <ConditionField label="일정 추가 안내" wide>
              <input
                aria-label="일정 추가 안내"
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
            <ConditionField label="수업 형태" required>
              <ConditionSelect
                label="수업 형태"
                options={[...LESSONS, "협의 가능"]}
                value={profile.lesson}
                onChange={(value) => update("lesson", value)}
              />
            </ConditionField>
            <ConditionField label="희망 기간" required>
              <SegmentedChoice
                label="희망 기간"
                options={["장기 근무", "단기 근무", "협의 가능"]}
                value={profile.duration}
                onChange={(value) => update("duration", value)}
              />
            </ConditionField>
            <ConditionField label="급여 단위" required>
              <ConditionSelect
                label="급여 단위"
                options={["월급", "시급", "회당"]}
                value={profile.payUnit}
                onChange={(value) => {
                  update("payUnit", value);
                  update("payMin", "");
                }}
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
            </ConditionField>
            <ConditionField label="가능한 수업 외 업무">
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
                {Object.entries(profile.flexibility).map(([label, value]) => (
                  <ConditionField key={label} label={label}>
                    <SegmentedChoice
                      label={`${label} 협의 여부`}
                      options={["필수", "협의 가능"]}
                      value={value}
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
          </ConditionSection>
          <div className="cf-save-bar">
            <span>저장해도 현재 구직 상태는 유지돼요.</span>
            <button
              type="button"
              className="cf-button primary"
              onClick={saveProfile}
            >
              <Check size={16} /> 희망 조건 저장
            </button>
          </div>
          <p className="cf-save-message" role="status">
            {message}
          </p>
        </div>
        <ConditionPreview
          title={`${profile.subject} 강사 · 강사 1042`}
          subtitle="학원에 보이는 익명 프로필"
          rows={[
            ["담당 학년", profile.grades.join("·")],
            ["경력", `${profile.years}년 ${profile.months}개월 · 본인 입력`],
            ["희망 지역", profile.regions.join(" · ")],
            ["가능 일정", timeSummary],
            [
              "희망 급여",
              `${payBasis} 최소 ${profile.payMin || "—"}만 원 · 세전`,
            ],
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
    </div>
  );
}
