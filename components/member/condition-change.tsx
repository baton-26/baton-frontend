import { ArrowLeftRight, Clock3, Info } from "lucide-react";
import { ConditionDialog } from "../condition-controls";
import type {
  ChangeReview,
  ConditionDelta,
  ConditionNotice,
} from "./condition-revision";
import {
  formatMatchDeadline,
  type MatchRole,
  type MatchStatus,
} from "./recommendations";
import "./condition-change.css";

/** 항목마다 변경 전과 후를 나란히 놓아 긴 목록을 스크롤해도 기준을 알 수 있게 한다. */
export function ChangesTable({ rows }: { rows: ConditionDelta[] }) {
  return (
    <div className="change-pairs">
      {rows.map((row) => (
        <section key={row.label}>
          <h3>{row.label}</h3>
          <dl>
            <div>
              <dt>변경 전</dt>
              <dd>{row.before}</dd>
            </div>
            <div>
              <dt>변경 후</dt>
              <dd>{row.after}</dd>
            </div>
          </dl>
        </section>
      ))}
    </div>
  );
}

/** 이름이나 연락처를 포함하지 않는 서버의 미리보기 대상만 표시한다. */
function InterviewImpact({ review }: { review: ChangeReview }) {
  const { cancelled, maintained } = review;
  if (!cancelled.length && !maintained.length) return null;
  return (
    <section className="change-impact">
      <h3>조율 중이거나 확정된 면접</h3>
      <p>
        양쪽 모두 필수로 정한 조건이 서로 맞지 않는 경우에만 면접이 취소돼요.
      </p>
      {cancelled.length > 0 && (
        <div className="impact-cancel">
          <strong>면접 {cancelled.length}건이 취소돼요.</strong>
          {cancelled.join(" · ")}
        </div>
      )}
      {maintained.length > 0 && (
        <div className="impact-keep">
          <strong>면접 {maintained.length}건은 그대로 진행돼요.</strong>
          {maintained.join(" · ")} · 상대에게 변경 내용을 알려요.
        </div>
      )}
    </section>
  );
}

/** 서버가 확정한 절대 기한을 시각과 텍스트로 제공한다. */
export function Deadline({ due, label }: { due: string; label: string }) {
  return (
    <p className="change-deadline">
      <Clock3 size={16} aria-hidden="true" /> <span>{label}</span>
      <time dateTime={due}>{formatMatchDeadline(due)}</time>
    </p>
  );
}

/** 수정자가 영향을 읽고 명시적으로 저장하거나 기존 입력으로 돌아간다. */
export function ChangeDialog({
  review,
  role,
  busy,
  onCancel,
  onConfirm,
  onRecheck,
}: {
  review: ChangeReview | null;
  role: MatchRole;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onRecheck: () => void;
}) {
  if (review?.outdated)
    return (
      <ConditionDialog open onClose={onCancel} title="면접 현황이 달라졌어요">
        <div className="change-dialog-content" role="alert">
          <p>방금 면접 상황이 바뀌었어요. 다시 확인해 주세요.</p>
          <div className="impact-recheck">
            아직 변경 내용이 저장되지 않았어요. 취소되거나 유지되는 면접 목록을
            다시 확인해 주세요.
          </div>
          <div className="cf-dialog-actions">
            <button
              type="button"
              className="cf-button outline"
              disabled={busy}
              onClick={onCancel}
            >
              돌아가기
            </button>
            <button
              type="button"
              className="cf-button primary"
              disabled={busy}
              onClick={onRecheck}
            >
              다시 확인
            </button>
          </div>
        </div>
      </ConditionDialog>
    );
  return (
    <ConditionDialog
      open={!!review}
      onClose={onCancel}
      title={
        role === "owner" ? "구인 조건을 변경할까요?" : "희망 조건을 변경할까요?"
      }
    >
      {review && (
        <div className="change-dialog-content">
          <p>
            내가 이미 선택한 응답은 유지돼요. 변경한 조건은 상대에게 안내돼요.
          </p>
          <ChangesTable rows={review.rows} />
          {review.ask > 0 && (
            <p>
              {role === "owner" ? "강사" : "원장"}{" "}
              <strong>{review.ask}명</strong>에게 변경된 조건으로 면접 의사를
              다시 물어요.
            </p>
          )}
          {review.end > 0 && (
            <p>
              조건이 맞지 않게 된 추천 <strong>{review.end}건</strong>은
              종료돼요.
            </p>
          )}
          {!review.ask &&
            !review.end &&
            !review.cancelled.length &&
            !review.maintained.length && <p>현재 변경할 추천이 없어요.</p>}
          {review.deadlines.map((due) => (
            <Deadline
              key={due}
              due={due}
              label={
                review.deadlines.length === 1
                  ? "새 응답 마감"
                  : "추천별 새 응답 마감"
              }
            />
          ))}
          <InterviewImpact review={review} />
          <div className="cf-dialog-actions">
            <button
              type="button"
              className="cf-button outline"
              onClick={onCancel}
              disabled={busy}
            >
              돌아가기
            </button>
            <button
              type="button"
              className="cf-button primary"
              onClick={onConfirm}
              disabled={busy}
            >
              {busy ? "저장 중…" : "변경 내용 저장"}
            </button>
          </div>
        </div>
      )}
    </ConditionDialog>
  );
}

/** 변경 원인과 본인에게 필요한 다음 동작만 제공한다. 일반 거절·만료에는 표시하지 않는다. */
export function ChangePanel({
  change,
  role,
  status,
  due,
}: {
  change: ConditionNotice;
  role: MatchRole;
  status: MatchStatus;
  due: string;
}) {
  const author = change.actor === role;
  const subject = change.actor === "owner" ? "공고 조건" : "강사 희망 조건";
  const title = change.ended
    ? subject + "이 변경되어 종료되었습니다"
    : author
      ? "변경 내용을 저장했어요"
      : subject + "이 변경되었습니다";
  let message = "";
  if (!change.ended) {
    if (author && change.retained)
      message =
        "내가 선택한 " +
        (change.retained === "want" ? "면접 희망" : "거절") +
        "은 유지돼요.";
    else if (status === "required")
      message = author
        ? "변경된 조건으로 면접 의사를 선택해 주세요."
        : "변경된 조건을 확인하고 면접 의사를 다시 선택해 주세요.";
    else message = "변경된 조건에 대한 내 응답을 저장했어요.";
  }
  const Icon = change.ended ? Info : ArrowLeftRight;
  return (
    <section
      id="match-condition-changes"
      tabIndex={-1}
      className="svc-panel change-panel"
      aria-label="조건 변경 안내"
    >
      <header>
        <span className="change-icon">
          <Icon size={19} aria-hidden="true" />
        </span>
        <div>
          <h2>{title}</h2>
          {message && <p>{message}</p>}
        </div>
      </header>
      <ChangesTable rows={change.rows} />
      {!change.ended && (
        <>
          <Deadline due={due} label="양측 공통 새 응답 마감" />
          {change.capped && <p>공고의 모집 마감 시각에 맞춘 기한이에요.</p>}
        </>
      )}
    </section>
  );
}
