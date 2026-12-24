import { useState } from "react";
import { statusLabels } from "@/app/_lib/api/academy-data";
import {
  checks,
  decisions,
  decisionError,
  type Decision,
} from "@/app/_lib/api/academy-reviews";
import { ConditionField, ConditionSection } from "../condition-controls";
import { ConfirmationDialog } from "../member/confirmation-dialog";

const checkKeys = Object.keys(checks) as (keyof typeof checks)[];

/** 선택한 처리 결과에 맞춰 세 항목과 사유를 확인한 뒤 한 번 더 확인한다. */
export function VerificationDecision({
  submit,
}: {
  submit: (decision: Decision) => void;
}) {
  const [checked, setChecked] = useState({
    checkBasicInfo: false,
    checkBusiness: false,
    checkAuthority: false,
  });
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Decision>();
  /** 버튼을 눌러 확정한 시점의 사유만 확인 창에 표시한다. */
  function prepare(status: Decision["status"]) {
    const decision = {
      ...checked,
      reason: reason.trim(),
      internalNote: note.trim() || null,
      status,
    };
    const problem = decisionError(decision);
    setError(problem ?? "");
    if (!problem) setPending(decision);
  }
  return (
    <ConditionSection
      number={2}
      title="인증 검수"
      description="승인하려면 세 항목을 직접 확인해 주세요."
    >
      <div className="cf-wide">
        {checkKeys.map((key) => (
          <div key={key}>
            <label className="member-check">
              <input
                type="checkbox"
                checked={checked[key]}
                onChange={(event) => {
                  setChecked({ ...checked, [key]: event.target.checked });
                  setError("");
                }}
              />
              {checks[key]}
            </label>
          </div>
        ))}
      </div>
      <ConditionField
        label="원장에게 전달할 사유"
        required
        wide
        hint={reason.length + "/1,000자 · 모든 처리 결과에 필요해요."}
      >
        <textarea
          rows={4}
          maxLength={1000}
          aria-label="원장에게 전달할 사유"
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setError("");
          }}
        />
      </ConditionField>
      <ConditionField
        label="내부 메모"
        wide
        hint={note.length + "/2,000자 · 운영자만 볼 수 있어요."}
      >
        <textarea
          rows={3}
          maxLength={2000}
          aria-label="내부 메모"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </ConditionField>
      {error && (
        <p className="cf-wide cf-error" role="alert">
          {error}
        </p>
      )}
      <div className="cf-wide member-actions">
        {decisions.map((status) => (
          <button
            key={status}
            className={
              "svc-btn " +
              (status === "APPROVED"
                ? "primary"
                : status === "REJECTED"
                  ? "danger"
                  : "outline")
            }
            onClick={() => prepare(status)}
          >
            {statusLabels[status]}
          </button>
        ))}
      </div>
      {pending && (
        <ConfirmationDialog
          title={statusLabels[pending.status] + " 처리할까요?"}
          confirmLabel="처리 확정"
          onClose={() => setPending(undefined)}
          onConfirm={() => {
            setPending(undefined);
            submit(pending);
          }}
        >
          <p>
            처리 후에는 결과를 수정할 수 없어요. 원장에게 아래 사유가 전달돼요.
          </p>
          <p
            style={{
              maxHeight: "25dvh",
              overflow: "auto",
              overflowWrap: "anywhere",
            }}
          >
            {pending.reason}
          </p>
        </ConfirmationDialog>
      )}
    </ConditionSection>
  );
}
