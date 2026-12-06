import { NextRequest, NextResponse } from "next/server";
import { publishedJobs } from "@/app/jobs/_lib/published-jobs";

/** 스트리밍이 시작되기 전에 게시 가능 여부를 검사해 비공개·없는 번호에 같은 HTTP 404를 보낸다. */
export async function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split("/")[2];
  const visible = await publishedJobs("guest", Date.now());
  if (!visible.some((job) => job.id === id)) {
    // Next.js의 정적 /_not-found는 RSC 요청에 200과 장기 캐시를 주므로 실제 미등록 경로로 보낸다.
    return NextResponse.rewrite(
      new URL("/_unavailable-board-post", request.url),
      { status: 404, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  return NextResponse.next();
}

export const config = { matcher: "/jobs/:jobId" };
