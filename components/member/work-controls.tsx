import { useId, type ReactNode } from "react";
import { ConditionField } from "../condition-controls";
/** 서버에 보낼 코드와 화면 이름을 분리하는 단일 선택란이다. */
export function CodeField({
  name,
  options,
  value,
  change,
  error,
  required = false,
  disabled = false,
}: {
  name: string;
  options: Record<string, string>;
  value: string | null;
  change: (v: string) => void;
  error?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const feedbackId = useId();
  return (
    <ConditionField label={name} required={required} error={error} feedbackId={feedbackId}>
      <select
        disabled={disabled}
        aria-label={name}
        aria-required={required}
        aria-describedby={error ? feedbackId : undefined}
        aria-invalid={error ? true : undefined}
        value={value ?? ""}
        onChange={(e) => change(e.target.value)}
      >
        <option value="">선택</option>
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </ConditionField>
  );
}
/** 회원 입력값은 실패해도 상위 폼에서 유지하고 필드별 오류를 연결한다. */
export function Entry({
  name,
  value,
  change,
  error,
  type = "text",
  max,
  required = false,
  disabled = false,
  hint,
}: {
  name: string;
  value: string | number | null;
  change: (v: string) => void;
  error?: string;
  type?: string;
  max?: number;
  required?: boolean;
  disabled?: boolean;
  hint?: string;
}) {
  const feedbackId = useId();
  const attrs = {
    "aria-label": name,
    "aria-required": required,
    "aria-describedby": error || hint ? feedbackId : undefined,
    "aria-invalid": error ? true : undefined,
    value: value ?? "",
    maxLength: max,
    disabled,
  };
  return (
    <ConditionField
      label={name}
      error={error}
      required={required}
      hint={hint}
      feedbackId={feedbackId}
      wide={type === "textarea"}
    >
      {type === "textarea" ? (
        <textarea {...attrs} onChange={(e) => change(e.target.value)} />
      ) : (
        <input
          type={type}
          {...attrs}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </ConditionField>
  );
}
/** 긴 조건과 연락처를 한 줄에 밀어 넣지 않고 항목별로 보여 준다. */
export function Facts({ rows }: { rows: Record<string, ReactNode> }) {
  return (
    <dl className="member-snapshot">
      {Object.entries(rows).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v == null || v === "" ? "미입력" : v}</dd>
        </div>
      ))}
    </dl>
  );
}
