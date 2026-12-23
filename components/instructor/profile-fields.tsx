import { useRef } from "react";
import {
  conditions,
  subjects,
  grades,
  terms,
  duties,
  payLabels,
  workTypes,
  type Preferences,
  type ProfileInput,
} from "@/app/_lib/api/instructor-profile";
import { subjectPairs } from "@/app/_lib/api/profile-input";
import type { WebMember } from "@/app/_lib/api/session";
import {
  ConditionField,
  ConditionSection,
  ChoicePopover,
  ConditionSelect,
  BulkActions,
} from "../condition-controls";
import { MemberRegionPicker } from "../member/region-picker";
import type { SelectedRegion } from "../member/region-selection";
import { ProfileAvailability } from "./profile-availability";

/** 편집 중인 지역 이름은 화면에만 두고 저장 본문에는 코드만 사용한다. */
type FieldsProps = {
  user: WebMember;
  input: ProfileInput;
  places: SelectedRegion[];
  change: (next: ProfileInput, places?: SelectedRegion[]) => void;
  error: (key: string) => string | undefined;
};

/** 금액이 비어 있을 때와 경력 0개월을 구분한다. */
function numberValue(value: string) {
  return value === "" ? null : Number(value);
}

/** 과목별 담당 대상, 요일별 가능 시간과 협의 여부를 별도 코드로 유지한다. */
export function ProfileFields({
  user,
  input,
  places,
  change,
  error,
}: FieldsProps) {
  const p = input.preferences;
  const other = useRef<HTMLInputElement>(null);
  const active = [...new Set(p.teaching.map((pair) => pair.subjectCode))];
  /** 수정한 조건만 덮어쓴다. */
  function patch(next: Partial<Preferences>) {
    change({ ...input, preferences: { ...p, ...next } });
  }
  /** 과목을 해제하면 해당 과목의 담당 대상과 기타 이름도 함께 지운다. */
  function updateSubjects(next: string[]) {
    patch({
      teaching: next.flatMap((subject) =>
        active.includes(subject)
          ? p.teaching.filter((pair) => pair.subjectCode === subject)
          : subjectPairs(subject, []),
      ),
      otherSubjectName: next.includes("OTHER") ? p.otherSubjectName : null,
    });
  }
  /** 다른 과목의 담당 대상은 유지한다. */
  function updateGrades(subject: string, ids: string[]) {
    patch({
      teaching: [
        ...p.teaching.filter((pair) => pair.subjectCode !== subject),
        ...subjectPairs(subject, ids),
      ],
    });
  }
  return (
    <>
      <ConditionSection
        number={1}
        title="강의 경험"
        description="과목별로 담당할 수 있는 대상을 선택해 주세요. 경력은 직접 입력한 값이에요."
      >
        <ConditionField label="과목" required wide error={error("teaching")}>
          <ChoicePopover
            label="과목"
            options={Object.keys(subjects)}
            optionLabels={new Map(Object.entries(subjects))}
            values={active}
            onChange={updateSubjects}
            detailInput={{ option: "OTHER", ref: other }}
          />
        </ConditionField>
        {active.includes("OTHER") && (
          <ConditionField
            label="기타 과목명"
            wide
            required
            hint={(p.otherSubjectName?.length ?? 0) + "/20자"}
            error={error("otherSubjectName")}
          >
            <input
              aria-label="기타 과목명"
              placeholder="예) 로봇 코딩"
              ref={other}
              maxLength={20}
              value={p.otherSubjectName ?? ""}
              onChange={(event) =>
                patch({
                  otherSubjectName: event.target.value.slice(0, 20) || null,
                })
              }
            />
          </ConditionField>
        )}
        {active.map((subject) => {
          const label =
            subjects[subject as keyof typeof subjects] + " 담당 대상";
          return (
            <ConditionField key={subject} label={label} required>
              <ChoicePopover
                label={label}
                options={Object.keys(grades)}
                optionLabels={new Map(Object.entries(grades))}
                values={p.teaching
                  .filter(
                    (pair) => pair.subjectCode === subject && pair.gradeCode,
                  )
                  .map((pair) => pair.gradeCode)}
                onChange={(next) => updateGrades(subject, next)}
              />
            </ConditionField>
          );
        })}
        <ConditionField
          label="강의 경력 (개월)"
          required
          hint="신입은 0개월로 입력해 주세요."
          error={error("careerMonths")}
        >
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={491}
            aria-label="강의 경력 (개월)"
            value={p.careerMonths ?? ""}
            onChange={(event) =>
              patch({ careerMonths: numberValue(event.target.value) })
            }
          />
        </ConditionField>
        <ConditionField
          label="수업 소개"
          wide
          hint={
            (input.intro?.length ?? 0) +
            "/1,000자 · 연락처와 학원명은 입력할 수 없어요."
          }
          error={error("intro")}
        >
          <textarea
            rows={3}
            aria-label="수업 소개"
            maxLength={1000}
            value={input.intro ?? ""}
            onChange={(event) =>
              change({ ...input, intro: event.target.value || null })
            }
          />
        </ConditionField>
      </ConditionSection>
      <ConditionSection
        number={2}
        title="희망 지역과 일정"
        description="여러 지역과 요일을 선택하고 같은 요일에도 시간대를 나누어 입력할 수 있어요."
      >
        <ConditionField
          label="희망 근무 지역"
          required
          wide
          error={error("regions") || error("regionId")}
        >
          <MemberRegionPicker
            user={user}
            multiple
            value={places}
            onChange={(next) =>
              change(
                {
                  ...input,
                  preferences: { ...p, regions: next.map((place) => place.id) },
                },
                next,
              )
            }
          />
        </ConditionField>
        <ProfileAvailability
          slots={p.slots}
          onChange={(slots) => patch({ slots })}
          error={error}
        />
        <ConditionField
          label="일정 추가 안내"
          wide
          hint={
            (input.scheduleNote?.length ?? 0) +
            "/500자 · 연락처와 학원명은 입력할 수 없어요."
          }
          error={error("scheduleNote")}
        >
          <textarea
            rows={2}
            aria-label="일정 추가 안내"
            maxLength={500}
            value={input.scheduleNote ?? ""}
            onChange={(event) =>
              change({ ...input, scheduleNote: event.target.value || null })
            }
          />
        </ConditionField>
      </ConditionSection>
      <ConditionSection
        number={3}
        title="근무 조건"
        description="단기 근무를 희망하면 일할 수 있는 마지막 날을 선택할 수 있어요."
      >
        <ConditionField label="수업 형태" required error={error("workTypes")}>
          <ChoicePopover
            label="수업 형태"
            options={Object.keys(workTypes)}
            optionLabels={new Map(Object.entries(workTypes))}
            values={p.workTypes}
            exclusiveOption="NEGOTIABLE"
            onChange={(workTypes) => patch({ workTypes })}
          />
        </ConditionField>
        <ConditionField label="희망 기간" required error={error("termType")}>
          <ConditionSelect
            label="희망 기간"
            options={Object.keys(terms)}
            optionLabels={new Map(Object.entries(terms))}
            placeholder="기간 선택"
            value={p.termType ?? ""}
            onChange={(next) =>
              patch({
                termType: next || null,
                availableUntil: next === "SHORT" ? p.availableUntil : null,
              })
            }
          />
        </ConditionField>
        <ConditionField
          label="시작 가능일"
          required
          error={error("availableFrom")}
        >
          <input
            aria-label="시작 가능일"
            type="date"
            value={p.availableFrom ?? ""}
            onChange={(event) =>
              patch({ availableFrom: event.target.value || null })
            }
          />
          <label className="member-check">
            <input
              type="checkbox"
              checked={p.startNegotiable}
              onChange={(event) =>
                patch({ startNegotiable: event.target.checked })
              }
            />
            시작일 협의 가능
          </label>
        </ConditionField>
        {p.termType === "SHORT" && (
          <ConditionField label="종료 가능일" error={error("availableUntil")}>
            <input
              aria-label="종료 가능일"
              type="date"
              min={p.availableFrom ?? undefined}
              value={p.availableUntil ?? ""}
              onChange={(event) =>
                patch({ availableUntil: event.target.value || null })
              }
            />
          </ConditionField>
        )}
        <ConditionField label="수업 외 업무" wide error={error("extraDuties")}>
          <ChoicePopover
            label="수업 외 업무"
            options={Object.keys(duties)}
            optionLabels={new Map(Object.entries(duties))}
            values={p.extraDuties}
            exclusiveOption="NONE"
            onChange={(extraDuties) => patch({ extraDuties })}
          />
        </ConditionField>
      </ConditionSection>
      <ConditionSection
        number={4}
        title="희망 급여"
        description="원 단위로 입력해 주세요. 구직 시작에는 한 가지 이상 필요해요."
      >
        {(Object.keys(payLabels) as (keyof typeof payLabels)[]).map((key) => (
          <ConditionField
            key={key}
            label={payLabels[key] + " (원)"}
            error={error(key)}
          >
            <input
              type="number"
              min={1}
              inputMode="numeric"
              aria-label={payLabels[key] + " (원)"}
              value={p[key] ?? ""}
              onChange={(event) =>
                patch({ [key]: numberValue(event.target.value) })
              }
            />
          </ConditionField>
        ))}
        {error("pay") && (
          <p role="alert" className="cf-wide cf-error">
            {error("pay")}
          </p>
        )}
      </ConditionSection>
      <ConditionSection
        number={5}
        title="조건별 협의 여부"
        description="꼭 맞아야 하는 조건과 협의할 수 있는 조건을 각각 지정해 주세요."
      >
        <div className="cf-wide member-row">
          <strong>필수 조건 선택</strong>
          <BulkActions
            label="필수 조건"
            onSelect={() =>
              patch({
                adjustments: Object.fromEntries(
                  Object.keys(conditions).map((key) => [key, "REQUIRED"]),
                ),
              })
            }
            onClear={() => patch({ adjustments: {} })}
          />
        </div>
        {Object.entries(conditions).map(([key, label]) => (
          <ConditionField label={label} key={key} required>
            <ConditionSelect
              label={label + " 협의 여부"}
              placeholder="선택"
              options={["REQUIRED", "NEGOTIABLE"]}
              optionLabels={
                new Map([
                  ["REQUIRED", "필수"],
                  ["NEGOTIABLE", "협의 가능"],
                ])
              }
              value={p.adjustments[key] ?? ""}
              onChange={(next) => {
                const adjustments = { ...p.adjustments };
                if (next) adjustments[key] = next;
                else delete adjustments[key];
                patch({ adjustments });
              }}
            />
          </ConditionField>
        ))}
        {error("adjustments") && (
          <p role="alert" className="cf-error cf-wide">
            {error("adjustments")}
          </p>
        )}
      </ConditionSection>
    </>
  );
}
