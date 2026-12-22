"use client";
import { useState } from "react";
import { ProxyDialog } from "./case-forms";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Heading } from "./ui";
import { adminMatchPreview } from "./match-preview";
import { useAdminPreview } from "./preview";
import { InterviewResultForm } from "../member/interview-result-form";
import {
  absenceLabels,
  hiringLabels,
  type ResultDecision,
} from "../member/interview-result-types";
import "../member/interview-result.css";

/** 원장과 같은 문항을 사용하고 대리 기록은 운영 예시 이력에만 구분해 보관한다. */
export function OperatorResult() {
  const { state, record, error } = useAdminPreview();
  const [draft, setDraft] = useState<ResultDecision | null>(null);
  const query = useSearchParams();
  const match = adminMatchPreview(
    query.get("match"),
    query.get("state"),
    state.operatorResult,
  );
  if (!match?.interview) {
    return (
      <section className="svc-panel">
        <h1>면접 결과를 기록할 수 없어요</h1>
        <p>면접 시간이 지난 매칭에서만 결과를 기록할 수 있어요.</p>
        <Link className="svc-back" href="/admin">
          업무 현황으로
        </Link>
      </section>
    );
  }
  const {
    number,
    posting,
    result,
    undecided,
    interview,
    canRecord,
    historySection,
  } = match;
  /** 운영팀의 미진행 사유는 내부 이력으로만 남긴다. */
  function submit(value: ResultDecision) {
    if (!canRecord) return false;
    const status = value.held
      ? hiringLabels[value.hiring]
      : value.next === "close"
        ? "매칭 종료"
        : "면접 일정 다시 잡기";
    const detail = value.held
      ? status
      : absenceLabels[value.reason] + " · " + status;
    return record(
      historySection,
      "면접 결과 대리 기록 · 매칭 " + number,
      detail,
      {
        operatorResult: status,
      },
    );
  }
  return (
    <div className="rec-page ir-page">
      <Link className="svc-back" href={interview.detailHref}>
        ← 매칭 관리로
      </Link>
      <Heading
        eyebrow={"매칭 " + number + " / " + posting}
        title="면접 결과 대리 기록"
        description={
          undecided
            ? "최종 채용 결과를 선택해 주세요."
            : result
              ? "저장한 면접 결과를 확인해 주세요."
              : "면접 진행 여부를 선택해 주세요."
        }
      />
      <p className="ir-hint">
        지난 면접의 독립된 시연이에요. 회원과 공유할 기록은{" "}
        <Link className="svc-back" href="/admin/matches">
          매칭 관리의 면접 결과 대리 기록
        </Link>
        에서 확인해 주세요.
      </p>
      {result === hiringLabels.hired ? (
        <section className="svc-panel ir-panel" role="status">
          <h2>강사에게 확인을 요청했어요</h2>
          <p>
            채용으로 대신 기록했어요. 강사가 확인하거나 이의 없이 기한이 지나면
            최종 확정돼요.
          </p>
          <p>{posting} · 강사 확인 대기</p>
        </section>
      ) : (
        result && (
          <section className="svc-panel" role="status">
            <h2>{result}</h2>
            <p>운영자 대리 기록을 저장했어요.</p>
          </section>
        )
      )}
      {canRecord && (
        <InterviewResultForm
          key={result ?? "empty"}
          number={number}
          posting={posting}
          slot={interview.slot}
          revision={0}
          undecided={undecided}
          requested={false}
          onOperatorSave={(value) => {
            setDraft(value);
            return true;
          }}
        />
      )}
      {draft && (
        <ProxyDialog
          decision={draft}
          number={number}
          posting={posting}
          cancel={() => setDraft(null)}
          confirm={() => {
            if (submit(draft)) setDraft(null);
          }}
          error={error}
        />
      )}
      {!draft && error && <p role="alert">{error}</p>}
    </div>
  );
}
