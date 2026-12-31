import { useRef } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import {
  adjustmentLabels,
  flexibility,
  jobWork,
  koreanTime,
  instant,
  payUnits,
  type JobDetails,
} from "@/app/_lib/api/jobs";
import {
  grades,
  duties,
  subjects,
  terms,
} from "@/app/_lib/api/instructor-profile";
import {
  ChoicePopover,
  ConditionField,
  ConditionSection,
} from "../condition-controls";
import type { RegionLists } from "../member/region-names";
import { MemberRegionPicker } from "../member/region-picker";
import type { SelectedRegion } from "../member/region-selection";
import { ProfileAvailability } from "../instructor/profile-availability";
import { CodeField, Entry } from "../member/work-controls";
import { OtherSubjectField } from "../other-subject-field";

/** 원장이 설정한 공개 여부와 강사 추천의 관계를 안내한다. */
export const boardNotice =
  "공개를 켜면 게시 조건을 충족한 모집 중 공고가 마감 전까지 익명으로 표시돼요. 강사 추천에는 영향을 주지 않아요.";

/** 0개월과 선택하지 않은 숫자를 구별한다. */
function numberValue(s: string) {
  return s === "" ? null : Number(s);
}
/** 학원 정보와 별도로 관리하는 한 공고의 입력란이다. */
export function JobFields({
  user,
  details: d,
  places,
  regionLists,
  change,
  error,
  draft,
}: {
  user: WebMember;
  details: JobDetails;
  places: SelectedRegion[];
  regionLists: RegionLists;
  change: (d: JobDetails, regions?: SelectedRegion[]) => void;
  error: (k: string) => string | undefined;
  draft: boolean;
}) {
  const c = d.conditions,
    other = useRef<HTMLInputElement>(null);
  /** 변경된 항목 외의 전체 조건을 보존한다. */
  function patch(fields: Partial<typeof c>, regions?: SelectedRegion[]) {
    change({ ...d, conditions: { ...c, ...fields } }, regions);
  }
  return (
    <>
      <ConditionSection
        number={1}
        title="모집 조건"
        description="공고에 연락처와 학원 이름을 적지 마세요."
      >
        <Entry
          name="구인 제목"
          required
          value={d.title}
          max={60}
          error={error("title")}
          change={(v) => change({ ...d, title: v || null })}
        />
        <Entry
          name="모집 인원"
          required
          type="number"
          value={d.headcount}
          error={error("headcount")}
          change={(v) => change({ ...d, headcount: numberValue(v) })}
        />
        <ConditionField
          label="과목 (복수 선택)"
          required
          wide
          error={error("subjects")}
        >
          <ChoicePopover
            label="과목"
            options={Object.keys(subjects)}
            optionLabels={new Map(Object.entries(subjects))}
            values={c.subjects}
            detailInput={{ option: "OTHER", ref: other }}
            onChange={(next) =>
              patch({
                subjects: next,
                otherSubjectName: next.includes("OTHER")
                  ? c.otherSubjectName
                  : null,
              })
            }
          />
          {c.subjects.includes("OTHER") && (
            <OtherSubjectField
              inputRef={other}
              value={c.otherSubjectName ?? ""}
              error={error("otherSubjectName")}
              onChange={(v) => patch({ otherSubjectName: v || null })}
            />
          )}
        </ConditionField>
        <ConditionField label="수강 대상" required error={error("grades")}>
          <ChoicePopover
            label="수강 대상"
            options={Object.keys(grades)}
            optionLabels={new Map(Object.entries(grades))}
            values={c.grades}
            onChange={(grades) => patch({ grades })}
          />
        </ConditionField>
        <CodeField
          name="수업 형태"
          required
          options={jobWork}
          value={c.workType}
          error={error("workType")}
          change={(v) => patch({ workType: v || null })}
        />
        <Entry
          name="최소 경력 (개월)"
          required
          type="number"
          value={c.minCareerMonths}
          error={error("minCareerMonths")}
          change={(v) => patch({ minCareerMonths: numberValue(v) })}
        />
        <Entry
          name="담당 수업·필수 조건"
          required
          type="textarea"
          max={1000}
          value={d.dutyNote}
          error={error("dutyNote")}
          change={(v) => change({ ...d, dutyNote: v || null })}
        />
        <Entry
          name="추가 안내"
          type="textarea"
          max={500}
          value={d.extraNote}
          error={error("extraNote")}
          change={(v) => change({ ...d, extraNote: v || null })}
        />
      </ConditionSection>
      <ConditionSection
        number={2}
        title="근무지와 일정"
        description="근무지를 바꿔도 학원 기본 주소는 유지돼요."
      >
        <ConditionField
          required
          wide
          label="근무 지역"
          error={error("workRegionId")}
        >
          <MemberRegionPicker
            user={user}
            multiple={false}
            value={places}
            initialLists={regionLists}
            onChange={(next) =>
              patch({ workRegionId: next[0]?.id ?? null }, next)
            }
          />
        </ConditionField>
        <ProfileAvailability
          label="요일별 근무 시간"
          slots={c.slots}
          error={error}
          onChange={(slots) => patch({ slots })}
        />
        <CodeField
          name="근무 기간"
          required
          value={c.termType}
          options={terms}
          error={error("termType")}
          change={(v) =>
            patch({
              termType: v || null,
              endOn: v === "SHORT" ? c.endOn : null,
            })
          }
        />
        {c.termType === "SHORT" && (
          <Entry
            type="date"
            required
            name="종료일"
            value={c.endOn}
            error={error("endOn")}
            change={(v) => patch({ endOn: v || null })}
          />
        )}
        <Entry
          type="date"
          name="근무 시작일"
          disabled={c.startNegotiable}
          value={c.startOn}
          error={error("startOn")}
          change={(v) => patch({ startOn: v || null })}
        />
        <label className="member-check">
          <input
            type="checkbox"
            checked={c.startNegotiable}
            onChange={(e) =>
              patch({ startNegotiable: e.target.checked, startOn: null })
            }
          />
          시작일 협의 가능
        </label>
        {draft && (
          <Entry
            type="datetime-local"
            required
            name="모집 마감 (한국 시각)"
            value={koreanTime(d.closesAt)}
            error={error("closesAt")}
            change={(v) => change({ ...d, closesAt: instant(v) })}
          />
        )}
      </ConditionSection>
      <ConditionSection
        number={3}
        title="급여와 수업 외 업무"
        description="급여는 세전 금액을 원 단위로 입력해 주세요."
      >
        <CodeField
          name="급여 단위"
          required
          value={c.payUnit}
          options={payUnits}
          error={error("payUnit")}
          change={(v) => patch({ payUnit: v || null })}
        />
        {(["payMin", "payMax"] as const).map((k) => (
          <Entry
            key={k}
            required
            type="number"
            name={k === "payMin" ? "급여 하한 (원)" : "급여 상한 (원)"}
            value={c[k]}
            error={error(k)}
            change={(v) => patch({ [k]: numberValue(v) })}
          />
        ))}
        <ConditionField wide label="수업 외 업무" error={error("extraDuties")}>
          <ChoicePopover
            label="수업 외 업무"
            exclusiveOption="NONE"
            options={Object.keys(duties)}
            optionLabels={new Map(Object.entries(duties))}
            values={c.extraDuties}
            onChange={(next) => patch({ extraDuties: next })}
          />
        </ConditionField>
      </ConditionSection>
      <ConditionSection
        number={4}
        title="조건별 협의 여부"
        description="꼭 맞아야 하는 조건은 필수로 선택해 주세요."
      >
        {Object.entries(flexibility).map(([k, v]) => (
          <CodeField
            key={k}
            required
            name={v + " 협의 여부"}
            options={adjustmentLabels}
            value={c.adjustments[k]}
            error={error(k)}
            change={(v) => {
              const adjustments = { ...c.adjustments };
              if (v) adjustments[k] = v;
              else delete adjustments[k];
              patch({ adjustments });
            }}
          />
        ))}
        {draft && (
          <div className="cf-wide">
            <label className="member-check">
              <input
                type="checkbox"
                aria-describedby="board-notice"
                checked={d.boardVisible}
                onChange={(e) =>
                  change({ ...d, boardVisible: e.target.checked })
                }
              />
              게시판 공개 설정
            </label>
            <p id="board-notice" className="cf-hint">
              {boardNotice}
            </p>
          </div>
        )}
      </ConditionSection>
    </>
  );
}
