"use client";
import { useState } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import {
  operatorMatches,
  operatorMatch,
  stages,
  recordingLabels,
  type matchRow,
} from "@/app/_lib/api/operator-matches";
import { resultStates } from "@/app/_lib/api/hiring";
import { label } from "@/app/_lib/api/jobs";
import { useMemberAction, ActionMessage } from "../member/workspace";
import { AttendanceForm, ReportHiring } from "../member/hiring-panel";
import { Facts } from "../member/work-controls";
import { OperatorNotes } from "./operator-notes";
import { Filter, JobNumber, OperatorSearch } from "./operator-search";

/** 대리 기록은 상세에서 확인한 현재 회차만 사용한다. 저장과 충돌 뒤에는 기존 입력을 닫고 다시 읽는다. */
export function MatchDetail({
  user,
  item,
  refresh,
}: {
  user: WebMember;
  item: Awaited<ReturnType<typeof operatorMatch>>;
  refresh: (message: string) => void;
}) {
  const m = item.summary;
  /** 기존 일정으로 다시 저장하지 않도록 충돌한 회차의 양식을 폐기한다. */
  function conflict() {
    refresh(
      "다른 변경이 있어 저장하지 못했어요. 최신 매칭 상태를 확인해 주세요.",
    );
  }
  return (
    <div className="member-stack">
      <h3>
        매칭 {m.matchNo} · BT-{m.publicNo}
      </h3>
      <Facts
        rows={{
          "추천 회차": m.round + "회",
          "진행 단계": label(stages, m.stage),
          "대리 기록": label(recordingLabels, m.recording),
          ...(m.version ? { "일정 회차": m.version + "회" } : {}),
          ...(m.waiting ? { "조율 대기 시작": m.waiting } : {}),
          ...(m.confirmed ? { "확정 일정": m.confirmed } : {}),
          ...(item.slots.length ? { "제안 시간": item.slots.join(" / ") } : {}),
          ...(m.held
            ? {
                "면접 진행": label(
                  { HELD: "진행함", NOT_HELD: "진행하지 않음" },
                  m.held,
                ),
              }
            : {}),
          ...(m.outcome ? { "채용 결과": label(resultStates, m.outcome) } : {}),
        }}
      />
      {(m.meeting || m.canHire) && (
        <p className="member-response">
          당사자에게 확인한 결과만 대리 기록해 주세요. 모집 상태는 변경되지
          않아요.
        </p>
      )}
      {m.meeting && (
        <AttendanceForm
          user={user}
          meeting={m.meeting}
          onConflict={conflict}
          onSaved={() => refresh("면접 진행 여부를 기록했어요.")}
        />
      )}
      {m.canHire && (
        <ReportHiring
          id={m.id}
          user={user}
          undecided={m.recording === "FINAL_DECISION"}
          onConflict={conflict}
          onSaved={(row) =>
            refresh("채용 결과를 기록했어요. " + resultStates[row.status])
          }
        />
      )}
      <OperatorNotes
        subject={{ kind: "caseId", id: m.id }}
        closed={m.stage === "CLOSED"}
        user={user}
        history={item.history}
      />
    </div>
  );
}

/** 펼친 매칭의 최신 상태로 요약도 갱신한다. */
export function MatchCard({
  user,
  initial,
}: {
  user: WebMember;
  initial: ReturnType<typeof matchRow>;
}) {
  const [summary, setSummary] = useState(initial),
    [detail, setDetail] = useState<Awaited<ReturnType<typeof operatorMatch>>>(),
    action = useMemberAction();
  const [notice, setNotice] = useState("");
  /** 새 조회가 실패해도 이전 기록 권한을 재사용하지 않는다. */
  function refresh(message = "") {
    setDetail(undefined);
    setNotice(message);
    action.run(
      (s) => operatorMatch(user, initial.id, s),
      (value) => {
        setSummary(value.summary);
        setDetail(value);
      },
    );
  }
  return (
    <>
      <div className="member-row">
        <span className="member-badge">{label(stages, summary.stage)}</span>
        <strong>
          {[
            summary.delayed && "조율 지연",
            summary.past && "예정 종료 시각 경과",
          ]
            .filter(Boolean)
            .join(" · ")}
        </strong>
      </div>
      <h2>
        매칭 {summary.matchNo} · BT-{summary.publicNo}
      </h2>
      <div className="member-row">
        <span>{label(recordingLabels, summary.recording)}</span>
        <button
          className="svc-btn outline"
          aria-expanded={!!detail}
          disabled={action.busy}
          onClick={() => (detail ? setDetail(undefined) : refresh())}
        >
          {detail ? "상세 닫기" : "매칭 상세 보기"}
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      <ActionMessage action={action} />
      {detail && <MatchDetail user={user} item={detail} refresh={refresh} />}
    </>
  );
}

/** 이전에 끝난 공고도 매칭 번호 또는 공고 번호로 조회한다. */
export function OperatorMatches() {
  return (
    <OperatorSearch
      title="매칭 관리"
      description="매칭 상세에서 일정과 진행 이력을 확인하고 면접 결과를 대리 기록할 수 있어요."
      list={operatorMatches}
      filters={(q) => (
        <>
          <JobNumber query={q} />
          <label>
            매칭 번호
            <input
              name="matchNo"
              inputMode="numeric"
              placeholder="숫자 6자리"
              pattern="[1-9][0-9]{5}"
              maxLength={6}
              defaultValue={q.get("matchNo") ?? ""}
            />
          </label>
          <Filter name="stage" title="진행 단계" values={stages} query={q} />
          <Filter
            name="delayed"
            title="조율 지연"
            values={{ true: "지연", false: "지연 제외" }}
            query={q}
          />
          <Filter
            name="past"
            title="예정 종료 시각"
            values={{ true: "경과", false: "경과 제외" }}
            query={q}
          />
        </>
      )}
      row={(user, initial) => <MatchCard user={user} initial={initial} />}
    />
  );
}
