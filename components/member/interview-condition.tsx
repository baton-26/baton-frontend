"use client";
import Link from "next/link";
import { CalendarDays, Info } from "lucide-react";
import { ChangesTable } from "./condition-change";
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

/** 필수 조건 충돌로 종료된 면접에는 익명 번호와 변경 내역만 남긴다. */
export function InterviewConditionScreen({
  change,
  match,
  role,
}: {
  change: InterviewChangeView;
  match: InterviewSummary;
  role: MatchRole;
}) {
  return (
    <div className="rec-page">
      <Heading eyebrow={interviewLabel(match, role)} title="면접 진행 종료" />
      <section
        className="svc-panel change-panel interview-conditions"
        aria-label="면접 종료 안내"
      >
        <header>
          <span className="change-icon">
            <CalendarDays size={19} aria-hidden="true" />
          </span>
          <div>
            <h2>조건이 변경되어 종료되었습니다</h2>
            <p>
              양쪽 모두 필수로 정한 조건이 맞지 않아 면접이 취소됐어요. 상대방의
              정보는 더 이상 공개되지 않아요.
            </p>
          </div>
        </header>
        <ChangesTable rows={change.rows} />
        <Link
          className="svc-btn outline interview-back"
          href={"/proposals?role=" + role}
        >
          추천 목록으로
        </Link>
      </section>
    </div>
  );
}
