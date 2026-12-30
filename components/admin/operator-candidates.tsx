"use client";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import { useState, useRef } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import {
  candidates,
  compareCandidate,
  recommend,
} from "@/app/_lib/api/operator-candidates";
import { appendPage } from "@/app/_lib/api/member-data";
import { useMemberAction, ActionMessage } from "../member/workspace";
import { Facts } from "../member/work-controls";
import { resolveRegions } from "../member/region-names";

/** 비교 시점의 지역만 표시 이름으로 풀어 쓴다. */
async function compare(
  user: WebMember,
  jobId: string,
  id: string,
  signal: AbortSignal,
) {
  const data = await compareCandidate(user, jobId, id, signal);
  const [region, ...areas] = await resolveRegions(user, data.regions, signal);
  return {
    ...data,
    place: region.label,
    preferred: areas.map((a) => a.label).join(" · "),
  };
}
/** 운영자가 선택한 익명 후보의 최신 비교 결과다. */
type Comparison = Awaited<ReturnType<typeof compare>>;
/** 협의 가능 여부와 필수 충돌을 양쪽 조건 옆에 표시한다. */
function ComparisonPanel({ data }: { data: Comparison }) {
  const c = data.candidate;
  return (
    <div className="member-stack">
      <h3>
        {c.alias} · {c.grade}
      </h3>
      {c.differences.length ? (
        c.differences.map((d) => (
          <p
            key={d.reason}
            className={d.blocking ? "cf-error" : "member-response"}
          >
            {d.blocking ? "추천 불가" : "확인 필요"} · {d.reason}
          </p>
        ))
      ) : (
        <p className="member-response">모든 조건이 맞아요.</p>
      )}
      {c.expires && <p>예상 응답 기한 · {c.expires}</p>}
      <div className="op-compare">
        <section className="member-stack">
          <h3>공고 조건</h3>
          <Facts rows={{ "근무 지역": data.place, ...data.offer }} />
        </section>
        <section className="member-stack">
          <h3>강사 희망 조건</h3>
          <Facts
            rows={{
              "희망 지역": data.preferred,
              ...data.preference,
              "급여 기준": data.unit,
            }}
          />
        </section>
      </div>
    </div>
  );
}

/** 한 번의 비교 결과에 한 요청 번호를 배정한다. 응답 유실 후 재전송할 때도 바꾸지 않는다. */
function SendRecommendation({
  user,
  jobId,
  number,
  data,
  action,
  finish,
}: {
  user: WebMember;
  jobId: string;
  number: number;
  data: Comparison;
  action: ReturnType<typeof useMemberAction>;
  finish: (message: string) => void;
}) {
  const [confirm, setConfirm] = useState(false),
    request = useRef<string | null>(null);
  const c = data.candidate;
  if (!c.allowed) return null;
  /** 클릭이 확정된 뒤에만 번호를 발급한다. 이전 요청이 끝나기 전에는 다시 보내지 않는다. */
  function submit() {
    setConfirm(false);
    if (action.busy) return;
    const requestId = (request.current ??= crypto.randomUUID());
    action.run(
      (s) => recommend(user, jobId, c, requestId, s),
      (receipt) =>
        finish(
          "양쪽에 추천을 보냈어요. 매칭 " +
            receipt.matchNo +
            " · " +
            receipt.roundNo +
            "회 · 응답 기한 " +
            receipt.expires,
        ),
    );
  }
  return (
    <>
      <button
        className="svc-btn primary"
        disabled={action.busy}
        onClick={() => setConfirm(true)}
      >
        양쪽에 추천 보내기
      </button>
      <ActionMessage action={action} />
      {confirm && (
        <ConfirmationDialog
          title="양쪽에 추천을 보낼까요?"
          confirmLabel="추천 보내기"
          closeLabel="조합 다시 선택"
          onClose={() => setConfirm(false)}
          onConfirm={submit}
        >
          <p>원장과 강사에게 동시에 익명으로 전달돼요.</p>
          <p>
            BT-{number} · {data.offer.과목} · {data.place}
          </p>
          <p>
            {c.alias} · {c.grade}
          </p>
          {c.differences.length > 0 && (
            <p>{c.differences.map((d) => d.reason).join(" · ")}</p>
          )}
          <p>예상 응답 기한 · {c.expires}</p>
        </ConfirmationDialog>
      )}
    </>
  );
}
/** 목록과 비교 모두 열람 기록이 남으므로 클릭할 때만 읽고 만료된 후보는 새로 선택한다. */
export function Candidates({
  user,
  jobId,
  number,
  version,
  finish,
}: {
  number: number;
  version: number;
  finish: (message: string) => void;
  user: WebMember;
  jobId: string;
}) {
  const [page, setPage] = useState<Awaited<ReturnType<typeof candidates>>>(),
    [selected, setSelected] = useState<Comparison>(),
    action = useMemberAction(() =>
      finish(
        "추천 조건이 변경되었거나 이미 처리된 조합이에요. 후보를 다시 조회해 주세요.",
      ),
    );
  const stale = action.error?.status === 404 || action.error?.status === 400;
  /** 목록을 새로 읽을 때 기존 임시 키와 비교 결과를 비운다. */
  function load(more = false) {
    const previous = more ? page : undefined;
    setSelected(undefined);
    if (!more) setPage(undefined);
    action.run(
      (s) => candidates(user, jobId, s, previous?.nextCursor ?? undefined),
      (next) => setPage(previous ? appendPage(previous, next) : next),
    );
  }
  return (
    <section className="member-stack">
      <div className="member-row">
        <h3>익명 강사 후보</h3>
        <button
          disabled={action.busy}
          className="svc-btn outline"
          onClick={() => load()}
        >
          {page ? "후보 새로고침" : "후보 조회"}
        </button>
      </div>
      {(!selected || stale) && <ActionMessage action={action} />}
      {stale ? (
        <p className="cf-error">
          공고 상태가 바뀌었거나 후보가 만료됐어요. 공고와 후보 목록을 다시
          확인해 주세요.
        </p>
      ) : (
        page && (
          <>
            {!page.items.length && <p>현재 비교할 익명 후보가 없어요.</p>}
            {page.items.map((row) => (
              <button
                type="button"
                key={row.id}
                disabled={action.busy}
                className="op-candidate"
                aria-pressed={selected?.candidate.id === row.id}
                onClick={() => {
                  setSelected(undefined);
                  action.run(
                    (s) => compare(user, jobId, row.id, s),
                    setSelected,
                  );
                }}
              >
                <span>
                  <strong>
                    {row.alias} · 경력 {row.career}개월
                  </strong>
                  <br />
                  <span className={row.allowed ? "" : "cf-error"}>
                    {row.grade}
                  </span>
                </span>
                <b>조건 비교</b>
              </button>
            ))}
            {page.nextCursor && (
              <button
                className="svc-btn outline"
                disabled={action.busy}
                onClick={() => load(true)}
              >
                후보 더 보기
              </button>
            )}
            {selected && (
              <>
                <ComparisonPanel data={selected} />
                {selected.candidate.jobVersion !== version ? (
                  <p role="alert" className="cf-error">
                    공고 조건이 바뀌었어요. 상세를 닫고 다시 열어 주세요.
                  </p>
                ) : (
                  <SendRecommendation
                    key={selected.candidate.id}
                    jobId={jobId}
                    user={user}
                    data={selected}
                    number={number}
                    action={action}
                    finish={finish}
                  />
                )}
              </>
            )}
          </>
        )
      )}
    </section>
  );
}
