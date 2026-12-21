import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { publishedJobs } from "./published-jobs";
import { sessionCookie, readSession } from "./preview-store";
import type { BoardRole } from "./board-types";

/** 서버가 확인한 세션 역할로만 게시판의 조회 범위를 정한다. */
export async function currentBoardSession() {
  return readSession((await cookies()).get(sessionCookie)?.value);
}

/** 각 요청의 역할에 허용된 새 게시판 응답을 읽는다. */
export async function visibleJobs(role: BoardRole, mode?: string | string[]) {
  await connection();
  return publishedJobs(role, Date.now(), mode);
}
