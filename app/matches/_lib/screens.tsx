import { notFound } from "next/navigation";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import { ownerWorkspace, recruitmentAccess } from "@/app/owner/_lib/academy-store";
import { ownerRecruitments } from "@/app/owner/_lib/owner-recruitments";
import { mainAcademyId } from "@/components/owner/academy-types";
import { InterviewFrame } from "./interview-frame";
import { MatchDetail } from "@/components/member/match-detail";
import { AppFrame } from "@/components/owner/layout";
import { Proposals } from "@/components/member/proposals";
import { matchDetail, recommendations } from "./match-store";

/** 원장 홈과 공고 상세에는 현재 선택한 학원의 추천만 전달한다. */
export async function ownerRecommendations(jobId?: string) {
  const session = await currentBoardSession();
  if (
    session.role !== "owner" ||
    (await ownerWorkspace()).selectedId !== mainAcademyId
  )
    return [];
  return recommendations(session, jobId);
}
/** URL로 바로 들어와도 현재 학원 소유의 공고에만 접근할 수 있다. */
async function requireOwnerJob(jobId: string) {
  const { jobs } = await ownerRecruitments(await recruitmentAccess());
  if (!jobs.some((job) => job.id === jobId)) notFound();
}

/** 공고별 추천 또는 로그인한 역할의 추천함을 같은 목록으로 연결한다. */
export async function Inbox({
  jobId,
  requestedRole = "instructor",
  empty,
  past,
}: {
  jobId?: string;
  requestedRole?: "owner" | "instructor";
  empty?: boolean;
  past: boolean;
}) {
  const session = await currentBoardSession();
  const role = jobId
    ? "owner"
    : session.role === "guest"
      ? requestedRole
      : session.role;
  if (jobId) await requireOwnerJob(jobId);
  const items =
    session.role !== role || empty ? [] : await recommendations(session, jobId);
  const content = (
    <Proposals
      role={role}
      items={items}
      jobId={jobId}
      signedIn={session.role === role}
      past={past}
    />
  );
  return (
    <div className="rec-private">
      <BoardSessionRefresh area="matches" validUntil={session.validUntil} />
      {jobId ? (
        <AppFrame path={"/owner/jobs/" + jobId + "/candidates"}>
          {content}
        </AppFrame>
      ) : (
        <InterviewFrame path="/proposals" role={role}>
          {content}
        </InterviewFrame>
      )}
    </div>
  );
}
/** 익명 상세를 생성할 때마다 세션과 공고 소유권을 다시 대조한다. */
export async function DetailScreen({
  number,
  jobId,
}: {
  number: string;
  jobId?: string;
}) {
  const session = await currentBoardSession();
  const item = await matchDetail(number, session);
  if (!item || (jobId && (item.role !== "owner" || item.ownerJobId !== jobId)))
    notFound();
  if (jobId) await requireOwnerJob(jobId);
  const content = <MatchDetail item={item} />;
  return (
    <div className="rec-private">
      <BoardSessionRefresh
        area="matches"
        validUntil={session.validUntil}
        refreshAt={
          item.status === "required" || item.status === "waiting"
            ? item.deadline
            : undefined
        }
      />
      {jobId ? (
        <AppFrame path={"/owner/jobs/" + jobId + "/candidates"}>
          {content}
        </AppFrame>
      ) : (
        <InterviewFrame path={"/matches/" + number} role={item.role}>
          {content}
        </InterviewFrame>
      )}
    </div>
  );
}
