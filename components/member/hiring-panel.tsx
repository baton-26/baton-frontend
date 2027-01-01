"use client";
import { CounterpartPanel } from "./counterpart-panel";
import { MatchSafety } from "./match-safety";
import Link from "next/link";
import { useCallback, useState } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import { matchNumber, deadline } from "@/app/_lib/api/recommendations";
import { moment } from "@/app/_lib/api/interviews";
import { appendPage } from "@/app/_lib/api/member-data";
import { jobStates, label } from "@/app/_lib/api/jobs";
import {
  results,
  attend,
  noMeeting,
  followUp,
  reporting,
  hiringJob,
  report,
  currentResult,
  resultStates,
  answer,
  type Meeting,
  type RecruitmentChoice,
  type Result,
} from "@/app/_lib/api/hiring";
import { CodeField, Entry } from "./work-controls";
import { ConfirmationDialog } from "./confirmation-dialog";
import { ActionMessage, useMemberAction, MemberWorkspace } from "./workspace";
/** 당사자와 운영자의 기록 양식에 같은 사유 및 후속 조치 규칙을 적용한다. */
export function AttendanceForm({
  user,
  meeting,
  allowReschedule = true,
  onConflict,
  onSaved,
}: {
  user: WebMember;
  meeting: Meeting;
  allowReschedule?: boolean;
  onConflict?: () => void;
  onSaved: (held: boolean) => void;
}) {
  const [status, setStatus] = useState(""),
    [reason, setReason] = useState(""),
    [next, setNext] = useState(""),
    [prompt, setPrompt] = useState(false);
  const action = useMemberAction(onConflict),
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
            options={allowReschedule ? followUp : { CLOSE: followUp.CLOSE }}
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
/** 원장이 이번 확인창에서 본 공고의 상태와 충돌 후 재확인 여부다. */
type JobReview = Awaited<ReturnType<typeof hiringJob>> & {
  refreshed?: boolean;
};

/** 모집 유지를 먼저 제시한다. 이미 종료된 공고는 채용 결과만 등록할 수 있다. */
function HiringDialog({
  match,
  job,
  onClose,
  onSubmit,
}: {
  match: string;
  job: JobReview;
  onClose: () => void;
  onSubmit: (choice: RecruitmentChoice) => void;
}) {
  const closed = job.status === "CLOSED";
  return (
    <ConfirmationDialog
      className="hiring-dialog"
      title="채용 결과를 등록하시겠습니까?"
      confirmLabel={closed ? "채용 결과만 등록" : "채용 등록 및 모집 유지"}
      onConfirm={() => onSubmit({ closeJob: false })}
      secondaryAction={
        closed
          ? undefined
          : {
              label: "채용 등록 및 모집 종료",
              onClick: () =>
                onSubmit({ closeJob: true, jobVersion: job.rowVersion }),
            }
      }
      onClose={onClose}
    >
      {job.refreshed && (
        <div className="cf-error-summary" role="alert">
          공고가 변경되어 저장하지 못했어요. 최신 상태를 확인하고 다시 선택해
          주세요.
        </div>
      )}
      <p>
        {closed
          ? "이미 모집이 종료된 공고예요. 채용 결과만 등록할 수 있어요."
          : "해당 공고의 모집도 함께 종료하시겠습니까?"}
      </p>
      <div className="hiring-summary">
        <strong>
          {match} · BT-{job.publicNo}
        </strong>
        <dl>
          <div>
            <dt>채용 결과</dt>
            <dd>채용</dd>
          </div>
          <div>
            <dt>모집 상태</dt>
            <dd>{jobStates[job.status]}</dd>
          </div>
        </dl>
      </div>
      <div className="member-response">
        채용 등록 후 강사의 확인을 기다려요.
        {job.status === "PAUSED" && (
          <div>모집 유지를 선택해도 중지된 모집은 재개되지 않아요.</div>
        )}
        {!closed && (
          <div>
            모집을 종료하면 다시 열 수 없어요. 새 추천은 멈추고 진행 중인 매칭은
            유지돼요.
          </div>
        )}
      </div>
    </ConfirmationDialog>
  );
}

/** 운영자가 선택한 매칭과 저장·충돌 후 상세 갱신 동작이다. */
type ProxyReport = {
  user: WebMember;
  id: string;
  undecided: boolean;
  onConflict?: () => void;
  onSaved: (row: Result) => void;
};

/** 운영자에게는 원장의 공고 정보 없이 기존 대리 보고 양식만 제공한다. */
export function ReportHiring(props: ProxyReport) {
  const action = useMemberAction(props.onConflict);
  return <HiringForm {...props} action={action} />;
}

/** 미결정에서 최종 결과로 바꿀 때에만 내부 사유를 받는다. */
function HiringForm({
  user,
  action,
  onSaved,
  ...target
}: {
  user: WebMember;
  action: ReturnType<typeof useMemberAction>;
  onSaved: (row: Result, conflict: boolean) => void;
} & ({ ownerResult: Result } | Pick<ProxyReport, "id" | "undecided">)) {
  const { id, undecided } =
    "ownerResult" in target
      ? {
          id: target.ownerResult.id,
          undecided: target.ownerResult.status === "UNDECIDED",
        }
      : target;
  const [outcome, setOutcome] = useState(""),
    [reason, setReason] = useState(""),
    [prompt, setPrompt] = useState<"report" | JobReview | null>(null);
  /** 취소했다가 다시 열어도 공고의 이전 버전을 재사용하지 않는다. */
  function review() {
    if (
      user.role === "OWNER" &&
      "ownerResult" in target &&
      outcome === "HIRED"
    ) {
      action.run((s) => hiringJob(user, target.ownerResult, s), setPrompt);
    } else {
      setPrompt("report");
    }
  }

  /** 같은 입력 단계에서 충돌하면 사유를 보존하고 새 버전으로 선택을 다시 받는다. */
  function submit(choice?: RecruitmentChoice) {
    setPrompt(null);
    action.run(
      (s) => report(user, id, outcome, reason, s, choice),
      (response) => {
        onSaved(response.row, response.conflict);
        if (
          response.conflict &&
          response.job &&
          "ownerResult" in target &&
          response.row.status === target.ownerResult.status
        ) {
          setPrompt({ ...response.job, refreshed: true });
        }
      },
    );
  }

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
        onClick={review}
      >
        채용 결과 저장
      </button>
      <ActionMessage action={action} />
      {prompt && prompt !== "report" && "ownerResult" in target && (
        <HiringDialog
          job={prompt}
          match={matchNumber(user, target.ownerResult.matchNo)}
          onClose={() => setPrompt(null)}
          onSubmit={submit}
        />
      )}
      {prompt === "report" && (
        <ConfirmationDialog
          title={label(reporting, outcome) + " · 결과를 기록할까요?"}
          confirmLabel="기록하기"
          onClose={() => setPrompt(null)}
          onConfirm={() => submit()}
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
function ResultCard({
  user,
  initial,
  onSelect,
}: {
  user: WebMember;
  initial: Result;
  onSelect?: () => void;
}) {
  const [row, setRow] = useState(initial),
    [changed, setChanged] = useState(false),
    [pending, setPending] = useState<"CONFIRM" | "DISPUTE">();
  // 최신 결과 조회와 채용 보고가 겹쳐 사유나 저장 응답을 잃지 않도록 같은 요청 상태를 쓴다.
  const owner = user.role === "OWNER",
    canReport =
      owner && (row.status === "PENDING" || row.status === "UNDECIDED"),
    action = useMemberAction();
  return (
    <section className="cf-card member-stack">
      <div className="member-row">
        <h2>{matchNumber(user, row.matchNo)}</h2>
        <span className="member-badge">{resultStates[row.status]}</span>
      </div>
      <p>{row.message}</p>
      {changed && (
        <p className="member-response" role="status">
          채용 결과가 변경되어 최신 상태를 불러왔어요. 다시 확인해 주세요.
        </p>
      )}
      {row.due && <p>확인 기한 · {deadline(row.due)}</p>}
      {row.confirmed && <p>확정 · {moment(row.confirmed)}</p>}
      {user.role !== "OPERATOR" &&
        !action.busy &&
        !pending &&
        row.status !== "NOT_HIRED" &&
        row.status !== "UNDER_REVIEW" &&
        (onSelect ? (
          <div className="member-actions">
            <button className="svc-btn outline" onClick={onSelect}>
              연락처 공개 상태 확인
            </button>
          </div>
        ) : (
          <CounterpartPanel key={row.id} user={user} id={row.id} />
        ))}
      <div className="member-actions">
        <button
          disabled={action.busy}
          className="svc-btn outline"
          onClick={() =>
            action.run(
              (s) => currentResult(user, row.id, s),
              (latest) => {
                setChanged(false);
                setRow(latest);
              },
            )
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
      {canReport && (
        <HiringForm
          key={row.status}
          user={user}
          action={action}
          ownerResult={row}
          onSaved={(next, conflict) => {
            setChanged(conflict && next.status !== row.status);
            setRow(next);
          }}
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
      {!canReport && <ActionMessage action={action} />}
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
      <MatchSafety user={user} target={row} />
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
  // 목록에서는 선택한 매칭 한 건만 조회하고 다른 건을 선택하면 이전 열람을 끝낸다.
  const [selected, setSelected] = useState<string>();
  const [page, setPage] = useState(initial),
    action = useMemberAction();
  return (
    <div className="member-stack">
      {!page.items.length && (
        <p className="cf-card">아직 기록된 면접이 없어요.</p>
      )}
      {page.items.map((row) => (
        <ResultCard
          key={row.id}
          initial={row}
          user={user}
          onSelect={selected === row.id ? undefined : () => setSelected(row.id)}
        />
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
