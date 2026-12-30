"use client";
import { useCallback, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { appendPage, type Page } from "@/app/_lib/api/member-data";
import type { WebMember } from "@/app/_lib/api/session";
import { label } from "@/app/_lib/api/jobs";
import type { operatorHistory } from "@/app/_lib/api/operator-jobs";
import {
  MemberWorkspace,
  useMemberAction,
  ActionMessage,
} from "../member/workspace";
import "./operator-search.css";

/** 번호·상태만 URL에 남긴다. 열람 이력이 생기는 상세와 내부 메모는 제외한다. */
export function OperatorSearch<T extends { id: string }>({
  title,
  description,
  filters,
  list,
  row,
}: {
  title: string;
  description: string;
  filters: (query: URLSearchParams) => ReactNode;
  list: (
    user: WebMember,
    query: URLSearchParams,
    signal: AbortSignal,
    cursor?: string,
  ) => Promise<Page<T>>;
  row: (user: WebMember, item: T) => ReactNode;
}) {
  const path = usePathname(),
    search = useSearchParams().toString();
  const [revision, refresh] = useState(0);
  const load = useCallback(
    (user: WebMember, signal: AbortSignal) =>
      list(user, new URLSearchParams(search), signal),
    [list, search],
  );
  const key = search + ":" + revision;
  /** 동일 조건 재검색도 처음부터 읽고 이전 상세 요청을 취소한다. */
  function change(query: URLSearchParams) {
    const url = path + (query.size ? "?" + query : "");
    if (query.toString() === search) refresh((n) => n + 1);
    else window.history.pushState(null, "", url);
  }
  return (
    <MemberWorkspace
      key={key}
      title={title}
      description={description}
      load={load}
      controls={
        <form
          className="cf-card op-filters"
          onSubmit={(event) => {
            event.preventDefault();
            const query = new URLSearchParams();
            new FormData(event.currentTarget).forEach((v, k) => {
              if (typeof v === "string" && v.trim()) query.set(k, v.trim());
            });
            change(query);
          }}
        >
          {filters(new URLSearchParams(search))}
          <div className="member-actions">
            <button className="svc-btn primary">검색</button>
            <button
              className="svc-btn outline"
              type="button"
              onClick={() => change(new URLSearchParams())}
            >
              초기화
            </button>
          </div>
        </form>
      }
    >
      {(user, initial) => (
        <>
          <Results
            initial={initial}
            more={(signal, cursor) =>
              list(user, new URLSearchParams(search), signal, cursor)
            }
            row={(item) => row(user, item)}
          />
        </>
      )}
    </MemberWorkspace>
  );
}

/** 같은 필터로 다음 커서를 읽고, 실패하더라도 기존 목록은 유지한다. */
function Results<T extends { id: string }>({
  initial,
  more,
  row,
}: {
  initial: Page<T>;
  more: (signal: AbortSignal, cursor: string) => Promise<Page<T>>;
  row: (item: T) => ReactNode;
}) {
  const [page, set] = useState(initial),
    action = useMemberAction(),
    cursor = page.nextCursor;
  return (
    <>
      {!page.items.length && (
        <p className="cf-card" role="status">
          검색 결과가 없어요. 조건을 바꿔 보세요.
        </p>
      )}
      {page.items.map((item) => (
        <article className="cf-card member-stack op-item" key={item.id}>
          {row(item)}
        </article>
      ))}
      <ActionMessage action={action} />
      {cursor && (
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() =>
            action.run(
              (s) => more(s, cursor),
              (result) => set(appendPage(page, result)),
            )
          }
        >
          더 보기
        </button>
      )}
    </>
  );
}

/** 표시 번호는 접두사를 입력해도 숫자로 검색한다. */
export function JobNumber({ query }: { query: URLSearchParams }) {
  return (
    <label>
      공고 번호
      <input
        name="publicNo"
        placeholder="예) BT-1048"
        pattern="(?:[Bb][Tt]-)?[0-9]{1,10}"
        title="숫자 또는 BT-와 숫자를 입력해 주세요."
        defaultValue={query.get("publicNo") ?? ""}
      />
    </label>
  );
}

/** 서버가 제공하는 상태 코드 중 한 가지 또는 전체를 선택한다. */
export function Filter({
  name,
  title,
  values,
  query,
}: {
  name: string;
  title: string;
  values: Record<string, string>;
  query: URLSearchParams;
}) {
  return (
    <label>
      {title}
      <select name={name} defaultValue={query.get(name) ?? ""}>
        <option value="">전체</option>
        {Object.entries(values).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

const events: Record<string, string> = {
  CREATED: "등록",
  OPENED: "모집 시작",
  UPDATED: "공고 변경",
  PAUSED: "모집 중지",
  RESUMED: "모집 재개",
  CLOSED: "종료",
  OPERATOR_NOTICE: "운영 안내",
  INTERNAL_MEMO: "운영자 전용 메모",
  RECOMMENDED: "추천",
  INTERVIEW_CONFIRMED: "면접 확정",
  MATCH_ENDED: "매칭 종료",
  HIRING_REPORTED: "채용 결과 등록",
  INTERVIEW_NOT_HELD: "면접 미진행",
  INTERVIEW_CANCELLED: "면접 취소",
  OTHER_SLOTS_REQUESTED: "다른 시간 요청",
  INTERVIEW_RESCHEDULED: "면접 재조율",
  CONDITION_ENDED: "조건 변경으로 종료",
};
/** 최근 이력을 서버 순서대로 표시한다. */
export function History({
  items,
}: {
  items: ReturnType<typeof operatorHistory>;
}) {
  return (
    <section className="member-stack">
      <h3>최근 이력</h3>
      {!items.length && <p>아직 이력이 없어요.</p>}
      {items.map((e, i) => (
        <div className="op-event" key={i}>
          <strong>{label(events, e.type) || e.type}</strong> · {e.at}
          {e.message && <p>{e.message}</p>}
        </div>
      ))}
    </section>
  );
}
