"use client";

import { countLabel } from "@/app/_lib/api/home";
import { useState } from "react";
import {
  reviewStates,
  roundLabel,
  outcomeLabel,
  statusLabels,
  type Outcome,
  type readRound,
} from "@/app/_lib/api/academy-data";
import {
  getQueue,
  getHistory,
  openReview,
  decideReview,
  type Decision,
  type QueueStatus,
  type Review,
} from "@/app/_lib/api/academy-reviews";
import { appendPage, type Page } from "@/app/_lib/api/member-data";
import type { WebMember } from "@/app/_lib/api/session";
import { AcademySnapshot, submittedTime } from "../member/academy-snapshot";
import {
  MemberWorkspace,
  ActionMessage,
  useMemberAction,
} from "../member/workspace";
import { resolveRegions } from "../member/region-names";
import { VerificationDecision } from "./verification-decision";

/** 실계정에는 식별 정보 없는 검수 목록만 기본 제공한다. */
export function AcademyReviews() {
  return (
    <MemberWorkspace
      title="학원 인증 검수"
      description="신청서와 이전 이력을 열람하면 기록이 남아요. 검수에 필요한 항목만 열어 주세요."
      load={getQueue}
    >
      {(user, initial) => <ReviewQueue user={user} initial={initial} />}
    </MemberWorkspace>
  );
}

/** 원문을 포함하지 않는 목록 항목이다. */
type Ticket = ReturnType<typeof readRound>;
/** 운영자가 열람한 사본과 해당 시점 소재지의 표시 이름이다. */
type Submission = Review & { region?: string };

/** 상세나 사본을 읽는 경로를 이벤트 처리기에만 둔다. */
export async function submitted(
  user: WebMember,
  id: string,
  signal: AbortSignal,
): Promise<Submission> {
  const review = await openReview(user, id, signal);
  const code = review.snapshot.regionId;
  const [region] = await resolveRegions(user, code ? [code] : [], signal);
  return { ...review, region: region?.label };
}

/** 결정된 회차는 재처리할 수 없도록 사본과 결과만 제공한다. */
function SubmissionCard({ review }: { review: Submission }) {
  return (
    <section className="cf-card member-stack">
      <div className="member-row">
        <h2>{roundLabel(review)} 신청서</h2>
        <span className="member-badge">{statusLabels[review.status]}</span>
      </div>
      <p className="cf-hint">{submittedTime(review.submittedAt)} 제출</p>
      <AcademySnapshot details={review.snapshot} region={review.region} />
      {review.decision && (
        <>
          <h3>원장에게 전달한 사유</h3>
          <p>{review.decision.reason}</p>
          <h3>내부 메모</h3>
          <p>{review.decision.internalNote || "작성한 메모가 없어요."}</p>
        </>
      )}
    </section>
  );
}

/** 상태를 바꾸거나 결정을 완료하면 이전 신청 원문과 비교 자료를 즉시 해제한다. */
export function ReviewQueue({
  opened,
  onReturn,
  user,
  initial,
}: {
  user: WebMember;
  initial: Page<Ticket>;
  opened?: Submission;
  onReturn?: (message?: string) => void;
}) {
  const [status, setStatus] = useState<QueueStatus>("PENDING");
  const [queue, setQueue] = useState(initial);
  const [review, setReview] = useState<Submission | undefined>(opened);
  const [history, setHistory] = useState<Page<Outcome>>();
  const [previous, setPrevious] = useState<Submission>();
  const action = useMemberAction();
  /** 이전 회차 비교 자료를 다음 열람에 남기지 않는다. */
  function close() {
    setReview(undefined);
    setHistory(undefined);
    setPrevious(undefined);
    action.clear();
  }
  /** 목록 조회에는 상세나 이력 조회가 따라오지 않는다. */
  function list(next: QueueStatus, cursor?: string) {
    action.run(
      (signal) => getQueue(user, signal, next, cursor),
      (page) => {
        setStatus(next);
        setQueue(cursor ? appendPage(queue, page) : page);
      },
    );
  }
  /** 이미 열람한 회차를 다시 선택해도 자동으로 원문을 읽지 않는다. */
  function historyPage(id: string, cursor?: string) {
    action.run(
      (signal) => getHistory(user, id, signal, cursor),
      (page) =>
        setHistory(history && cursor ? appendPage(history, page) : page),
    );
  }
  /** 결정 성공 시 요청한 행만 제거한다. 다음 목록 요청이 실패해도 결정을 재전송하지 않는다. */
  function decide(item: Review, decision: Decision) {
    const message =
      roundLabel(item) +
      " 신청을 " +
      statusLabels[decision.status] +
      " 처리했어요.";
    action.run(
      (signal) => decideReview(user, item, decision, signal),
      () => {
        if (onReturn) return onReturn(message);
        close();
        setQueue({
          ...queue,
          items: queue.items.filter((row) => row.id !== item.id),
        });
      },
      message,
    );
  }
  return (
    <fieldset disabled={action.busy} className="member-stack">
      {!review && (
        <h2>
          {statusLabels[status]} {countLabel(queue)}
        </h2>
      )}
      {!review ? (
        <section className="cf-card member-stack">
          <div className="member-row">
            <div className="member-actions">
              {reviewStates.map((code) => (
                <button
                  className="member-chip"
                  key={code}
                  aria-pressed={status === code}
                  onClick={() => list(code)}
                >
                  {statusLabels[code]}
                </button>
              ))}
            </div>
            <button className="svc-btn outline" onClick={() => list(status)}>
              목록 새로고침
            </button>
          </div>
          {!queue.items.length && !queue.nextCursor && (
            <p className="cf-hint">
              {statusLabels[status]} 상태의 신청이 없어요.
            </p>
          )}
          {queue.items.map((item) => (
            <div className="member-row member-list-item" key={item.id}>
              <div>
                <strong>{outcomeLabel(item)}</strong>
                <p className="cf-hint">
                  {submittedTime(item.submittedAt)} 제출
                </p>
              </div>
              <button
                className="svc-btn outline"
                onClick={() =>
                  action.run(
                    (signal) => submitted(user, item.id, signal),
                    setReview,
                  )
                }
              >
                신청서 열람
              </button>
            </div>
          ))}
          {queue.nextCursor && (
            <button
              className="svc-btn outline"
              onClick={() => list(status, queue.nextCursor!)}
            >
              신청 더 보기
            </button>
          )}
        </section>
      ) : (
        <>
          <div className="member-row">
            <button
              className="svc-btn outline"
              onClick={() => (onReturn ? onReturn() : close())}
            >
              {onReturn ? "업무 목록으로" : "검수 목록으로"}
            </button>
            {!history && (
              <button
                className="svc-btn outline"
                onClick={() => historyPage(review.id)}
              >
                이전 이력 열람
              </button>
            )}
          </div>
          <SubmissionCard review={review} />
          {history && (
            <section className="cf-card member-stack">
              <h2>같은 학원의 신청 이력</h2>
              {history.items.every((item) => item.id === review.id) &&
                !history.nextCursor && <p>다른 신청 이력이 없어요.</p>}
              {history.items
                .filter((item) => item.id !== review.id)
                .map((item) => (
                  <div className="member-row" key={item.id}>
                    <span>
                      {outcomeLabel(item)} · {submittedTime(item.submittedAt)}
                    </span>
                    <button
                      className="svc-btn outline"
                      onClick={() =>
                        previous?.id === item.id
                          ? setPrevious(undefined)
                          : action.run(
                              (signal) => submitted(user, item.id, signal),
                              setPrevious,
                            )
                      }
                    >
                      {previous?.id === item.id
                        ? "비교 닫기"
                        : "제출 사본 비교"}
                    </button>
                  </div>
                ))}
              {history.nextCursor && (
                <button
                  className="svc-btn outline"
                  onClick={() => historyPage(review.id, history.nextCursor!)}
                >
                  이력 더 보기
                </button>
              )}
            </section>
          )}
          {previous && <SubmissionCard review={previous} />}
          {review.status === "PENDING" && (
            <VerificationDecision
              submit={(decision) => decide(review, decision)}
            />
          )}
        </>
      )}
      <ActionMessage action={action} />
      {review && action.error?.status === 409 && (
        <button
          className="svc-btn outline"
          onClick={() => {
            if (onReturn) return onReturn();
            close();
            list(status);
          }}
        >
          작성 내용 닫고 목록 새로고침
        </button>
      )}
    </fieldset>
  );
}
