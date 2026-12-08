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

/** 변경 항목마다 두 열을 유지해 좁은 화면에서도 같은 위치의 값을 비교할 수 있게 한다. */
export function ChangesTable({ rows }: { rows: ConditionDelta[] }) {
  return (
    <table className="change-table">
      <caption className="sr-only">조건 변경 전후 비교</caption>
      <thead>
        <tr>
          <th scope="col">변경 전</th>
          <th scope="col">변경 후</th>
        </tr>
      </thead>
      {rows.map((row) => (
        <tbody key={row.label}>
          <tr>
            <th colSpan={2} scope="rowgroup">
              {row.label}
            </th>
          </tr>
          <tr>
            <td>{row.before}</td>
            <td>{row.after}</td>
          </tr>
        </tbody>
      ))}
    </table>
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
}: {
  review: ChangeReview | null;
  role: MatchRole;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConditionDialog
      open={!!review}
      onClose={onCancel}
      title={
        role === "owner" ? "공고 조건을 변경할까요?" : "희망 조건을 변경할까요?"
      }
    >
      {review && (
        <div className="change-dialog-content">
          <p>중요한 조건을 변경해요. 내가 이미 선택한 응답은 유지돼요.</p>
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
          {review.interviewAsk > 0 && (
            <p>
              진행 중인 면접 <strong>{review.interviewAsk}건</strong>은 변경된
              조건을 확인할 때까지 기존 일정을 보관해요.
            </p>
          )}
          {review.interviewNotice > 0 && (
            <p>
              진행 중인 면접 <strong>{review.interviewNotice}건</strong>은 변경
              내용을 알리고 일정을 유지해요.
            </p>
          )}
          {review.ask === 0 &&
            review.end === 0 &&
            !review.interviewAsk &&
            !review.interviewNotice && <p>현재 변경할 추천이 없어요.</p>}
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
    <section className="svc-panel change-panel" aria-label="조건 변경 안내">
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
