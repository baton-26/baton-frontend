"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { respondToMatch } from "@/app/matches/_lib/actions";
import {
  formatMatchDeadline,
  type InterviewIntent,
  type RecommendationDetail,
} from "./recommendations";

/** 명시적인 클릭으로만 현재 회차에 응답한다. 통신 실패 시 같은 선택을 다시 제출할 수 있다. */
export function MatchResponse({
  item,
}: {
  item: Pick<
    RecommendationDetail,
    "number" | "role" | "round" | "deadline" | "status"
  >;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const matched = item.status === "matched";
  const waiting = item.status === "waiting";
  /** 응답 버튼을 잠근 동안 서버가 두 참여자의 최신 공개 결과를 반환한다. */
  function reply(intent: InterviewIntent) {
    if (pending) return;
    setError("");
    startTransition(async () => {
      try {
        const status = await respondToMatch(
          item.number,
          item.round,
          item.role,
          intent,
        );
        if (status) announceBoardSessionChange("baton:match-response-change");
        else
          setError(
            "응답할 수 있는 회차가 바뀌었거나 권한이 없어요. 최신 내용을 확인해 주세요.",
          );
      } catch {
        setError("응답을 저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  }
  return (
    <section className="svc-panel rec-response" aria-live="polite">
      <div className="svc-label">내 응답</div>
      <h2>
        {matched
          ? "매칭이 성사됐어요"
          : waiting
            ? "응답을 저장했어요"
            : "면접을 희망하시나요?"}
      </h2>
      <p>
        {matched
          ? "이제 면접 일정을 조율할 수 있어요."
          : waiting
            ? "결과가 정해지면 알림으로 알려드려요."
            : "서로 면접을 희망하면 일정 조율로 이동해요."}
      </p>
      {matched ? (
        <Link
          prefetch={false}
          className="svc-btn primary"
          href={"/matches/" + item.number + "/schedule"}
        >
          면접 일정 조율 <ArrowRight size={16} />
        </Link>
      ) : (
        <>
          <div className="rec-deadline">
            <Clock3 size={16} />
            <div>
              <small>양측 공통 응답 기한</small>
              <b>{formatMatchDeadline(item.deadline)}</b>
            </div>
          </div>
          {waiting ? (
            <div className="rec-waiting">응답 완료(결과 대기)</div>
          ) : (
            <div className="rec-actions">
              <button
                type="button"
                className="svc-btn primary"
                disabled={pending}
                onClick={() => reply("want")}
              >
                면접 희망
              </button>
              <button
                type="button"
                className="svc-btn outline"
                disabled={pending}
                onClick={() => reply("decline")}
              >
                거절
              </button>
            </div>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="cf-error-summary">
          {error}
        </p>
      )}
    </section>
  );
}
