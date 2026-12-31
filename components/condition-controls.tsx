"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { Check, ChevronDown, LockKeyhole, Search, X } from "lucide-react";
import { cycleDialogFocus, useModalDialog } from "./modal-focus";

import { WEEKDAYS, DEFAULT_RANGE, type DayTimes } from "./weekly-hours";
export { WEEKDAYS };
export const GRADES = [
  "초1",
  "초2",
  "초3",
  "초4",
  "초5",
  "초6",
  "중1",
  "중2",
  "중3",
  "고1",
  "고2",
  "고3",
];
export { SUBJECTS, LESSONS, DUTIES } from "./job-options";

/** 같은 선택기를 단독으로 쓰거나 입력 그룹 안에 넣어도 가장 가까운 안내를 연결한다. */
const FieldFeedback = createContext<{
  description?: string;
  invalid: boolean;
}>({ invalid: false });

/** Display a form field with a persistent label, required marker, and inline feedback. */
export function ConditionField({
  label,
  required = false,
  hint,
  error,
  feedbackId,
  children,
  wide = false,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  feedbackId?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const id = useId();
  const description = error || hint ? (feedbackId ?? `${id}-hint`) : undefined;
  return (
    <div
      className={`cf-field ${wide ? "cf-wide" : ""} ${error ? "cf-invalid" : ""}`}
      role="group"
      aria-labelledby={id}
      aria-describedby={description}
    >
      <div className="cf-label" id={id}>
        {label}
        {required && <span aria-label="필수"> *</span>}
      </div>
      <FieldFeedback value={{ description, invalid: Boolean(error) }}>
        {children}
      </FieldFeedback>
      {error ? (
        <small className="cf-error" role="alert" id={description}>
          {error}
        </small>
      ) : (
        hint && (
          <small className="cf-hint" id={description}>
            {hint}
          </small>
        )
      )}
    </div>
  );
}

/** Provide a native single-choice select with a visible dropdown affordance. */
export function ConditionSelect({
  label,
  value,
  options,
  optionLabels,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  options: string[];
  optionLabels?: ReadonlyMap<string, string>;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const feedback = useContext(FieldFeedback);
  return (
    <div className="cf-select">
      <select
        aria-label={label}
        aria-describedby={feedback.description}
        aria-invalid={feedback.invalid || undefined}
        value={value}
        disabled={!options.length}
        onChange={(event) => onChange(event.target.value)}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option} value={option}>
            {optionLabels?.get(option) ?? option}
          </option>
        ))}
      </select>
      <ChevronDown size={17} aria-hidden="true" />
    </div>
  );
}

/** Show a small set of mutually exclusive choices without hiding them in a menu. */
export function SegmentedChoice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="cf-segments" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          type="button"
          key={option}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {value === option && <Check size={14} />} {option}
        </button>
      ))}
    </div>
  );
}

/** Keep selected values in canonical order and make mutually exclusive options explicit. */
export function toggleSelection(
  values: string[],
  option: string,
  options: string[],
  exclusiveOption = "수업 외 업무 없음",
) {
  if (option === exclusiveOption)
    return values.includes(option) ? [] : [option];
  const next = values.includes(option)
    ? values.filter((value) => value !== option)
    : [...values.filter((value) => value !== exclusiveOption), option];
  return options.filter((value) => next.includes(value));
}

/** 복수 선택 그룹의 전체 적용과 해제를 별도 버튼으로 제공한다. */
export function BulkActions({
  label,
  onSelect,
  onClear,
}: {
  label: string;
  onSelect: () => void;
  onClear: () => void;
}) {
  return (
    <div
      className="cf-bulk-actions"
      role="group"
      aria-label={label + " 일괄 선택"}
    >
      <button type="button" onClick={onSelect}>
        모두 선택
      </button>
      <button type="button" onClick={onClear}>
        모두 해제
      </button>
    </div>
  );
}

/** Offer searchable checkboxes in a dismissible popover while preserving keyboard access. */
export function ChoicePopover({
  label,
  options,
  values,
  optionLabels,
  summary,
  onChange,
  search = false,
  single = false,
  invalid = false,
  detailInput,
  exclusiveOption = "수업 외 업무 없음",
}: {
  label: string;
  options: string[];
  values: string[];
  optionLabels?: ReadonlyMap<string, string>;
  summary?: string;
  onChange: (values: string[]) => void;
  search?: boolean;
  single?: boolean;
  invalid?: boolean;
  detailInput?: { option: string; ref: RefObject<HTMLInputElement | null> };
  /** 일괄 선택에서 제외하고 다른 항목과 함께 선택할 수 없는 값이다. */
  exclusiveOption?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const feedback = useContext(FieldFeedback);
  const hasError = invalid || feedback.invalid;
  useEffect(() => {
    const element = root.current;
    if (!open || !element) return;
    const panel = element.querySelector<HTMLElement>(".cf-popover-panel");
    panel?.scrollIntoView({ block: "nearest", behavior: "instant" });
    // 키보드로 열면 현재 선택값부터 시작한다. 포인터로 열 때는 첫 탭 위치를 유지한다.
    if (!search && trigger.current?.matches(":focus-visible")) {
      const option = panel?.querySelector<HTMLInputElement>("input:checked")
        ?? panel?.querySelector<HTMLInputElement>("input");
      option?.focus();
    }

    /**
     * 레이블을 누르면 체크박스가 선택되기 전에 기존 포커스가 잠시 풀린다.
     * 포인터나 키보드 포커스가 선택기 바깥에 도착했을 때 목록을 닫는다.
     */
    const dismissOutside = (event: PointerEvent | FocusEvent) => {
      if (event.target instanceof Node && !element.contains(event.target)) {
        setOpen(false);
      }
    };
    /** Escape로 닫은 뒤 포커스를 열기 버튼으로 돌린다. */
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.isComposing) {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    element.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      element.removeEventListener("keydown", escape);
    };
  }, [open, search]);
  /** 코드는 선택에만 쓰고 화면 표시와 검색은 해당 이름으로 처리한다. */
  function optionName(value: string) {
    return optionLabels?.get(value) ?? value;
  }
  const keyword = query.replaceAll(" ", "").normalize("NFC");
  const filtered = options.filter((option) =>
    optionName(option).replaceAll(" ", "").includes(keyword),
  );

  /** 추가 입력이 필요한 항목만 목록을 닫고 같은 클릭 안에서 새 입력란으로 포커스를 옮긴다. */
  function applySelection(next: string[]) {
    if (
      detailInput &&
      next.includes(detailInput.option) &&
      !values.includes(detailInput.option)
    ) {
      // 모바일 키보드가 열리도록 사용자 입력 이벤트 안에서 입력란을 마운트하고 포커스한다.
      flushSync(() => {
        onChange(next);
        setOpen(false);
      });
      detailInput.ref.current?.focus();
      return;
    }
    onChange(next);
    if (single) {
      setOpen(false);
      trigger.current?.focus();
    }
  }

  return (
    <div className="cf-popover" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="cf-popover-trigger"
        data-multiple={single ? undefined : true}
        aria-label={label}
        aria-describedby={[`${id}-value`, feedback.description].filter(Boolean).join(" ")}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        data-invalid={hasError || undefined}
        onClick={() => {
          setOpen(!open);
          setQuery("");
        }}
      >
        <span id={`${id}-value`}>
          {summary ??
            (values.length
              ? values.map(optionName).join(" · ")
              : `${label} 선택`)}
        </span>
        <ChevronDown size={17} />
      </button>
      {open && (
        <div
          id={id}
          className={`cf-popover-panel ${search ? "" : "cf-choice-grid"}`}
          role="group"
          aria-label={`${label} 선택 목록`}
        >
          <div className="cf-popover-heading">
            <b>
              {label} {single ? "선택" : "복수 선택"}
            </b>
            <span role="status">{values.length}개 선택</span>
          </div>
          {!single && (
            <BulkActions
              label={label}
              onSelect={() =>
                applySelection(
                  options.filter((option) => option !== exclusiveOption),
                )
              }
              onClear={() => applySelection([])}
            />
          )}
          {search && (
            <label className="cf-search">
              <Search size={16} />
              <input
                autoFocus
                aria-label={`${label} 검색`}
                placeholder={`${label} 검색`}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  // 한글 조합을 끝내는 Enter와 검색을 폼 제출로 보내지 않는다.
                  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  root.current?.querySelector<HTMLInputElement>(".cf-choice-options input")?.focus();
                }}
              />
            </label>
          )}
          <div className="cf-choice-options">
            {filtered.map((option) => (
              <label
                key={option}
                className={values.includes(option) ? "is-selected" : ""}
              >
                <input
                  type={single ? "radio" : "checkbox"}
                  name={single ? id : undefined}
                  checked={values.includes(option)}
                  onChange={() =>
                    applySelection(
                      single
                        ? [option]
                        : toggleSelection(
                            values,
                            option,
                            options,
                            exclusiveOption,
                          ),
                    )
                  }
                />
                <span>{optionName(option)}</span>
                {values.includes(option) && <Check size={14} />}
              </label>
            ))}
            {!filtered.length && (
              <p className="cf-empty" role="status">
                일치하는 항목이 없어요. 다른 이름으로 검색해 주세요.
              </p>
            )}
          </div>
          {!single && (
            <button
              type="button"
              className="cf-popover-done"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
              }}
            >
              선택 완료 <Check size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Make all seven weekdays available as independent toggle buttons. */
export function DayPicker({
  values,
  onChange,
}: {
  values: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <div className="cf-weekdays">
      <BulkActions
        label="요일"
        onSelect={() => onChange([...WEEKDAYS])}
        onClear={() => onChange([])}
      />
      <div className="cf-days" role="group" aria-label="근무 요일">
        {WEEKDAYS.map((day) => (
          <button
            type="button"
            key={day}
            aria-label={`${day}요일`}
            aria-pressed={values.includes(day)}
            onClick={() => onChange(toggleSelection(values, day, WEEKDAYS))}
          >
            {day}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Keep the start and end time independently editable with native time controls. */
export function TimeRange({
  start,
  end,
  onStart,
  onEnd,
  label = "근무",
  errorId,
}: {
  start: string;
  end: string;
  onStart: (value: string) => void;
  onEnd: (value: string) => void;
  label?: string;
  errorId?: string;
}) {
  return (
    <div className="cf-time-range">
      <input
        type="time"
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        aria-label={`${label} 시작 시간`}
        value={start}
        onChange={(event) => onStart(event.target.value)}
      />
      <span>—</span>
      <input
        type="time"
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        aria-label={`${label} 종료 시간`}
        value={end}
        onChange={(event) => onEnd(event.target.value)}
      />
    </div>
  );
}

/** 선택한 요일마다 독립된 시간 입력과 해당 구간의 오류를 표시한다. */
export function WeeklyTimeInputs({
  label,
  days,
  times,
  errors,
  onChange,
}: {
  label: string;
  days: string[];
  times: DayTimes;
  errors: Record<string, string>;
  onChange: (times: DayTimes) => void;
}) {
  const id = useId();
  if (!days.length) return null;
  return (
    <ConditionField label={label} required wide>
      <div className="cf-day-time-list">
        {days.map((day) => {
          const time = times[day] ?? DEFAULT_RANGE;
          const error = errors["time-" + day];
          const errorId = error ? id + day : undefined;
          return (
            <div key={day} className={error ? "cf-invalid" : undefined}>
              <b>{day}요일</b>
              <TimeRange
                label={day + "요일"}
                start={time.start}
                end={time.end}
                errorId={errorId}
                onStart={(start) =>
                  onChange({ ...times, [day]: { ...time, start } })
                }
                onEnd={(end) => onChange({ ...times, [day]: { ...time, end } })}
              />
              {error && (
                <small id={errorId} role="alert" className="cf-error">
                  {error}
                </small>
              )}
            </div>
          );
        })}
      </div>
    </ConditionField>
  );
}

export { displayDate } from "./recruitment-time";

/** Display a numbered section and keep the explanatory sentence close to its heading. */
export function ConditionSection({
  number,
  title,
  description,
  children,
}: {
  number: number;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="cf-card">
      <div className="cf-section-head">
        <span>{number.toString().padStart(2, "0")}</span>
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      <div className="cf-grid">{children}</div>
    </section>
  );
}

/** Summarize form values live without disclosing identity or contact details. */
export function ConditionPreview({
  title,
  subtitle,
  rows,
  children,
}: {
  title: string;
  subtitle: string;
  rows: [string, string][];
  children?: ReactNode;
}) {
  return (
    <aside className="cf-preview">
      <div className="cf-preview-kicker">
        <span className="cf-live-dot" />
        입력 내용 미리보기
      </div>
      <div className="cf-preview-title">
        <span>{subtitle}</span>
        <h2>{title}</h2>
      </div>
      <dl>
        {rows.map(([label, value], index) => (
          <div key={index}>
            <dt>{label}</dt>
            <dd>{value || "선택 전"}</dd>
          </div>
        ))}
      </dl>
      {children}
      <div className="cf-privacy">
        <LockKeyhole size={16} />
        <p>
          이름·연락처는 면접 일정 확정 후, 양측 공개 동의가 완료되어야
          표시됩니다.
        </p>
      </div>
    </aside>
  );
}

/** Use the native dialog focus trap, Escape handling, and focus restoration for review. */
export function ConditionDialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const dialog = useModalDialog(open);
  const id = useId();
  return (
    <dialog
      ref={dialog}
      className="cf-dialog"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={cycleDialogFocus}
    >
      <div className="cf-dialog-head">
        <div>
          <span>마지막으로 확인해 주세요</span>
          <h2 id={id}>{title}</h2>
        </div>
        <button type="button" aria-label="검토 닫기" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
