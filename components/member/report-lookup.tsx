"use client";

import { useRef, useState } from "react";
import { reply, statuses } from "@/app/_lib/api/safety";
import type { WebMember } from "@/app/_lib/api/session";
import { ConditionField } from "../condition-controls";
import { Entry } from "./work-controls";
import { ActionMessage, useMemberAction } from "./workspace";

/** 접수 직후에는 발급된 번호로, 회원 보호 화면에서는 직접 입력한 번호로 조회한다. */
export function ReportLookup({
  user,
  receipt,
}: {
  user: WebMember;
  receipt?: string;
}) {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof reply>>>();
  const [feedback, setFeedback] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const number = receipt ?? input;
  const action = useMemberAction();

  /** 복사 권한이 없을 때는 번호만 선택해 직접 복사할 수 있도록 한다. */
  async function copyReceipt() {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt);
      setFeedback("접수 번호를 복사했어요.");
    } catch {
      field.current?.focus();
      field.current?.select();
      setFeedback("자동 복사가 어려워요. 선택된 접수 번호를 직접 복사해 주세요.");
    }
  }

  /** 이전 답변을 비우고 신고 접수와 별개로 본인에게 허용된 결과만 요청한다. */
  function lookup() {
    setResult(undefined);
    action.run((signal) => reply(user, number, signal), setResult);
  }

  return (
    <div className="member-stack">
      {receipt ? (
        <ConditionField label="접수 번호">
          <input
            ref={field}
            readOnly
            aria-label="발급된 접수 번호"
            value={receipt}
            onFocus={(event) => event.currentTarget.select()}
          />
        </ConditionField>
      ) : (
        <Entry
          name="접수 번호"
          hint="RPT-로 시작하는 번호를 입력해 주세요."
          value={input}
          disabled={action.busy}
          change={(value) => {
            setInput(value);
            setResult(undefined);
            action.clear();
          }}
          max={64}
        />
      )}
      <p>신고 처리가 끝나고 30일이 지나면 답변 원문이 삭제돼요.</p>
      <div className="member-actions">
        {receipt && (
          <button type="button" className="svc-btn outline" onClick={copyReceipt}>
            접수 번호 복사
          </button>
        )}
        <button
          type="button"
          className="svc-btn outline"
          disabled={action.busy || !number.trim()}
          onClick={lookup}
        >
          {receipt ? "처리 결과 바로 조회" : "처리 결과 조회"}
        </button>
      </div>
      {feedback && <p role="status">{feedback}</p>}
      <ActionMessage action={action} />
      {result && (
        <div role="status">
          <strong>
            {result.reportNo} · {statuses[result.status]}
          </strong>
          {result.status === "RESOLVED" && (
            <p>{result.reporterReply || "현재 확인할 수 있는 답변 원문이 없어요."}</p>
          )}
        </div>
      )}
    </div>
  );
}
