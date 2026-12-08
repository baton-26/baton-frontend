import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Recommendation } from "../member/recommendations";
import { Status } from "./layout";

/** 현재 학원·공고에 속한 원장의 기록 요청을 실제 매칭 번호에 연결한다. */
export function InterviewResultRequests({
  items,
}: {
  items: Recommendation[];
}) {
  const pending = items.filter(
    (item) =>
      item.role === "owner" &&
      (item.resultStatus === "recordable" || item.resultStatus === "undecided"),
  );
  if (!pending.length) return null;
  const requested = pending.some(
    (item) => item.resultRequested || item.resultStatus === "recordable",
  );
  const title = requested ? "결과 기록 필요" : "채용 결정 대기";
  return (
    <section className="svc-panel rec-stack" aria-label={title}>
      <div className="svc-panel-head">
        <h2>{title}</h2>
        <Status tone="amber">{pending.length}건</Status>
      </div>
      {pending.map((item) => (
        <div className="rec-result" key={item.number}>
          <div>
            <strong>TC-{item.number}</strong>
            <p>
              {item.posting} · {item.subject} ·{" "}
              {item.resultStatus === "undecided"
                ? "아직 결정 전"
                : "면접 진행 여부 확인"}
            </p>
          </div>
          <Link
            className="svc-btn outline"
            prefetch={false}
            href={"/matches/" + item.number + "/result"}
          >
            결과 기록 <ArrowRight size={15} />
          </Link>
        </div>
      ))}
    </section>
  );
}
