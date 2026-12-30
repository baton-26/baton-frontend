"use client";
import { DisclosurePanel } from "./disclosure-panel";
import { useRouter } from "next/navigation";
import { AttendanceForm, HiringResults, LinkedResult } from "./hiring-panel";
import { MatchSafety } from "./match-safety";
import Link from "next/link";
import { use, useCallback, useState } from "react";
import { isMemberId } from "../job-identifiers";
import { appendPage } from "@/app/_lib/api/member-data";
import type { WebMember } from "@/app/_lib/api/session";
import {
  interviews,
  interview,
  when,
  type Interview,
} from "@/app/_lib/api/interviews";
import { matchNumber } from "@/app/_lib/api/recommendations";
import { resolveRegions } from "./region-names";
import { ChangeNotice, localizeChange } from "./condition-review";
import { MemberWorkspace, ActionMessage, useMemberAction } from "./workspace";
import { Facts } from "./work-controls";
import { ScheduleEditor } from "./schedule-editor";
/** 사용자 본인의 목록과 링크로 연 단건에 각각 독립된 로딩·재시도 상태를 준다. */
export function MemberInterviews({
  search,
}: {
  search: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { match, tab, result } = use(search);
  if (tab === "results") return <HiringResults />;
  if (typeof result === "string" && isMemberId(result))
    return <LinkedResult key={result} id={result} />;
  if (typeof match === "string" && isMemberId(match))
    return <InterviewDetail key={match} id={match} />;
  return (
    <MemberWorkspace
      title="내 면접"
      description="매칭이 성사된 순서대로 일정을 확인하세요."
      load={interviews}
    >
      {(user, data) => <InterviewList user={user} initial={data} />}
    </MemberWorkspace>
  );
}
/** 원장과 강사에게 각각 다음 동작을 안내한다. */
function step(i: Interview, owner: boolean) {
  if (i.academyUnderReview) return "학원 재검수 중";
  if (i.state === "CONFIRMED") return "일정 확정";
  if (i.needsProposal) return owner ? "후보 제안 필요" : "일정 제안 대기";
  if (i.waiting) return owner ? "최종 확인 필요" : "원장 확인 대기";
  return owner ? "강사 선택 대기" : "후보 선택 필요";
}
/** 서버가 내려준 목록에서만 상세로 이동한다. */
function InterviewList({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof interviews>>;
}) {
  const [data, setData] = useState(initial),
    action = useMemberAction();
  return (
    <div className="member-stack">
      <div className="member-actions">
        <Link
          className="svc-btn primary"
          prefetch={false}
          href="/interviews?tab=results"
        >
          면접·채용 결과
        </Link>
        <Link
          className="svc-btn outline"
          prefetch={false}
          href="/account/protection"
        >
          지난 면접 신고
        </Link>
      </div>
      {!data.items.length && (
        <p className="cf-card">진행 중인 면접이 없어요.</p>
      )}
      {data.items.map((i) => (
        <article className="cf-card member-stack" key={i.id}>
          <div className="member-row">
            <h2>
              {matchNumber(user, i.matchNo)} · {i.subjects}
            </h2>
            <span className="member-badge">
              {step(i, user.role === "OWNER")}
            </span>
          </div>
          <p>{i.selected ? when(i.selected) : i.grades}</p>
          <div className="member-actions">
            <Link
              prefetch={false}
              className="svc-btn primary"
              href={"/interviews?match=" + i.id}
            >
              면접 상세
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
              (s) => interviews(user, s, data.nextCursor!),
              (next) => setData(appendPage(data, next)),
            )
          }
        >
          면접 더 보기
        </button>
      )}
      <ActionMessage action={action} />
    </div>
  );
}
/** 상태 변경 시 원문을 포함한 하위 화면을 먼저 버리고 현재 회차를 다시 조회한다. */
function InterviewDetail({ id }: { id: string }) {
  const router = useRouter();
  const [revision, refresh] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const load = useCallback(
    async (user: WebMember, s: AbortSignal) => {
      if (cancelled) return null;
      const data = await interview(user, id, s);
      if (!data) return null;
      const [place] = await resolveRegions(user, [data.item.workRegionId], s);
      const changes = await Promise.all(
        data.changes.map((c) => localizeChange(user, c, s)),
      );
      const confirmed = data.item.state === "CONFIRMED" && data.item.selected;
      // 기기 시간이 달라도 확정 일정의 취소 가능 여부는 서버 응답을 따른다.
      const started = !!confirmed && !data.item.canCancel;
      const ended = started && Date.parse(confirmed.endAt) <= Date.now();
      return { ...data, changes, place: place.label, started, ended };
    },
    [id, cancelled],
  );
  return (
    <MemberWorkspace
      key={cancelled ? "cancelled" : revision}
      title="면접 상세"
      description="시간은 한국 시각 기준이에요."
      load={load}
    >
      {(user, data) => (
        <div className="member-stack">
          <div className="member-actions">
            <Link
              className="svc-btn outline"
              prefetch={false}
              href="/interviews"
            >
              면접 목록
            </Link>
            {!cancelled && (
              <button
                className="svc-btn outline"
                onClick={() => refresh((n) => n + 1)}
              >
                최신 상태 확인
              </button>
            )}
          </div>
          {data ? (
            <>
              <section className="cf-card member-stack">
                <div className="member-row">
                  <h2>
                    {matchNumber(user, data.item.matchNo)} ·{" "}
                    {data.item.subjects}
                  </h2>
                  <span className="member-badge">
                    {step(data.item, user.role === "OWNER")}
                  </span>
                </div>
                <p>
                  {data.place} · {data.item.grades} · 일정{" "}
                  {data.item.scheduleVersion}회차
                </p>
                <details>
                  <summary>매칭 당시 조건</summary>
                  <h3>공고 조건</h3>
                  <Facts rows={data.job} />
                  <h3>강사 조건</h3>
                  <Facts rows={data.teacher} />
                </details>
              </section>
              {data.item.academyUnderReview && (
                <p className="member-response" role="status">
                  학원 정보를 다시 확인하고 있어요. 재승인 후에 일정을 조율하고
                  정보 공개에 동의할 수 있어요.
                  {data.item.canCancel && " 지금도 면접을 취소할 수 있어요."}
                </p>
              )}
              {data.changes.map((change, index) => (
                <ChangeNotice key={index} change={change} />
              ))}
              {data.started && data.item.selected ? (
                <section className="cf-card member-stack">
                  <h2>확정 일정</h2>
                  <p>{when(data.item.selected)}</p>
                </section>
              ) : (
                <ScheduleEditor
                  user={user}
                  item={data.item}
                  venue={data.venue}
                  onCancelled={() => setCancelled(true)}
                  refresh={() => refresh((n) => n + 1)}
                />
              )}
              {data.ended && user.role === "OWNER" && data.item.selected && (
                <AttendanceForm
                  user={user}
                  allowReschedule={!data.item.academyUnderReview}
                  meeting={{
                    id,
                    slotId: data.item.selected.id,
                    scheduleVersion: data.item.scheduleVersion,
                  }}
                  onSaved={(held) =>
                    held
                      ? router.replace("/interviews?tab=results")
                      : refresh((n) => n + 1)
                  }
                />
              )}
              {!data.item.academyUnderReview && data.item.review && (
                <DisclosurePanel
                  user={user}
                  id={id}
                  refresh={() => refresh((n) => n + 1)}
                />
              )}
              <MatchSafety user={user} target={data.item} />
            </>
          ) : (
            <p role="status">
              {cancelled
                ? "면접을 취소했어요."
                : "진행 중인 면접을 찾을 수 없어요."}
            </p>
          )}
        </div>
      )}
    </MemberWorkspace>
  );
}
