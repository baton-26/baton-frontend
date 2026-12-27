"use client";
import { MatchSafety } from "./match-safety";
import Link from "next/link";
import { useCallback, useState } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import { matchNumber, deadline } from "@/app/_lib/api/recommendations";
import { moment } from "@/app/_lib/api/interviews";
import { appendPage } from "@/app/_lib/api/member-data";
import { label } from "@/app/_lib/api/jobs";
import {
  results,
  attend,
  noMeeting,
  followUp,
  reporting,
  report,
  currentResult,
  resultStates,
  answer,
  type Meeting,
  type Result,
} from "@/app/_lib/api/hiring";
import { CodeField, Entry } from "./work-controls";
import { ConfirmationDialog } from "./confirmation-dialog";
import { ActionMessage, useMemberAction, MemberWorkspace } from "./workspace";
/** 당사자와 운영자의 기록 양식에 같은 사유 및 후속 조치 규칙을 적용한다. */
export function AttendanceForm({
  user,
  meeting,
  onSaved,
}: {
  user: WebMember;
  meeting: Meeting;
  onSaved: (held: boolean) => void;
}) {
  const [status, setStatus] = useState(""),
    [reason, setReason] = useState(""),
    [next, setNext] = useState(""),
    [prompt, setPrompt] = useState(false);
  const action = useMemberAction(),
    held = status === "HELD";
  return (
    <fieldset className="cf-card member-stack" disabled={action.busy}>
      <h2>면접 결과 기록</h2>
      <CodeField
        name="진행 여부"
        required
        value={status}
        change={setStatus}
        options={{ HELD: "진행함", NOT_HELD: "진행하지 않음" }}
      />
      {status === "NOT_HELD" && (
        <>
          <CodeField
            name="미진행 사유"
            required
            value={reason}
            change={setReason}
            options={noMeeting}
          />
          <CodeField
            name="다음 단계"
            required
            value={next}
            change={setNext}
            options={followUp}
          />
        </>
      )}
      <button
        className="svc-btn primary"
        disabled={!status || (!held && (!reason || !next))}
        onClick={() => setPrompt(true)}
      >
        면접 결과 저장
      </button>
      <ActionMessage action={action} />
      {prompt && (
        <ConfirmationDialog
          title="면접 결과를 기록할까요?"
          confirmLabel="기록하기"
          onClose={() => setPrompt(false)}
          onConfirm={() => {
            setPrompt(false);
            action.run(
              (s) =>
                attend(user, meeting, s, held ? undefined : { reason, next }),
              () => onSaved(held),
            );
          }}
        >
          <p>
            {held
              ? "진행함으로 기록하면 채용 결과를 입력할 수 있어요."
              : label(noMeeting, reason) +
                " · " +
                label(followUp, next) +
                " 처리하고 공개 동의를 해제해요."}
          </p>
        </ConfirmationDialog>
      )}
    </fieldset>
  );
}
/** 미결정에서 최종 결과로 바꿀 때에만 내부 사유를 받는다. */
export function ReportHiring({
  user,
  id,
  undecided,
  onSaved,
}: {
  user: WebMember;
  id: string;
  undecided: boolean;
  onSaved: (row: Result) => void;
}) {
  const [outcome, setOutcome] = useState(""),
    [reason, setReason] = useState(""),
    [prompt, setPrompt] = useState(false);
  const action = useMemberAction();
  return (
    <fieldset disabled={action.busy} className="member-stack">
      <CodeField
        name="채용 결과"
        value={outcome}
        options={undecided ? { HIRED: "채용", NOT_HIRED: "미채용" } : reporting}
        change={setOutcome}
        required
      />
      {undecided && (
        <Entry
          type="textarea"
          required
          name="결정 사유"
          max={500}
          value={reason}
          change={setReason}
          error={action.field("reason")}
        />
      )}
      <button
        className="svc-btn primary"
        disabled={!outcome || (undecided && !reason.trim())}
        onClick={() => setPrompt(true)}
      >
        채용 결과 저장
      </button>
      <ActionMessage action={action} />
      {prompt && (
        <ConfirmationDialog
          title={label(reporting, outcome) + " · 결과를 기록할까요?"}
          confirmLabel="기록하기"
          onClose={() => setPrompt(false)}
          onConfirm={() => {
            setPrompt(false);
            action.run((s) => report(user, id, outcome, reason, s), onSaved);
          }}
        >
          <p>
            {outcome === "HIRED"
              ? "강사에게 채용 확인을 요청해요. 모집 상태는 유지돼요."
              : outcome === "NOT_HIRED"
                ? "이 매칭과 정보 공개 동의가 종료돼요."
                : "결정한 뒤 이 화면에서 결과를 변경해 주세요."}
          </p>
        </ConfirmationDialog>
      )}
    </fieldset>
  );
}
/** 선택한 매칭의 최신 상태를 불러오며 강사 이의 시 공개 동의 종료를 설명한다. */
function ResultCard({ user, initial }: { user: WebMember; initial: Result }) {
  const [row, setRow] = useState(initial),
    [pending, setPending] = useState<"CONFIRM" | "DISPUTE">();
  const owner = user.role === "OWNER",
    action = useMemberAction();
  return (
    <section className="cf-card member-stack">
      <div className="member-row">
        <h2>{matchNumber(user, row.matchNo)}</h2>
        <span className="member-badge">{resultStates[row.status]}</span>
      </div>
      <p>{row.message}</p>
      {row.due && <p>확인 기한 · {deadline(row.due)}</p>}
      {row.confirmed && <p>확정 · {moment(row.confirmed)}</p>}
      <div className="member-actions">
        <button
          disabled={action.busy}
          className="svc-btn outline"
          onClick={() =>
            action.run((s) => currentResult(user, row.id, s), setRow)
          }
        >
          최신 결과 확인
        </button>
        {owner && ["HIRED", "AWAITING_CONFIRMATION"].includes(row.status) && (
          <Link href="/owner" className="svc-btn outline">
            구인 공고 관리
          </Link>
        )}
      </div>
      {owner &&
        !action.busy &&
        (row.status === "PENDING" || row.status === "UNDECIDED") && (
          <ReportHiring
            key={row.status}
            user={user}
            id={row.id}
            undecided={row.status === "UNDECIDED"}
            onSaved={setRow}
          />
        )}
      {!owner && row.status === "AWAITING_CONFIRMATION" && (
        <div className="member-actions">
          <button
            className="svc-btn primary"
            disabled={action.busy}
            onClick={() => setPending("CONFIRM")}
          >
            채용 확인
          </button>
          <button
            className="svc-btn outline"
            disabled={action.busy}
            onClick={() => setPending("DISPUTE")}
          >
            이의 제기
          </button>
        </div>
      )}
      <ActionMessage action={action} />
      {pending && (
        <ConfirmationDialog
          title={
            pending === "CONFIRM" ? "채용을 확인할까요?" : "이의를 접수할까요?"
          }
          confirmLabel={pending === "CONFIRM" ? "확인하기" : "이의 접수"}
          onClose={() => setPending(undefined)}
          onConfirm={() => {
            setPending(undefined);
            action.run((s) => answer(user, row.id, pending, s), setRow);
          }}
        >
          <p>
            {pending === "CONFIRM"
              ? "채용 결과가 확정돼요."
              : "정보 공개 동의가 종료되고 운영자가 양쪽에 사실을 확인해요."}
          </p>
        </ConfirmationDialog>
      )}
      <MatchSafety user={user} id={row.id} />
    </section>
  );
}
/** 결과 목록은 진행 중인 면접과 별개로 페이지를 이어 읽는다. */
function ResultList({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof results>>;
}) {
  const [page, setPage] = useState(initial),
    action = useMemberAction();
  return (
    <div className="member-stack">
      {!page.items.length && (
        <p className="cf-card">아직 기록된 면접이 없어요.</p>
      )}
      {page.items.map((row) => (
        <ResultCard key={row.id} initial={row} user={user} />
      ))}
      {page.nextCursor && (
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() =>
            action.run(
              (s) => results(user, s, page.nextCursor!),
              (next) => setPage(appendPage(page, next)),
            )
          }
        >
          결과 더 보기
        </button>
      )}
      <ActionMessage action={action} />
    </div>
  );
}
/** 알림에 연결된 한 건의 최신 결과와 권한을 서버에서 확인한다. */
export function LinkedResult({ id }: { id: string }) {
  const load = useCallback(
    (user: WebMember, signal: AbortSignal) => currentResult(user, id, signal),
    [id],
  );
  return (
    <MemberWorkspace
      title="면접·채용 결과"
      description="알림을 받은 면접의 현재 결과를 확인하세요."
      load={load}
    >
      {(user, row) => (
        <>
          <Link className="svc-btn outline" href="/interviews?tab=results">
            전체 결과 보기
          </Link>
          <ResultCard user={user} initial={row} />
        </>
      )}
    </MemberWorkspace>
  );
}
/** 실제 진행한 면접의 채용 보고와 확인을 연다. */
export function HiringResults() {
  return (
    <MemberWorkspace
      title="면접·채용 결과"
      description="면접을 진행한 뒤 결과를 기록하고 확인하세요."
      load={results}
    >
      {(user, data) => <ResultList user={user} initial={data} />}
    </MemberWorkspace>
  );
}
