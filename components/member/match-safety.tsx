"use client";
import Link from "next/link";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { matchNumber } from "@/app/_lib/api/recommendations";
import type { WebMember } from "@/app/_lib/api/session";
import {
  block,
  blockImpact,
  submitReport,
  generalTypes,
  categories,
  reportTypes,
  reportReasonLimit,
  type Submission,
} from "@/app/_lib/api/safety";
import { label } from "@/app/_lib/api/jobs";
import { CodeField, Entry } from "./work-controls";
import { ConfirmationDialog } from "./confirmation-dialog";
import { ActionMessage, useMemberAction } from "./workspace";
/** 매칭의 실제 추천 회차가 제공되는 화면에서만 신고 사본을 특정한다. */
export function ReportForm({
  user,
  caseId,
  roundId,
  targetLabel,
  inHistory = false,
}: {
  user: WebMember;
  caseId: string;
  roundId: string;
  targetLabel: string;
  inHistory?: boolean;
}) {
  const owner = user.role === "OWNER",
    category = owner ? "PROFILE_CONTENT" : "JOB_CONTENT",
    type = owner ? "FALSE_PROFILE" : "FALSE_JOB";
  const [kind, setKind] = useState(""),
    [issue, setIssue] = useState(""),
    [reason, setReason] = useState(""),
    [receipt, setReceipt] = useState(""),
    [prompt, setPrompt] = useState(false);
  const tooLong = reason.length > reportReasonLimit;
  const retry = useRef<Submission | null>(null),
    action = useMemberAction();
  /** 같은 내용의 실패 후 재시도에는 이전 요청 번호를 쓴다. */
  function submit() {
    setPrompt(false);
    const previous = retry.current;
    const same =
      previous &&
      previous.category === kind &&
      previous.reportType === issue &&
      previous.reason === reason.trim();
    const input = {
      category: kind,
      reportType: issue,
      reason: reason.trim(),
      caseId,
      roundId,
      requestId: same ? previous.requestId : crypto.randomUUID(),
    };
    retry.current = input;
    action.run(
      (s) => submitReport(user, input, s),
      (number) => {
        retry.current = null;
        setReason("");
        setReceipt(number);
      },
    );
  }
  if (receipt)
    return (
      <div className="member-stack">
        <p role="status">
          {inHistory && (
            <>
              {targetLabel}
              <br />
            </>
          )}
          신고를 접수했어요. 접수 번호를 보관해 주세요. · {receipt}
        </p>
        <Link
          href={inHistory ? "#report-result" : "/account/protection"}
          prefetch={false}
        >
          접수 번호로 처리 결과 조회
        </Link>
      </div>
    );
  return (
    <details name={inHistory ? "interview-report" : undefined}>
      <summary>{inHistory ? targetLabel + " · 신고하기" : "신고하기"}</summary>
      <fieldset className="member-stack" disabled={action.busy}>
        <p>신고할 매칭 · {targetLabel}</p>
        <CodeField
          name="신고 대상"
          value={kind}
          options={{
            [category]: categories[category],
            OTHER: categories.OTHER,
          }}
          required
          change={(v) => {
            setKind(v);
            setIssue("");
          }}
        />
        <CodeField
          name="신고 유형"
          value={issue}
          change={setIssue}
          required
          options={
            kind === category
              ? { [type]: reportTypes[type], ...generalTypes }
              : generalTypes
          }
        />
        <Entry
          name="신고 사유"
          type="textarea"
          max={reportReasonLimit}
          value={reason}
          change={setReason}
          error={
            tooLong
              ? "신고 사유는 2,000자까지 입력할 수 있어요."
              : action.field("reason")
          }
          hint={`연락처와 실명은 적지 마세요. · ${reason.length}/${reportReasonLimit}자`}
          required
        />
        <button
          className="svc-btn outline"
          disabled={!kind || !issue || !reason.trim() || tooLong}
          onClick={() => setPrompt(true)}
        >
          신고 접수
        </button>
        <ActionMessage action={action} />
        {prompt && (
          <ConfirmationDialog
            title="신고를 접수할까요?"
            confirmLabel="신고 접수"
            onClose={() => setPrompt(false)}
            onConfirm={submit}
          >
            <p>{targetLabel}</p>
            <p>
              {label(categories, kind)} · {label(reportTypes, issue)}
            </p>
            <p>신고해도 상대에게 알리지 않아요. 차단은 별도로 선택해 주세요.</p>
          </ConfirmationDialog>
        )}
      </fieldset>
    </details>
  );
}
/** 차단과 학원 제외, 신고의 효과를 분리한다. */
export function MatchSafety({
  user,
  target,
}: {
  user: WebMember;
  target: { id: string; roundId: string; matchNo: number };
}) {
  const { id, roundId, matchNo } = target;
  const router = useRouter(),
    action = useMemberAction();
  const [preview, setPreview] =
    useState<Awaited<ReturnType<typeof blockImpact>>>();
  const [done, setDone] = useState(false);
  if (done) return <p role="status">차단했어요.</p>;
  return (
    <section className="cf-card member-stack">
      <h3>회원 보호</h3>
      <ReportForm
        key={roundId}
        user={user}
        caseId={id}
        roundId={roundId}
        targetLabel={matchNumber(user, matchNo)}
      />
      <div className="member-actions">
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() =>
            action.run((s) => blockImpact(user, id, s), setPreview)
          }
        >
          상대 차단
        </button>
      </div>
      <ActionMessage action={action} />
      {preview && (
        <ConfirmationDialog
          title="상대 계정을 차단할까요?"
          confirmLabel="차단하기"
          onClose={() => setPreview(undefined)}
          onConfirm={() => {
            setPreview(undefined);
            action.run(
              (s) => block(user, id, s),
              () => {
                setDone(true);
                router.replace("/account/protection");
              },
            );
          }}
        >
          <p>
            추천 {preview.recommendations}건 종료 · 면접 {preview.interviews}건
            취소 예정
          </p>
          <p>
            상대의 모든 학원과 매칭에 적용되고 정보 열람도 종료돼요. 최종 건수는
            저장 시점에 달라질 수 있어요. 해제해도 이전 추천과 면접은 복원되지
            않아요.
          </p>
        </ConfirmationDialog>
      )}
    </section>
  );
}
