"use server";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { refresh } from "next/cache";
import type {
  InterviewIntent,
  MatchRole,
} from "@/components/member/recommendations";
import { submitIntent } from "./match-store";

/** 버튼에서 받은 본인의 의사만 저장한다. 화면에 적힌 역할만으로는 권한을 부여하지 않는다. */
export async function respondToMatch(
  number: string,
  round: string,
  expectedRole: MatchRole,
  intent: InterviewIntent,
) {
  const status = await submitIntent(
    await currentBoardSession(),
    number,
    round,
    expectedRole,
    intent,
  );
  refresh();
  return status;
}
