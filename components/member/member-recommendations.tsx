"use client";
import { ChangeNotice } from "./condition-review";
import { MatchSafety } from "./match-safety";
import Link from "next/link";
import { useCallback, useState } from "react";
import { useWebMember } from "../web-session";
import {
  recommendations,
  recommendation,
  respond,
  matchNumber,
} from "@/app/_lib/api/recommendations";
import type { WebMember } from "@/app/_lib/api/session";
import { appendPage } from "@/app/_lib/api/member-data";
import { resolveMatchRegions, resolveRegions } from "./region-names";
import { MemberWorkspace, useMemberAction, ActionMessage } from "./workspace";
import { Facts } from "./work-controls";
import { ConfirmationDialog } from "./confirmation-dialog";
/** 목록의 서버 정렬을 유지하고 지역명만 덧붙인다. */
async function page(user: WebMember, signal: AbortSignal, cursor?: string) {
  const { items, nextCursor } = await recommendations(user, signal, cursor);
  const names = await resolveRegions(
    user,
    items.map((x) => x.workRegionId),
    signal,
  );
  return {
    items: items.map((item, i) => ({ ...item, place: names[i].label })),
    nextCursor,
  };
}
/** 실제 회원은 세션의 역할로만 추천함을 연다. */
export function RecommendationInbox() {
  const user = useWebMember();
  return (
    <MemberWorkspace
      title={user?.role === "OWNER" ? "추천된 강사" : "추천 공고"}
      description="원장과 강사에게 동시에 추천되며 응답 기한이 같아요."
      controls={
        <Link className="svc-btn outline" href="/proposals?tab=past" prefetch={false}>
          지난 추천 보기
        </Link>
      }
      load={page}
    >
      {(member, data) => <List user={member} initial={data} />}
    </MemberWorkspace>
  );
}
/** 접속 시 첫 페이지만 읽고 다음 커서는 버튼으로 요청한다. */
function List({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof page>>;
}) {
  const [data, setData] = useState(initial),
    action = useMemberAction();
  return (
    <div className="member-stack">
      {!data.items.length && (
        <p className="cf-card">현재 응답할 추천이 없어요.</p>
      )}
      {data.items.map((x) => (
        <article key={x.id} className="cf-card member-stack">
          <div className="member-row">
            <h2>
              {matchNumber(user, x.matchNo)} · {x.subjects}
            </h2>
            <span className="member-badge">{x.grade}</span>
          </div>
          <p>
            {x.place} · {x.grades}
          </p>
          <p>
            {x.answered ? "응답 완료 (결과 대기)" : "응답 필요"} · {x.expires}
          </p>
          <div className="member-actions">
            <Link
              className="svc-btn primary"
              href={"/matches/" + x.id}
              prefetch={false}
            >
              추천 상세
            </Link>
          </div>
        </article>
      ))}
      {data.nextCursor && (
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() =>
            action.run(
              (s) => page(user, s, data.nextCursor!),
              (next) => setData(appendPage(data, next)),
            )
          }
        >
          추천 더 보기
        </button>
      )}
      <ActionMessage action={action} />
    </div>
  );
}
/** UUID로 조회한 당사자용 익명 조건을 표시한다. */
async function detail(user: WebMember, id: string, signal: AbortSignal) {
  const row = await recommendation(user, id, signal);
  if (!row) return null;
  const { place, changes } = await resolveMatchRegions(
    user,
    row.item.workRegionId,
    row.change ? [row.change] : [],
    signal,
  );
  return { ...row, change: changes[0] ?? null, place };
}
/** 경로가 바뀌면 이전 회차의 확인 상태를 제거한다. */
export function RecommendationDetail({ id }: { id: string }) {
  const load = useCallback(
    (u: WebMember, s: AbortSignal) => detail(u, id, s),
    [id],
  );
  return (
    <MemberWorkspace
      key={id}
      title="익명 추천 상세"
      description="양쪽이 면접을 희망하면 일정을 조율해요."
      load={load}
    >
      {(user, data) => data ? (
        <div className="member-stack">
          <div className="member-actions">
            <Link
              className="svc-btn outline"
              href="/proposals"
              prefetch={false}
            >
              추천함으로
            </Link>
          </div>
          <ResponsePanel user={user} data={data} key={data.item.roundId} />
        </div>
      ) : (
        <UnavailableRecommendation />
      )}
    </MemberWorkspace>
  );
}
/** 지난 알림, 없는 번호, 비당사자 접근을 같은 안내로 처리해 종료 사유를 드러내지 않는다. */
function UnavailableRecommendation() {
  return (
    <section className="cf-card member-stack">
      <div role="status">
        <h2>지금은 이 추천을 열 수 없어요.</h2>
        <p>추천함에서 현재 확인할 수 있는 추천을 살펴보세요.</p>
      </div>
      <div className="member-actions">
        <Link className="svc-btn primary" href="/proposals" prefetch={false}>
          추천함으로
        </Link>
        <Link className="svc-btn outline" href="/notifications" prefetch={false}>
          알림함으로
        </Link>
      </div>
    </section>
  );
}
/** 본인의 의사와 서버의 진행 상태만 안내한다. */
function ResponsePanel({
  user,
  data,
}: {
  user: WebMember;
  data: NonNullable<Awaited<ReturnType<typeof detail>>>;
}) {
  const { item } = data,
    action = useMemberAction();
  const [intent, setIntent] = useState<"WANT" | "DECLINE">(),
    [state, setState] = useState<Awaited<ReturnType<typeof respond>>>();
  if (state === "CLOSED")
    return (
      <p className="cf-card" role="status">
        매칭되지 않았습니다.
      </p>
    );
  if (state === "INTERVIEWING")
    return (
      <p className="cf-card" role="status">
        매칭 성사 ·{" "}
        <Link
          className="svc-btn primary"
          prefetch={false}
          href={"/interviews?match=" + item.id}
        >
          면접 일정 조율
        </Link>
      </p>
    );
  if (action.error?.status === 409 || action.error?.status === 404)
    return (
      <p role="alert">
        현재 응답할 수 없는 추천이에요. 추천함에서 다시 확인해 주세요.
      </p>
    );
  const answered = item.answered || state === "RESPONDING",
    name = intent === "WANT" ? "면접 희망" : "거절";
  return (
    <>
      <section className="cf-card member-stack">
        <div className="member-row">
          <h2>{matchNumber(user, item.matchNo)}</h2>
          <span className="member-badge">{item.grade}</span>
        </div>
        <Facts
          rows={{
            "내 응답": answered ? "응답 완료 (결과 대기)" : "응답 필요",
            "응답 기한": item.expires,
            일치: item.matched || "없음",
            "확인 필요": item.checks.join(" / ") || "없음",
          }}
        />
      </section>
      {data.change && <ChangeNotice change={data.change} />}
      <section className="cf-card member-stack">
        <h2>공고 조건</h2>
        <Facts
          rows={{
            "근무 지역": data.place,
            과목: item.subjects,
            "수강 대상": item.grades,
            ...data.job,
          }}
        />
      </section>
      <section className="cf-card member-stack">
        <h2>강사 조건</h2>
        <Facts rows={data.teacher} />
      </section>
      <div className="member-actions">
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() => setIntent("DECLINE")}
        >
          {answered ? "거절로 변경" : "거절"}
        </button>
        {!answered && (
          <button
            className="svc-btn primary"
            disabled={action.busy}
            onClick={() => setIntent("WANT")}
          >
            면접 희망
          </button>
        )}
      </div>
      <ActionMessage action={action} />
      <MatchSafety user={user} target={item} />
      {intent && (
        <ConfirmationDialog
          title={name + " · 응답을 보낼까요?"}
          confirmLabel={name}
          onClose={() => setIntent(undefined)}
          onConfirm={() => {
            setIntent(undefined);
            action.run((s) => respond(user, item, intent, s), setState);
          }}
        >
          <p>
            {intent === "WANT"
              ? "서로 면접을 희망해야 일정 조율을 시작해요."
              : "거절하면 이번 추천은 종료돼요."}
          </p>
        </ConfirmationDialog>
      )}
    </>
  );
}
