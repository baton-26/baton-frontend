"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { CalendarDays, Info } from "lucide-react";
import { saveInterviewDecision } from "@/app/matches/_lib/interview-actions";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { ChangesTable, Deadline } from "./condition-change";
import { Heading } from "./ui";
import type { MatchRole } from "./recommendations";
import type { InterviewChangeView, InterviewSummary } from "./interview-types";

/** 지급된 익명 번호와 공고 번호를 역할별로 조합한다. */
export function interviewLabel(match: InterviewSummary, role: MatchRole) {
  return (
    (role === "owner"
      ? "TC-" + match.id
      : "AC-" + match.id + " · " + match.academy) +
    " / " +
    match.posting
  );
}

/** 일정 유지나 공개 뒤에는 변경 전후만 알리고 추가 응답을 요구하지 않는다. */
export function InterviewNotice({ change }: { change: InterviewChangeView }) {
  return (
    <section
      className="svc-panel change-panel interview-conditions"
      aria-label="면접 조건 변경 안내"
    >
      <header>
        <span className="change-icon">
          <Info size={19} aria-hidden="true" />
        </span>
        <div>
          <h2>{change.subject}이 변경되었습니다</h2>
          <p>기존 면접 절차를 그대로 진행해 주세요.</p>
        </div>
      </header>
      <ChangesTable rows={change.rows} />
    </section>
  );
}

/** 상대에게만 결정 버튼을 제공하고 변경자·종료 상태에는 허용된 안내만 표시한다. */
export function InterviewConditionScreen({
  change,
  match,
  role,
  revision,
}: {
  change: InterviewChangeView;
  match: InterviewSummary;
  role: MatchRole;
  revision: number;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const ended = change.status === "ended";
  const decide = change.status === "decide";
  const title = ended
    ? "조건이 변경되어 종료되었습니다"
    : decide
      ? "조건이 변경되어 회원님의 필수 조건과 맞지 않게 되었습니다. 그래도 면접을 진행하시겠어요?"
      : "상대방이 변경된 조건을 확인하고 있어요";
  /** 사용자가 누른 결정만 저장하며 예전 회차의 중복 요청은 서버가 거절한다. */
  function choose(keep: boolean) {
    if (pending) return;
    setError("");
    startTransition(async () => {
      try {
        if (await saveInterviewDecision(match.id, role, revision, keep))
          announceBoardSessionChange("baton:match-response-change");
        else setError("면접 상태가 바뀌었어요. 최신 내용을 확인해 주세요.");
      } catch {
        setError("결정을 저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  }
  return (
    <div className="rec-page">
      <Heading
        eyebrow={interviewLabel(match, role)}
        title={ended ? "면접 진행 종료" : "면접 진행 확인"}
        description={
          ended
            ? undefined
            : "변경된 조건을 확인하는 동안 면접 일정은 보관돼요."
        }
      />
      <section
        className="svc-panel change-panel interview-conditions"
        aria-label="면접 계속 여부"
      >
        <header>
          <span className="change-icon">
            <CalendarDays size={19} aria-hidden="true" />
          </span>
          <div>
            <h2>{title}</h2>
            {!ended && (
              <p>
                {decide
                  ? "기존 면접 일정으로 계속할지 마감까지 선택해 주세요."
                  : "확인이 끝나면 면접 진행 상황을 알려드려요."}
              </p>
            )}
          </div>
        </header>
        <ChangesTable rows={change.rows} />
        {change.deadline && (
          <Deadline due={change.deadline} label="양측 공통 확인 마감" />
        )}
        {decide && (
          <div className="interview-decisions">
            <button
              className="svc-btn primary"
              type="button"
              disabled={pending}
              onClick={() => choose(true)}
            >
              계속 진행
            </button>
            <button
              className="svc-btn outline"
              type="button"
              disabled={pending}
              onClick={() => choose(false)}
            >
              그만두기
            </button>
          </div>
        )}
        {ended && (
          <Link
            className="svc-btn outline interview-back"
            href={"/proposals?role=" + role}
          >
            추천 목록으로
          </Link>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  );
}
