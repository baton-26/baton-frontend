"use client";
import Link from "next/link";
import { Heading } from "./ui";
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
  const result = state.operatorResult;
  const undecided = result === hiringLabels.undecided;
  /** 운영팀의 미진행 사유는 내부 이력으로만 남긴다. */
  function submit(value: ResultDecision) {
    const status = value.held
      ? hiringLabels[value.hiring]
      : value.next === "close"
        ? "매칭 종료"
        : "면접 일정 다시 잡기";
    const detail = value.held
      ? status
      : absenceLabels[value.reason] + " · " + status;
    return record("match", "면접 결과 대리 기록 · 매칭 482131", detail, {
      operatorResult: status,
    });
  }
  return (
    <div className="rec-page ir-page">
      <Link className="svc-back" href="/admin/matches/match-101">
        ← 매칭 관리로
      </Link>
      <Heading
        eyebrow="매칭 482131 / BT-1048"
        title="면접 결과 대리 기록"
        description="면접 진행 여부를 선택해 주세요."
      />
      {result && (
        <section className="svc-panel" role="status">
          <h2>{result}</h2>
          <p>운영자 대리 기록을 저장했어요.</p>
        </section>
      )}
      {(!result || undecided) && (
        <InterviewResultForm
          key={result ?? "empty"}
          number="482131"
          posting="BT-1048"
          slot={{
            id: "slot-1",
            date: "2026-12-05",
            time: "15:00",
            enabled: true,
          }}
          revision={0}
          undecided={undecided}
          requested={false}
          onOperatorSave={submit}
        />
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
