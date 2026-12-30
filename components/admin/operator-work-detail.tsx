import { useEffect, useRef } from "react";
import { disputes } from "@/app/_lib/api/hiring";
import { operatorMatch } from "@/app/_lib/api/operator-matches";
import { failurePage } from "@/app/_lib/api/email-failures";
import { selectedRow, type WorkItem } from "@/app/_lib/api/operator-work-items";
import type { WebMember } from "@/app/_lib/api/session";
import { submitted, ReviewQueue } from "./academy-reviews";
import { readOpening, OpeningDetail } from "./operator-jobs";
import { MatchDetail } from "./operator-matches";
import { readReport, CaseEditor } from "./report-queue";
import { Decision } from "./member-decisions";
import { FailureQueue } from "./email-failures";

/** 사용자가 선택한 한 건만 연다. 감사 기록이 생기는 조회를 렌더링·주소 이동에서 실행하지 않는다. */
export async function openWork(
  user: WebMember,
  item: WorkItem,
  signal: AbortSignal,
) {
  const { destination, id } = item;
  switch (destination) {
    case "JOB_DETAIL":
      return {
        destination,
        data: await readOpening(user, id, signal),
      } as const;
    case "MATCH_DETAIL":
      return {
        destination,
        data: await operatorMatch(user, id, signal),
      } as const;
    case "VERIFICATION_DETAIL":
      return { destination, data: await submitted(user, id, signal) } as const;
    case "REPORT_DETAIL":
      return { destination, data: await readReport(user, id, signal) } as const;
    case "HIRING_DISPUTES":
      return {
        destination,
        data: await selectedRow(id, (cursor) => disputes(user, signal, cursor)),
      } as const;
    case "FAILED_EMAILS":
      return {
        destination,
        data: await selectedRow(id, (cursor) =>
          failurePage(user, signal, cursor),
        ),
      } as const;
  }
}

/** 업무 목록에서 접근해도 각 업무의 기존 확인 절차와 권한 검사를 그대로 거친다. */
export function WorkDetail({
  user,
  selection,
  close,
}: {
  user: WebMember;
  selection: Awaited<ReturnType<typeof openWork>>;
  close: (notice?: string) => void;
}) {
  const start = useRef<HTMLDivElement>(null);
  useEffect(() => {
    start.current?.focus();
    start.current?.scrollIntoView({ block: "start" });
  }, []);
  return (
    <div className="member-stack op-item" tabIndex={-1} ref={start}>
      {selection.destination !== "REPORT_DETAIL" &&
        selection.destination !== "VERIFICATION_DETAIL" && (
          <div className="member-actions">
            <button className="svc-btn outline" onClick={() => close()}>
              업무 목록으로
            </button>
          </div>
        )}
      {selection.destination === "JOB_DETAIL" && (
        <OpeningDetail user={user} item={selection.data} finish={close} />
      )}
      {selection.destination === "MATCH_DETAIL" && (
        <MatchDetail user={user} item={selection.data} refresh={close} />
      )}
      {selection.destination === "REPORT_DETAIL" && (
        <CaseEditor
          user={user}
          initial={selection.data}
          close={close}
          returnLabel="업무 목록으로"
        />
      )}
      {selection.destination === "VERIFICATION_DETAIL" && (
        <ReviewQueue
          user={user}
          initial={{ items: [], nextCursor: null }}
          opened={selection.data}
          onReturn={close}
        />
      )}
      {selection.destination === "HIRING_DISPUTES" && (
        <Decision user={user} item={selection.data} />
      )}
      {selection.destination === "FAILED_EMAILS" && (
        <FailureQueue
          user={user}
          initial={{ items: [selection.data], nextCursor: null }}
          onReturn={close}
        />
      )}
    </div>
  );
}
