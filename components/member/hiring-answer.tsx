"use client";
import { useRef, useState, useTransition } from "react";
import { saveHiringAnswer } from "@/app/matches/_lib/interview-actions";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";

/** 실제 버튼으로만 응답한다. 통신 실패 시 사용자 요청으로만 같은 응답을 다시 보낸다. */
export function HiringAnswer({
  number,
  revision,
}: {
  number: string;
  revision: number;
}) {
  const busy = useRef(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  /** 서버가 확인한 상태와 다르면 이전 화면의 응답을 덮어쓰지 않는다. */
  function answer(value: "confirm" | "dispute") {
    if (busy.current) return;
    busy.current = true;
    setError("");
    start(async () => {
      try {
        if (!(await saveHiringAnswer(number, revision, value)))
          setError(
            "이미 처리됐거나 기한이 지났어요. 최신 결과를 확인해 주세요.",
          );
        else
          announceBoardSessionChange(
            value === "dispute"
              ? "baton:match-consent-change"
              : "baton:match-response-change",
          );
      } catch {
        setError("응답을 저장하지 못했어요. 다시 선택해 주세요.");
      } finally {
        busy.current = false;
      }
    });
  }
  return (
    <>
      {error && (
        <p className="ir-issue" role="alert">
          {error}
        </p>
      )}
      <button
        className="svc-btn primary"
        type="button"
        disabled={pending}
        onClick={() => answer("confirm")}
      >
        맞아요
      </button>
      <button
        className="svc-btn outline"
        type="button"
        disabled={pending}
        onClick={() => answer("dispute")}
      >
        아니에요
      </button>
    </>
  );
}
