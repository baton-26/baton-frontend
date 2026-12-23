import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Check, Clock3 } from "lucide-react";
import Loading from "@/app/loading";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import { Heading } from "@/components/member/ui";
import { HiringCard } from "../../_lib/hiring-card";
import { InterviewFrame } from "../../_lib/interview-frame";
import { InterviewSync } from "@/components/member/interview-sync";
import { InterviewResultForm } from "@/components/member/interview-result-form";
import {
  absenceLabels,
  type AbsenceReason,
  type ResultStatus,
} from "@/components/member/interview-result-types";
import { interviewAccess } from "../../_lib/interview-access";
import { interviewOnHold } from "../../_lib/interview-change";
import {
  confirmedSlot,
  currentResult,
  resultStatus,
} from "../../_lib/interview-result";
import "@/components/member/interview-result.css";

const resultMessages: Record<ResultStatus, string> = {
  recordable: "면접 진행 여부를 확인하고 있어요",
  undecided: "면접이 완료되었어요. 채용 결과를 기다리고 있어요",
  hired: "채용이 결정되었어요",
  pending: "강사 확인 대기",
  disputed: "운영자 확인 중",
  "not-hired": "이번 매칭이 종료되었습니다",
  "not-held": "면접이 진행되지 않아 종료되었습니다",
};

/** 강사에게는 공개 결과만 전달하고 원장 본인의 미진행 사유는 서버에서만 조합한다. */
function ResultNotice({
  status,
  owner,
  reason,
}: {
  status: ResultStatus;
  owner: boolean;
  reason?: AbsenceReason;
}) {
  return (
    <section
      className="svc-panel ir-panel ir-notice"
      aria-labelledby="ir-outcome"
    >
      <span className="rec-icon">
        {status === "hired" ? (
          <Check aria-hidden="true" />
        ) : (
          <Clock3 aria-hidden="true" />
        )}
      </span>
      <h2 id="ir-outcome">
        {owner && status === "not-hired"
          ? "미채용으로 기록했어요"
          : resultMessages[status]}
      </h2>
      {owner && reason && <p>미진행 사유 · {absenceLabels[reason]}</p>}
      {!owner && status === "not-hired" && (
        <p>새로운 추천은 추천 공고함에서 확인해 주세요.</p>
      )}
      <Link
        href={owner ? "/owner" : "/proposals?role=instructor"}
        className="svc-btn outline"
      >
        {owner ? "내 구인으로" : "추천 공고함으로"}
      </Link>
    </section>
  );
}

/** 로그인한 당사자의 실제 일정·결과로 화면을 결정한다. 단계와 역할은 URL에서 받지 않는다. */
async function Screen({ params }: PageProps<"/matches/[matchId]/result">) {
  const { matchId } = await params;
  const access = await interviewAccess(matchId);
  if (!access) notFound();
  const { state, match, role, now } = access;
  const slot = confirmedSlot(state);
  if (!slot || interviewOnHold(state)) redirect(match.path + "/schedule");
  const status = resultStatus(state, now);
  if (!status) redirect(match.path + "/disclosure");
  const owner = role === "owner";
  const form = owner && (status === "recordable" || status === "undecided");
  const title = form ? "면접 결과 기록" : "면접 결과";
  const entry = currentResult(state);
  const decision =
    owner && entry?.reportedBy === access.accountId
      ? entry?.decision
      : undefined;
  const content = (
    <InterviewSync number={matchId} revision={state.revision} role={role}>
      <div className="rec-page ir-page">
        {state.hiringReview ? (
          <HiringCard
            owner={owner}
            review={state.hiringReview}
            now={now}
            number={matchId}
            posting={match.posting}
            area={match.academy}
            revision={state.revision}
          />
        ) : (
          <>
            <Heading
              eyebrow={
                (owner
                  ? "TC-" + matchId
                  : "AC-" + matchId + " · " + match.academy) +
                " / " +
                match.posting
              }
              title={title}
              description={form ? "면접 진행 여부를 선택해 주세요." : undefined}
            />
            {form ? (
              <InterviewResultForm
                key={[matchId, state.scheduleVersion ?? 1, status].join(":")}
                number={matchId}
                posting={match.posting}
                slot={slot}
                revision={state.revision}
                undecided={status === "undecided"}
                requested={state.resultRequested === true}
              />
            ) : (
              <ResultNotice
                status={status}
                owner={owner}
                reason={decision?.held === false ? decision.reason : undefined}
              />
            )}
          </>
        )}
      </div>
    </InterviewSync>
  );
  return (
    <div className="rec-private">
      <BoardSessionRefresh
        refreshAt={status === "pending" ? state.hiringReview?.dueAt : undefined}
        area="matches"
        validUntil={access.validUntil}
      />
      <InterviewFrame
        role={role}
        path={match.path + "/result"}
        title={title}
        now={now}
      >
        {content}
      </InterviewFrame>
    </div>
  );
}

/** 세션과 매칭을 확인하는 동안 이전 사용자의 결과를 표시하지 않는다. */
export default function Page(props: PageProps<"/matches/[matchId]/result">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
