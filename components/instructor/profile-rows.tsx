"use client";

import { useRef } from "react";
import { flushSync } from "react-dom";
import {
  ChoicePopover,
  ConditionField,
  ConditionSelect,
} from "../condition-controls";
import { AUDIENCES, SUBJECTS } from "../job-options";
import { OtherSubjectField } from "../other-subject-field";
import type { ExcludedAcademy, ProfileErrors, Teaching } from "./profile";

/** 과목별 담당 대상을 편집하고 이미 추가한 과목은 다음 행에서 제외한다. */
export function TeachingFields({
  rows,
  otherName,
  errors,
  onChange,
}: {
  rows: Teaching[];
  otherName: string;
  errors: ProfileErrors;
  onChange: (rows: Teaching[], otherName: string, clear: string[]) => void;
}) {
  const other = useRef<HTMLInputElement>(null);
  const section = useRef<HTMLDivElement>(null);
  const sequence = useRef(0);

  /** 다른 과목의 대상은 유지하고 기타 과목 선택 직후에는 이름 입력으로 이동한다. */
  function selectSubject(index: number, subject: string) {
    const next = rows.map((row, i) =>
      i === index ? { ...row, subject } : row,
    );
    const name = next.some((row) => row.subject === "기타") ? otherName : "";
    const clear = ["teaching", "teaching." + index + ".subject"];
    if (rows[index].subject === "기타") clear.push("otherSubjectName");
    if (subject === "기타") {
      flushSync(() => onChange(next, name, clear));
      other.current?.focus();
    } else onChange(next, name, clear);
  }

  /** 새 행의 과목 선택기로 키보드 포커스를 옮긴다. */
  function add() {
    const row = {
      id: "new-subject-" + ++sequence.current,
      subject: "",
      grades: [],
    };
    flushSync(() => onChange([...rows, row], otherName, ["teaching"]));
    section.current
      ?.querySelector<HTMLSelectElement>('[data-row="' + row.id + '"] select')
      ?.focus();
  }

  return (
    <div className="ip-teaching cf-wide" ref={section}>
      <ConditionField label="과목별 담당 대상" required error={errors.teaching}>
        {rows.map((row, index) => {
          const field = "teaching." + index;
          const choices = SUBJECTS.filter(
            (s) => s === row.subject || !rows.some((r) => r.subject === s),
          );
          return (
            <div className="ip-row" key={row.id} data-row={row.id}>
              <ConditionField
                label="과목"
                required
                error={errors[field + ".subject"]}
              >
                <ConditionSelect
                  label={"과목 " + (index + 1)}
                  value={row.subject}
                  options={choices}
                  placeholder="과목 선택"
                  onChange={(subject) => selectSubject(index, subject)}
                />
              </ConditionField>
              <ConditionField
                label="담당 대상"
                required
                error={errors[field + ".grades"]}
              >
                <ChoicePopover
                  label={"담당 대상 " + (index + 1)}
                  options={AUDIENCES}
                  values={row.grades}
                  invalid={Boolean(errors[field + ".grades"])}
                  onChange={(grades) =>
                    onChange(
                      rows.map((r, i) => (i === index ? { ...r, grades } : r)),
                      otherName,
                      [field + ".grades"],
                    )
                  }
                />
              </ConditionField>
              <button
                type="button"
                className="cf-button quiet"
                aria-label={(row.subject || "과목 " + (index + 1)) + " 삭제"}
                onClick={() =>
                  onChange(
                    rows.filter((r) => r.id !== row.id),
                    row.subject === "기타" ? "" : otherName,
                    [
                      "teaching.*",
                      ...(row.subject === "기타" ? ["otherSubjectName"] : []),
                    ],
                  )
                }
              >
                삭제
              </button>
              {row.subject === "기타" && (
                <div className="cf-field cf-wide">
                  <OtherSubjectField
                    inputRef={other}
                    value={otherName}
                    error={errors.otherSubjectName}
                    onChange={(value) =>
                      onChange(rows, value, ["otherSubjectName"])
                    }
                  />
                </div>
              )}
            </div>
          );
        })}
        <button
          type="button"
          className="cf-button outline"
          disabled={rows.length >= SUBJECTS.length}
          onClick={add}
        >
          + 과목 추가
        </button>
      </ConditionField>
    </div>
  );
}

/** 이름과 선택 입력 전화번호로 여러 학원을 편집한다. 회원 조회나 자동 완성을 실행하지 않는다. */
export function ExcludedSchools({
  rows,
  errors,
  onChange,
}: {
  rows: ExcludedAcademy[];
  errors: ProfileErrors;
  onChange: (rows: ExcludedAcademy[], clear: string[]) => void;
}) {
  const section = useRef<HTMLElement>(null);
  const sequence = useRef(0);

  /** 추가한 학원 이름에 바로 입력할 수 있게 한다. */
  function add() {
    const row = { id: "new-school-" + ++sequence.current, name: "", phone: "" };
    flushSync(() => onChange([...rows, row], []));
    section.current
      ?.querySelector<HTMLInputElement>('[data-row="' + row.id + '"] input')
      ?.focus();
  }

  /** 편집한 행과 필드만 교체한다. */
  function edit(index: number, field: "name" | "phone", value: string) {
    onChange(
      rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
      ["excluded." + index + "." + field],
    );
  }

  return (
    <section
      ref={section}
      className="cf-card ip-excluded"
      id="excluded-academies"
      aria-labelledby="excluded-heading"
    >
      <h2 id="excluded-heading">
        제외할 학원 <small>선택</small>
      </h2>
      <p>
        등록한 학원에는 내 프로필이 보이지 않고, 그 학원의 공고도 나에게 보이지
        않아요.
        <br />
        전화번호를 함께 적으면 더 정확하게 숨겨져요.
      </p>
      {rows.map((row, i) => (
        <div className="ip-row" key={row.id} data-row={row.id}>
          <ConditionField
            label="학원 이름"
            required
            error={errors["excluded." + i + ".name"]}
          >
            <input
              aria-label={"제외할 학원 이름 " + (i + 1)}
              type="text"
              autoComplete="off"
              required
              value={row.name}
              aria-invalid={Boolean(errors["excluded." + i + ".name"])}
              onChange={(e) => edit(i, "name", e.target.value)}
            />
          </ConditionField>
          <ConditionField
            label="전화번호 (선택)"
            error={errors["excluded." + i + ".phone"]}
          >
            <input
              type="tel"
              autoComplete="off"
              aria-label={"제외할 학원 전화번호 " + (i + 1)}
              value={row.phone}
              aria-invalid={Boolean(errors["excluded." + i + ".phone"])}
              onChange={(e) => edit(i, "phone", e.target.value)}
            />
          </ConditionField>
          <button
            type="button"
            className="cf-button quiet"
            aria-label={"제외할 학원 " + (i + 1) + " 삭제"}
            onClick={() =>
              onChange(
                rows.filter((r) => r.id !== row.id),
                ["excluded.*"],
              )
            }
          >
            삭제
          </button>
        </div>
      ))}
      <button type="button" className="cf-button outline" onClick={add}>
        + 학원 추가
      </button>
    </section>
  );
}
