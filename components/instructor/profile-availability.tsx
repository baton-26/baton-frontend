import { useId } from "react";
import { asMinutes, asTime, timeIssue, weekdays } from "@/app/_lib/api/profile-input";
import type { Slot } from "@/app/_lib/api/instructor-profile";
import { BulkActions, ConditionField } from "../condition-controls";

/** 선택한 요일마다 독립적으로 편집하며 기본값은 아직 입력하지 않은 시간을 뜻한다. */
export function ProfileAvailability({
  slots,
  label = "가능한 요일과 시간",
  onChange,
  error,
}: {
  label?: string;
  slots: Slot[];
  onChange: (next: Slot[]) => void;
  error: (key: string) => string | undefined;
}) {
  const id = useId();
  const active = weekdays
    .map((_, index) => index + 1)
    .filter((day) => slots.some((slot) => slot.weekday === day));
  /** 기존 요일의 시간을 건드리지 않고 새 요일에만 빈 시간대를 추가한다. */
  function add(days: number[]) {
    onChange([
      ...slots,
      ...days.map((weekday) => ({ weekday, startMin: -1, endMin: -1 })),
    ]);
  }
  /** 같은 요일의 여러 시간대 중 선택한 한 행만 수정한다. */
  function update(row: Slot, change: Partial<Slot>) {
    onChange(
      slots.map((slot) => (slot === row ? { ...slot, ...change } : slot)),
    );
  }
  return (
    <ConditionField label={label} required wide error={error("slots")}>
      <div className="member-row">
        <div className="member-actions">
          {weekdays.map((label, index) => {
            const day = index + 1;
            const checked = active.includes(day);
            return (
              <label key={day} className="member-check">
                <input
                  type="checkbox"
                  aria-label={label + "요일"}
                  checked={checked}
                  onChange={() =>
                    checked
                      ? onChange(slots.filter((slot) => slot.weekday !== day))
                      : add([day])
                  }
                />
                {label}
              </label>
            );
          })}
        </div>
        <BulkActions
          label="요일"
          onSelect={() =>
            add(
              weekdays
                .map((_, index) => index + 1)
                .filter((day) => !active.includes(day)),
            )
          }
          onClear={() => onChange([])}
        />
      </div>
      {active.map((day) => {
        const name = weekdays[day - 1] + "요일";
        const rows = slots.filter((slot) => slot.weekday === day);
        const issue = error("day" + day);
        const problem = issue ? timeIssue(rows, day) : undefined;
        const errorId = id + "-day-" + day;
        return (
          <div key={day} className="member-list-item member-stack">
            <div className="member-row">
              <strong>{name}</strong>
              <button
                type="button"
                className="svc-btn outline"
                aria-label={name + " 시간대 추가"}
                disabled={slots.length >= 100}
                onClick={() => add([day])}
              >
                시간대 추가
              </button>
            </div>
            {rows.map((slot, index) => {
              const label = name + " " + (index + 1);
              const invalid = problem?.slot === slot ? problem.field : undefined;
              return (
                <div key={index} className="cf-grid">
                  <label>
                    시작 시간
                    <input
                      type="time"
                      aria-label={label + " 시작 시간"}
                      aria-invalid={invalid === "start" || undefined}
                      aria-describedby={invalid === "start" ? errorId : undefined}
                      value={asTime(slot.startMin)}
                      onChange={(event) =>
                        update(slot, {
                          startMin: asMinutes(event.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    종료 시간
                    {slot.endMin === 1440 ? (
                      <span className="wr-fixed">24:00</span>
                    ) : (
                      <input
                        aria-label={label + " 종료 시간"}
                        aria-invalid={invalid === "end" || undefined}
                        aria-describedby={invalid === "end" ? errorId : undefined}
                        type="time"
                        value={asTime(slot.endMin)}
                        onChange={(event) =>
                          update(slot, {
                            endMin: asMinutes(event.target.value),
                          })
                        }
                      />
                    )}
                  </label>
                  <div className="cf-wide member-row">
                    <label className="member-check">
                      <input
                        type="checkbox"
                        checked={slot.endMin === 1440}
                        onChange={(event) =>
                          update(slot, {
                            endMin: event.target.checked ? 1440 : -1,
                          })
                        }
                      />
                      자정(24:00)에 종료
                    </label>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        className="svc-btn danger"
                        aria-label={label + " 시간대 삭제"}
                        onClick={() =>
                          onChange(slots.filter((other) => other !== slot))
                        }
                      >
                        시간대 삭제
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {issue && (
              <p className="cf-error" role="alert" id={errorId}>
                {issue}
              </p>
            )}
          </div>
        );
      })}
    </ConditionField>
  );
}
