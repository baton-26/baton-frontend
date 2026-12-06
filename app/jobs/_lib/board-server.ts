import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { publishedSummaries, instructorConditions } from "./fixtures";
import { pausedNumbers, sessionCookie, readSession } from "./preview-store";
import type { BoardSummary, BoardRole, BoardJob } from "./board-types";

/** 서버가 확인한 세션 역할로만 게시판의 조회 범위를 정한다. */
export async function currentBoardSession() {
  return readSession((await cookies()).get(sessionCookie)?.value);
}

/** 목록과 직접 접근, HTTP 상태 판정에서 하나의 게시 자격 규칙을 공유한다. */
export async function visibleSummaries() {
  await connection();
  return publishedSummaries(Date.now(), await pausedNumbers());
}

/** 인증된 강사에게만 별도 서버 자료의 다섯 항목을 결합한다. */
export function forViewer(job: BoardSummary, role: BoardRole): BoardJob {
  return role === "instructor"
    ? { ...job, teaching: instructorConditions[job.id] }
    : job;
}
