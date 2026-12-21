import { NextRequest, NextResponse } from "next/server";
import { findPublishedJob, publishedJobs } from "@/app/jobs/_lib/published-jobs";
import { readSession, sessionCookie } from "@/app/jobs/_lib/preview-store";
import {
  findParticipantMatch,
  matchDetail,
} from "@/app/matches/_lib/match-store";

/** 스트리밍 전에 검사해서 비공개·비당사자 요청과 존재하지 않는 번호가 같은 404를 받게 한다. */
export async function proxy(request: NextRequest) {
  const [, section, id, step, , candidate] =
    request.nextUrl.pathname.split("/");
  const session = await readSession(request.cookies.get(sessionCookie)?.value);
  if (section === "jobs") {
    const modes = request.nextUrl.searchParams.getAll("mode");
    const board = await publishedJobs(
      session.role,
      Date.now(),
      modes.length === 1 ? modes[0] : undefined,
    );
    // 스트리밍이 시작되기 전에 상태를 정하고 상세 화면에서 동일한 기준으로 안내를 보낸다.
    return NextResponse.next({
      status: findPublishedJob(board, id) ? 200 : 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  let allowed: boolean;
  if (section === "owner") {
    const number = /^teacher-(\d{6})$/.exec(candidate ?? "")?.[1];
    const match = number && findParticipantMatch(number, session);
    allowed = !!match && session.role === "owner" && match.jobId === step;
  } else if (step === "interview-status") {
    // 갱신 조회는 당사자 확인 후 핸들러에서 면접 단계와 현재 공개 권한만 읽는다.
    allowed = !!findParticipantMatch(id, session);
  } else if (step) {
    const match = await matchDetail(id, session);
    allowed =
      (step === "schedule" || step === "disclosure" || step === "result") &&
      (match?.status === "matched" || match?.interviewEnded === true);
  } else {
    allowed = !!findParticipantMatch(id, session);
  }
  if (!allowed) {
    // 비공개 경로는 문서와 RSC 모두 권한의 유무를 드러내지 않는다.
    return NextResponse.rewrite(
      new URL("/_unavailable-board-post", request.url),
      { status: 404, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  return NextResponse.next({ headers: { "Cache-Control": "private, no-store" } });
}
export const config = {
  matcher: [
    "/jobs/:jobId",
    "/matches/:path*",
    "/owner/jobs/:jobId/candidates/:candidateId",
  ],
};
