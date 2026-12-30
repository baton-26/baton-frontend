import { useState } from "react";
import { reportTargets } from "@/app/_lib/api/interviews";
import { appendPage } from "@/app/_lib/api/member-data";
import { matchNumber } from "@/app/_lib/api/recommendations";
import type { WebMember } from "@/app/_lib/api/session";
import { ReportForm } from "./match-safety";
import { ActionMessage, useMemberAction } from "./workspace";

/** 회원이 요청할 때만 신고할 수 있는 회차를 읽고, 다음 페이지 오류에도 열어 둔 양식을 유지한다. */
export function InterviewReports({ user }: { user: WebMember }) {
  const [page, setPage] = useState<Awaited<ReturnType<typeof reportTargets>>>();
  const action = useMemberAction();
  /** 재시도할 때는 마지막으로 성공한 조회의 커서를 그대로 사용한다. */
  function load() {
    action.run(
      (signal) => reportTargets(user, signal, page?.nextCursor ?? undefined),
      (next) => setPage(page ? appendPage(page, next) : next),
    );
  }
  return (
    <section className="cf-card member-stack">
      <h2>면접 이력에서 신고하기</h2>
      <p>
        면접이 취소되거나 채용 절차가 끝난 뒤에도 신고할 수 있어요. 매칭 번호와
        성사 일시를 확인해 주세요.
      </p>
      {page && !page.items.length && (
        <p role="status">신고할 수 있는 면접 이력이 없어요.</p>
      )}
      {page?.items.map((row) => (
        <div className="member-list-item" key={row.id}>
          <ReportForm
            user={user}
            caseId={row.caseId}
            roundId={row.id}
            targetLabel={
              matchNumber(user, row.matchNo) + " · " + row.matchedAt + " 성사"
            }
            inHistory
          />
        </div>
      ))}
      {(!page || page.nextCursor) && (
        <div className="member-actions">
          <button
            type="button"
            className="svc-btn outline"
            disabled={action.busy}
            onClick={load}
          >
            {action.error
              ? "면접 이력 다시 불러오기"
              : page
                ? "면접 이력 더 보기"
                : "면접 이력 보기"}
          </button>
        </div>
      )}
      <ActionMessage action={action} />
    </section>
  );
}
