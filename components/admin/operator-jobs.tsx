"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import {
  operatorJobs,
  operatorJob,
  jobActivity,
} from "@/app/_lib/api/operator-jobs";
import { label } from "@/app/_lib/api/jobs";
import { resolveRegions } from "../member/region-names";
import { useMemberAction, ActionMessage } from "../member/workspace";
import { Facts } from "../member/work-controls";
import { Candidates } from "./operator-candidates";
import { OperatorNotes } from "./operator-notes";
import { JobNumber, Filter, OperatorSearch } from "./operator-search";

/** 같은 페이지에 속한 공고의 지역명을 한꺼번에 조회한다. */
async function list(
  user: WebMember,
  query: URLSearchParams,
  signal: AbortSignal,
  cursor?: string,
) {
  const page = await operatorJobs(user, query, signal, cursor);
  const areas = await resolveRegions(
    user,
    page.items.map((item) => item.region),
    signal,
  );
  return {
    ...page,
    items: page.items.map((item, i) => ({ ...item, place: areas[i].label })),
  };
}

/** 상세 조회 시점의 근무지와 조건을 함께 사용한다. */
export async function readOpening(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const job = await operatorJob(user, id, signal);
  const [area] = await resolveRegions(user, [job.summary.region], signal);
  return { ...job, place: area.label };
}

/** 선택한 공고의 채용 조건과 진행 이력을 읽기 전용으로 표시한다. */
export function OpeningDetail({
  finish,
  item,
  user,
}: {
  user: WebMember;
  finish: (message: string) => void;
  item: Awaited<ReturnType<typeof readOpening>>;
}) {
  const j = item.summary;
  return (
    <div className="member-stack">
      <h3>BT-{j.publicNo} · 현재 모집 조건</h3>
      <Facts
        rows={{
          "추천 상태": label(jobActivity, j.status),
          "진행 / 누적": j.active + "건 / " + j.total + "건",
          과목: j.subjects,
          "수강 대상": j.grades,
          "근무 지역": item.place,
          ...item.facts,
          "모집 마감": j.closes,
          ...(j.waiting ? { "추천 대기 시작": j.waiting } : {}),
        }}
      />
      <Link
        className="svc-btn outline"
        href={"/admin/matches/search?publicNo=" + j.publicNo}
        prefetch={false}
      >
        이 공고의 매칭 보기
      </Link>
      {j.status === "ON_HOLD" ? (
        <p className="member-response">
          학원 검수 중에는 후보를 조회할 수 없어요.
        </p>
      ) : (
        <Candidates
          user={user}
          jobId={j.id}
          number={j.publicNo}
          version={item.version}
          finish={finish}
        />
      )}
      <OperatorNotes
        subject={{ kind: "jobRequestId", id: j.id }}
        user={user}
        history={item.history}
      />
    </div>
  );
}

/** 상세 요청을 클릭에 한정하고 닫을 때 조회 결과를 비운다. */
function Opening({
  user,
  item,
}: {
  user: WebMember;
  item: Awaited<ReturnType<typeof list>>["items"][number];
}) {
  const [detail, set] = useState<Awaited<ReturnType<typeof readOpening>>>(),
    action = useMemberAction();
  const [notice, setNotice] = useState("");
  const feedback = useRef<HTMLDivElement>(null);
  const [latest, setLatest] = useState(item);
  const j = detail?.summary ?? latest;
  // 비교 화면과 확인창이 제거된 뒤 성공·충돌 안내가 작은 화면에도 보이게 한다.
  useEffect(() => {
    if (notice) feedback.current?.scrollIntoView({ block: "center" });
  }, [notice, detail]);
  /** 전송 응답은 보존하고, 변경된 진행 건수는 상세 조회가 성공했을 때만 교체한다. */
  function finish(message: string) {
    setNotice(message);
    set(undefined);
    action.run(
      (s) => readOpening(user, j.id, s),
      (row) => {
        setLatest({ ...row.summary, place: row.place });
        set(row);
      },
    );
  }
  return (
    <>
      <div className="member-row">
        <span className="member-badge">{label(jobActivity, j.status)}</span>
        <span>
          진행 {j.active}건 · 누적 {j.total}건
        </span>
      </div>
      <h2>
        BT-{j.publicNo} · {j.subjects} · {j.work}
      </h2>
      <p>
        {detail?.place ?? latest.place} · {j.grades} · {j.pay}
      </p>
      <div className="member-row">
        <span>{j.closes} 마감</span>
        <button
          className="svc-btn outline"
          disabled={action.busy}
          aria-expanded={!!detail}
          onClick={() =>
            detail
              ? set(undefined)
              : action.run((s) => readOpening(user, j.id, s), set)
          }
        >
          {detail ? "상세 닫기" : "공고 상세"}
        </button>
      </div>
      {notice && (
        <div ref={feedback}>
          <p className="member-response" role="status">
            {notice}
          </p>
        </div>
      )}
      <ActionMessage action={action} />
      {detail && <OpeningDetail item={detail} user={user} finish={finish} />}
    </>
  );
}

/** 공개 게시판과 분리된 운영자 모집 공고 검색 화면이다. */
export function OperatorJobs() {
  return (
    <OperatorSearch
      title="모집 공고"
      description="게시판 공개 여부와 관계없이 모집 중인 공고를 확인해요. 상세 열람은 기록에 남아요."
      list={list}
      filters={(query) => (
        <>
          <JobNumber query={query} />
          <Filter
            name="status"
            title="추천 상태"
            values={jobActivity}
            query={query}
          />
        </>
      )}
      row={(user, item) => <Opening user={user} item={item} />}
    />
  );
}
