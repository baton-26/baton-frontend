"use client";
import { useEffect, useRef, useState, useTransition } from "react";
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
  back,
  target,
  posting,
}: {
  back: string;
  target: string;
  posting: string;
  item: Pick<
    RecommendationDetail,
    "number" | "role" | "round" | "deadline" | "status"
  >;
}) {
  const [pending, startTransition] = useTransition();
  const sending = useRef(false);
  const [choice, setChoice] = useState<InterviewIntent | null>(null);
  const [error, setError] = useState<"retry" | "stale" | null>(null);
  const matched = item.status === "matched";
  const waiting = item.status === "waiting";

  // 응답 중 새 회차가 도착하면 이전 선택을 버리고 화면 위로 밀린 변경 전후 안내를 보여 준다.
  useEffect(() => {
    if (item.status !== "required") return;
    const panel = document.getElementById("match-condition-changes");
    if (panel && panel.getBoundingClientRect().top < 0) {
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [item.round, item.status]);
  /** 응답 버튼을 잠근 동안 서버가 두 참여자의 최신 공개 결과를 반환한다. */
  function reply(intent: InterviewIntent) {
    if (
      sending.current ||
      pending ||
      item.status !== "required" ||
      error === "stale"
    )
      return;
    sending.current = true;
    setChoice(intent);
    setError(null);
    startTransition(async () => {
      try {
        const status = await respondToMatch(
          item.number,
          item.round,
          item.role,
          intent,
        );
        if (status) announceBoardSessionChange("baton:match-response-change");
        else setError("stale");
      } catch {
        // 응답 도착 전 연결이 끊기면 저장 여부가 불확실하다. 같은 회차와 선택으로만 재시도한다.
        setError("retry");
      } finally {
        sending.current = false;
      }
    });
  }
  if (item.status === "required" && (pending || error)) {
    const stale = error === "stale";
    const label = choice === "want" ? "면접 희망" : "거절";
    return (
      <section className="svc-panel rec-response" aria-label="내 응답">
        <div className="svc-label">내 응답</div>
        <div role={pending ? "status" : "alert"} aria-atomic="true">
          <h2>
            {pending
              ? "응답을 저장하고 있어요"
              : stale
                ? "최신 추천을 확인해 주세요"
                : "응답을 저장하지 못했어요"}
          </h2>
          <p>
            {pending
              ? label +
                " 응답을 보내고 있어요. 중복 응답을 막기 위해 잠시 기다려 주세요."
              : stale
                ? "추천 조건이 바뀌었거나 더 이상 응답할 수 없어요."
                : "저장 결과를 확인할 수 없어요. 잠시 후 같은 응답으로 다시 시도해 주세요."}
          </p>
        </div>
        {!stale && (
          <dl className="rec-submission">
            <div>
              <dt>추천 대상</dt>
              <dd>{target}</dd>
            </div>
            <div>
              <dt>공고</dt>
              <dd>{posting}</dd>
            </div>
            <div>
              <dt>내 선택</dt>
              <dd>{label}</dd>
            </div>
          </dl>
        )}
        {!pending && (
          <div className="rec-actions">
            <Link className="svc-btn outline" prefetch={false} href={back}>
              목록으로
            </Link>
            {stale ? (
              <button
                type="button"
                className="svc-btn primary"
                onClick={() => window.location.reload()}
              >
                최신 내용 확인
              </button>
            ) : (
              choice && (
                <button
                  type="button"
                  className="svc-btn primary"
                  onClick={() => reply(choice)}
                >
                  다시 시도
                </button>
              )
            )}
          </div>
        )}
      </section>
    );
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
    </section>
  );
}
