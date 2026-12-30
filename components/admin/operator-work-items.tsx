"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlarmClock,
  BriefcaseBusiness,
  FileCheck2,
  Flag,
  MailWarning,
  MessageSquareWarning,
  RotateCw,
  Search,
} from "lucide-react";
import {
  mergeWork,
  workItems,
  workTypes,
  type WorkItem,
  type WorkType,
} from "@/app/_lib/api/operator-work-items";
import type { WebMember } from "@/app/_lib/api/session";
import {
  ActionMessage,
  MemberWorkspace,
  useMemberAction,
} from "../member/workspace";
import { Filter } from "./operator-search";
import { openWork, WorkDetail } from "./operator-work-detail";
import "./operator-work-items.css";

const icons = {
  VERIFICATION: FileCheck2,
  RECOMMENDATION_WAITING: BriefcaseBusiness,
  SCHEDULE_DELAYED: AlarmClock,
  HIRING_DISPUTE: MessageSquareWarning,
  REPORT: Flag,
  EMAIL_FAILURE: MailWarning,
};

/** 경과 시간은 서버가 계산한 분만 변환하며 긴급 여부를 추론하지 않는다. */
function elapsed(minutes: number) {
  if (minutes < 60) return minutes + "분";
  return (
    Math.floor(minutes / 60) +
    "시간" +
    (minutes % 60 ? " " + (minutes % 60) + "분" : "")
  );
}

/** 정렬과 집계는 서버의 검색 결과를 사용한다. 추가 조회 시 같은 종류의 중복 건만 갱신한다. */
function Queue({
  user,
  initial,
  query,
  apply,
  finish,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof workItems>>;
  query: URLSearchParams;
  apply: (next: URLSearchParams) => void;
  finish: (message?: string) => void;
}) {
  const [page, setPage] = useState(initial),
    [selection, setSelection] =
      useState<Awaited<ReturnType<typeof openWork>>>(),
    action = useMemberAction();
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (action.error) feedback.current?.scrollIntoView({ block: "nearest" });
  }, [action.error]);
  /** 업무 유형만 바꾸고 검색어와 긴급도는 유지한다. */
  function filter(type?: WorkType) {
    const next = new URLSearchParams(query);
    if (type) next.set("type", type);
    else next.delete("type");
    apply(next);
  }
  /** 열람과 처리를 구분하고 목록을 읽을 때는 상세 요청을 보내지 않는다. */
  function open(row: WorkItem) {
    action.run((s) => openWork(user, row, s), setSelection);
  }
  /** 더 보기 도중 검색 조건이나 페이지를 바꾸면 해당 요청을 폐기한다. */
  function more() {
    const cursor = page.nextCursor;
    if (cursor)
      action.run(
        (s) => workItems(user, query, s, cursor),
        (next) =>
          setPage({ ...next, items: mergeWork(page.items, next.items) }),
      );
  }
  if (selection)
    return <WorkDetail user={user} selection={selection} close={finish} />;
  return (
    <>
      <div className="member-row">
        <h2>처리 대기 목록 · {page.total}건</h2>
        <span className="work-priority">긴급 {page.urgent}건</span>
      </div>
      <div
        className="work-counts"
        role="group"
        aria-label="업무 유형별 검색 결과"
      >
        {page.byType.map(({ type, total, urgent }) => {
          const Icon = icons[type],
            selected = query.get("type") === type;
          return (
            <button
              key={type}
              aria-pressed={selected}
              disabled={action.busy}
              onClick={() => filter(selected ? undefined : type)}
            >
              <span>
                <Icon aria-hidden size={17} />
                {workTypes[type]}
              </span>
              <span>
                <strong>{total}건</strong>긴급 {urgent}건
              </span>
            </button>
          );
        })}
      </div>
      <section className="cf-card member-stack">
        <div className="member-row">
          <button
            className="member-chip"
            aria-pressed={!query.has("type")}
            disabled={action.busy}
            onClick={() => filter()}
          >
            전체 유형
          </button>
          <button
            className="svc-btn outline"
            disabled={action.busy}
            onClick={() => finish()}
          >
            <RotateCw size={16} aria-hidden />
            새로고침
          </button>
        </div>
        <p className="cf-hint">
          상세를 열면 열람 기록이 남을 수 있어요. 처리할 업무만 선택해 주세요.
        </p>
        <div ref={feedback}>
          <ActionMessage action={action} />
        </div>
        {page.items.length === 0 && (
          <p role="status">해당 조건에 맞는 대기 업무가 없어요.</p>
        )}
        {page.items.map((row) => (
          <article
            key={row.key}
            className="work-row"
            data-failure={row.type === "EMAIL_FAILURE"}
          >
            <div>
              <h3>
                {workTypes[row.type]} {row.urgent && <small>긴급</small>}
              </h3>
              <strong>{row.number ?? row.reason ?? "인증 신청서"}</strong>
            </div>
            <div>
              <b>대기 {elapsed(row.minutes)}</b>
              <p>대기 시작 {row.waitingSince}</p>
              <p>긴급 기준 {row.urgentAt}</p>
            </div>
            <button
              className="svc-btn outline"
              aria-label={
                workTypes[row.type] +
                " " +
                (row.number ?? row.waitingSince) +
                " 열기"
              }
              disabled={action.busy}
              onClick={() => open(row)}
            >
              열기
            </button>
          </article>
        ))}
        {page.nextCursor && (
          <button
            className="svc-btn outline"
            onClick={more}
            disabled={action.busy}
          >
            업무 더 보기
          </button>
        )}
      </section>
    </>
  );
}

/** 업무 유형과 긴급도만 주소에 보관하고 자유 입력과 선택한 상세는 현재 화면에만 유지한다. */
export function WorkItems() {
  const params = useSearchParams(),
    [keyword, setKeyword] = useState(""),
    [revision, refresh] = useState(0),
    [notice, setNotice] = useState("");
  const query = new URLSearchParams(),
    type = params.get("type"),
    urgent = params.get("urgent");
  if (type && Object.hasOwn(workTypes, type)) query.set("type", type);
  if (urgent === "true" || urgent === "false") query.set("urgent", urgent);
  if (keyword) query.set("q", keyword);
  const key = query.toString();
  const load = useCallback(
    (user: WebMember, signal: AbortSignal) =>
      workItems(user, new URLSearchParams(key), signal),
    [key],
  );
  /** 검색마다 새 커서로 시작한다. 처리 완료 후에는 검색 조건을 유지하고 집계를 다시 읽는다. */
  function apply(next: URLSearchParams, message = "") {
    setKeyword(next.get("q")?.trim() ?? "");
    next.delete("q");
    if (next.toString() !== params.toString())
      window.history.pushState(
        null,
        "",
        next.size ? "/admin?" + next.toString() : "/admin",
      );
    setNotice(message);
    refresh((n) => n + 1);
  }
  const confirmation = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (notice) confirmation.current?.scrollIntoView({ block: "center" });
  }, [notice, revision]);
  return (
    <MemberWorkspace
      key={key + ":" + revision}
      title="오늘 처리할 업무"
      description="긴급 여부와 대기 시간을 확인하고 필요한 조치를 이어서 진행하세요."
      load={load}
      controls={
        <>
          {notice && (
            <p ref={confirmation} className="member-response" role="status">
              {notice}
            </p>
          )}
          <form
            className="op-filters cf-card"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget),
                next = new URLSearchParams(query);
              const value = String(data.get("urgent") ?? "");
              if (value) next.set("urgent", value);
              else next.delete("urgent");
              next.set("q", String(data.get("q") ?? ""));
              apply(next);
            }}
          >
            <Filter
              name="urgent"
              title="긴급도"
              values={{ true: "긴급", false: "일반" }}
              query={query}
            />
            <label>
              업무 검색
              <input
                name="q"
                placeholder="업무명, 번호 또는 업무 ID"
                maxLength={64}
                autoComplete="off"
                defaultValue={keyword}
              />
            </label>
            <div className="member-actions">
              <button className="svc-btn primary" type="submit">
                <Search aria-hidden size={16} />
                검색
              </button>
              <button
                type="button"
                className="svc-btn outline"
                onClick={() => apply(new URLSearchParams())}
              >
                초기화
              </button>
            </div>
          </form>
        </>
      }
    >
      {(user, initial) => (
        <Queue
          user={user}
          initial={initial}
          query={query}
          apply={apply}
          finish={(message) => apply(new URLSearchParams(query), message)}
        />
      )}
    </MemberWorkspace>
  );
}
