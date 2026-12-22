import Link from "next/link";
import { HiringAnswer } from "@/components/member/hiring-answer";
import { formatMatchDeadline } from "@/components/member/recommendations";
import { reviewStatus, type HiringReview } from "./hiring-review";

/** 회원에게는 본인의 다음 행동과 최종 결과만 표시한다. 검토 근거와 처리자는 서버에 남긴다. */
export function HiringCard({
  owner,
  review,
  now,
  number,
  posting,
  area,
  revision,
}: {
  owner: boolean;
  review: HiringReview;
  now: number;
  number: string;
  posting: string;
  area: string;
  revision: number;
}) {
  const status = reviewStatus(review, now);
  const pending = status === "pending";
  const disputed = status === "disputed";
  const expired = !pending && !review.confirmedAt && !review.disputedAt;
  const title = pending
    ? owner
      ? "채용 결과를 기록했어요"
      : "채용이 결정된 게 맞나요?"
    : disputed
      ? owner
        ? "채용 기록에 이의가 접수됐어요"
        : "이의가 접수됐어요"
      : status === "not-hired"
        ? "미채용으로 최종 확정됐어요"
        : review.decision
          ? "채용으로 최종 확정됐어요"
          : "채용이 확정됐어요";
  const phase = pending
    ? owner
      ? "확인 대기"
      : "확인 요청"
    : disputed
      ? "운영자 확인 중"
      : expired
        ? "확인 기한 경과"
        : "확인 완료";
  const summary = pending
    ? owner
      ? "강사에게 채용 사실을 확인하고 있어요. 이의 없이 확인 기한이 지나면 채용으로 확정돼요."
      : "학원에서 채용으로 기록했어요. 실제로 안내받은 결과와 같은지 확인해 주세요."
    : disputed
      ? "운영자가 양쪽에 사실을 확인하고 있어요. 확인이 끝나면 결과를 알려드릴게요."
      : review.decision
        ? "운영자가 채용 사실을 확인하고 최종 결과를 기록했어요."
        : expired
          ? "확인 기한까지 응답이나 이의가 없어 채용으로 확정됐어요."
          : "강사가 채용 사실을 확인했어요.";
  return (
    <section
      className="svc-panel ir-panel ir-review"
      aria-labelledby="hiring-title"
    >
      <strong>면접 결과 / {phase}</strong>
      <h1 id="hiring-title">{title}</h1>
      <p>{summary}</p>
      <div className="ir-summary">
        <b>
          {owner
            ? "TC-" + number + " · " + posting
            : "AC-" + number + " · " + area}
        </b>
        <dl className="ir-facts">
          {!owner && (
            <div>
              <dt>공고 번호</dt>
              <dd>{posting}</dd>
            </div>
          )}
          {owner && pending && (
            <div>
              <dt>모집 선택</dt>
              <dd>
                {
                  {
                    close: "모집 종료",
                    keep: "모집 계속",
                    unchanged: "기존 상태 유지",
                  }[review.recruitment]
                }
              </dd>
            </div>
          )}
          {pending && (
            <div>
              <dt>확인 기한</dt>
              <dd>{formatMatchDeadline(review.dueAt)}</dd>
            </div>
          )}
          {(!pending || owner) && (
            <div>
              <dt>현재 상태</dt>
              <dd>
                {pending
                  ? "강사 확인 대기"
                  : disputed
                    ? "운영자 확인 중"
                    : status === "hired"
                      ? "채용 확정"
                      : "미채용 확정"}
              </dd>
            </div>
          )}
        </dl>
      </div>
      {review.disputedAt && (
        <p className="ir-info">
          {disputed
            ? "양쪽 모두 상대방의 개인정보를 더 볼 수 없어요. "
            : "상대방의 개인정보는 다시 공개되지 않아요. "}
          {owner
            ? "이미 종료한 공고는 다시 열리지 않아요."
            : disputed
              ? "확인 기한이 지나도 자동으로 확정되지 않아요."
              : ""}
        </p>
      )}
      {pending && owner && (
        <p className="ir-info">확인이 끝나면 알림으로 알려드릴게요.</p>
      )}
      {pending && !owner ? (
        <>
          <p className="ir-info">기한까지 답이 없으면 채용으로 확정돼요.</p>
          <p>
            ‘아니에요’를 선택하면 이의가 접수돼요. 양쪽 모두 상대방의 개인정보를
            볼 수 없게 되고 운영자가 사실을 확인해요.
          </p>
          <HiringAnswer number={number} revision={revision} />
        </>
      ) : (
        <Link
          className="svc-btn primary"
          href={owner ? "/owner" : "/proposals?role=instructor"}
        >
          {owner ? "내 구인으로" : "추천 공고함으로"}
        </Link>
      )}
    </section>
  );
}
