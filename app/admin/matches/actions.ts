"use server";
import { revalidatePath, refresh } from "next/cache";
import type { ResultDecision } from "@/components/member/interview-result-types";
import { operate, resolveReview, recordOnBehalf } from "./cases";

/** 저장 성공 후에만 매칭과 회원별 알림을 다시 읽게 한다. */
function finish(number: string, ok: boolean) {
  if (ok) {
    revalidatePath("/matches/" + number, "layout");
    revalidatePath("/notifications");
    revalidatePath("/admin/matches");
  }
  refresh();
  return ok;
}

/** 운영자 전용 이의 처리는 최종 제출 동작에서만 실행한다. */
export async function resolveDispute(
  number: string,
  revision: number,
  outcome: "hired" | "not-hired",
  evidence: string,
  checked: boolean,
) {
  const ok = await operate(number, revision, (state, actor) =>
    resolveReview(state, actor, outcome, evidence, checked, Date.now()),
  );
  return finish(number, ok);
}

/** 실제 저장된 면접의 대리 기록 권한과 회차를 검증한다. */
export async function proxyResult(
  number: string,
  revision: number,
  decision: ResultDecision,
) {
  const ok = await operate(number, revision, (state, actor) =>
    recordOnBehalf(state, actor, decision, Date.now()),
  );
  return finish(number, ok);
}
