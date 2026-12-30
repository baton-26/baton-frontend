import { isMemberId } from "@/components/job-identifiers";
import { NextRequest, NextResponse } from "next/server";
import { jobPublicNo } from "@/app/jobs/_lib/board-types";
import {
  findPublishedJob,
  publishedJobs,
} from "@/app/jobs/_lib/published-jobs";
import { readSession, sessionCookie } from "@/app/jobs/_lib/preview-store";
import {
  findParticipantMatch,
  matchDetail,
} from "@/app/matches/_lib/match-store";

/** HTML 전송 전에 공개 여부만 확인한다. 쿠키·역할은 보내지 않고 실제 조건은 브라우저가 다시 조회한다. */
async function missingPublicJob(publicNo: number) {
  const origin =
    process.env.BATON_BOARD_API_ORIGIN ||
    (process.env.NODE_ENV === "production"
      ? "http://backend:8080"
      : "http://127.0.0.1:8080");
  try {
    const response = await fetch(
      new URL("/api/v1/public-jobs/" + publicNo, origin),
      {
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(3000),
      },
    );
    await response.body?.cancel();
    return response.status === 404;
  } catch {
    // 연결 장애는 비공개 판정이 아니다. 화면의 동일 출처 API에서 재시도할 수 있게 한다.
    return false;
  }
}

/** 스트리밍 전에 검사해서 비공개·비당사자 요청과 존재하지 않는 번호가 같은 404를 받게 한다. */
export async function proxy(request: NextRequest) {
  const [, section, id, step, , candidate] =
    request.nextUrl.pathname.split("/");
  // 실제 회원의 상세는 API의 당사자 검사로만 공개한다.
  if (section === "matches" && !step && isMemberId(id))
    return NextResponse.next({
      headers: { "Cache-Control": "private, no-store" },
    });
  const session = await readSession(request.cookies.get(sessionCookie)?.value);
  if (section === "jobs") {
    const unavailablePath = "/jobs/unavailable";
    const headers = { "Cache-Control": "private, no-store" };
    // 안내 경로로 직접 들어오면 다시 같은 경로로 보내지 않는다.
    if (request.nextUrl.pathname === unavailablePath)
      return NextResponse.next({ status: 404, headers });

    const modes = request.nextUrl.searchParams.getAll("mode");
    const board = await publishedJobs(
      session.role,
      Date.now(),
      modes.length === 1 ? modes[0] : undefined,
    );
    const publicNo = jobPublicNo(id);
    const visible =
      board.status === "preview"
        ? findPublishedJob(board, id)
        : publicNo && !(await missingPublicJob(publicNo));
    if (visible) return NextResponse.next({ headers });

    // 공통 404 대신 목록으로 돌아갈 수 있는 공고 전용 화면을 지정한다.
    return NextResponse.rewrite(new URL(unavailablePath, request.url), {
      status: 404,
      headers,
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
  return NextResponse.next({
    headers: { "Cache-Control": "private, no-store" },
  });
}
export const config = {
  matcher: [
    "/jobs/:jobId",
    "/matches/:path*",
    "/owner/jobs/:jobId/candidates/:candidateId",
  ],
};
