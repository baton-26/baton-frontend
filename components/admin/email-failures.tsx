"use client";

import { useEffect, useRef, useState } from "react";
import {
  listFailures,
  scheduleRetry,
  type Failure,
} from "@/app/_lib/api/email-failures";
import { moment } from "@/app/_lib/api/interviews";
import type { Page } from "@/app/_lib/api/member-data";
import type { WebMember } from "@/app/_lib/api/session";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import {
  ActionMessage,
  MemberWorkspace,
  useMemberAction,
} from "../member/workspace";

/** 운영자가 목록을 열거나 새로고침하는 것만으로는 예약을 생성하지 않는다. */
export function EmailFailures() {
  return (
    <MemberWorkspace
      title="이메일 발송 실패"
      description="최종 실패한 알림 이메일만 표시해요. 가입 인증과 비밀번호 재설정 메일은 포함하지 않아요."
      load={listFailures}
    >
      {(user, initial) => <FailureQueue user={user} initial={initial} />}
    </MemberWorkspace>
  );
}

/** 같은 종류와 시각의 건을 구분할 수 있도록 확인창에도 발송 건 번호를 표시한다. */
function Details({ item }: { item: Failure }) {
  return (
    <div>
      <div className="member-row">
        <strong>{item.title}</strong>
        <span className="member-badge">시도 {item.attemptCount}회</span>
      </div>
      <p>
        최종 실패 ·{" "}
        <time dateTime={item.failedAt}>{moment(item.failedAt)}</time> (한국
        시간)
      </p>
      <p className="cf-hint">발송 ID · {item.id}</p>
    </div>
  );
}

/** 처리한 행만 제거하고 다음 페이지로 이어지는 서버 커서는 유지한다. */
export function FailureQueue({
  user,
  initial,
  onReturn,
}: {
  user: WebMember;
  initial: Page<Failure>;
  onReturn?: (message?: string) => void;
}) {
  const [page, setPage] = useState(initial);
  const [selected, setSelected] = useState<Failure | null>(null);
  const [refreshRequired, setRefreshRequired] = useState(false);
  const action = useMemberAction();
  const feedback = useRef<HTMLDivElement>(null);

  // 작은 화면에서 아래쪽 건을 처리해도 새로고침 버튼과 접수 결과를 함께 보여 준다.
  useEffect(() => {
    if (action.error || action.notice)
      feedback.current?.scrollIntoView({ block: "nearest" });
  }, [action.error, action.notice]);

  /** 이전 시도 횟수로 다시 요청하지 않도록 새 목록을 받은 뒤에만 재시도를 허용한다. */
  function refresh() {
    if (onReturn)
      return onReturn("업무 목록에서 해당 발송 건을 다시 확인해 주세요.");
    action.run(
      (signal) => listFailures(user, signal),
      (latest) => {
        setPage(latest);
        setRefreshRequired(false);
      },
      "최신 목록을 불러왔어요.",
    );
  }

  /** 확인한 건만 요청한다. 네트워크 오류로 접수 결과가 불분명한 경우에도 자동 반복하지 않는다. */
  function schedule(item: Failure) {
    if (action.busy || refreshRequired) return;
    setSelected(null);
    setRefreshRequired(true);
    const message =
      "재발송 예약을 접수했어요. 실제 발송 결과는 별도로 확인해 주세요.";
    action.run(
      (signal) => scheduleRetry(user, item, signal),
      () => {
        if (onReturn) return onReturn(message);
        setPage((prev) => ({
          ...prev,
          items: prev.items.filter((x) => x.id !== item.id),
        }));
        setRefreshRequired(false);
      },
      message,
    );
  }

  return (
    <>
      <div className="member-stack" ref={feedback}>
        <div className="member-row">
          <h2>실패 목록</h2>
          <button
            className="svc-btn outline"
            disabled={action.busy}
            onClick={refresh}
          >
            목록 새로고침
          </button>
        </div>
        {refreshRequired && action.error ? (
          <div role="alert" className="cf-error">
            {action.error.status === 409 || action.error.status === 404
              ? "현재 상태에서는 이 건을 예약할 수 없어요."
              : "처리 상태를 확인할 수 없어요."}{" "}
            목록을 새로고침해 주세요.
          </div>
        ) : (
          <ActionMessage action={action} />
        )}
      </div>
      {!page.items.length && !page.nextCursor && (
        <p className="cf-card">최종 실패한 알림 이메일이 없어요.</p>
      )}
      {page.items.map((item) => (
        <article
          key={item.id}
          className="cf-card member-stack"
          aria-label={item.title}
        >
          <Details item={item} />
          <div className="member-row">
            <p>{item.description}</p>
            {item.retryable && (
              <button
                className="svc-btn primary"
                disabled={action.busy || refreshRequired}
                onClick={() => setSelected(item)}
              >
                재발송 예약
              </button>
            )}
          </div>
        </article>
      ))}
      {page.nextCursor && (
        <button
          className="svc-btn outline"
          disabled={action.busy || refreshRequired}
          onClick={() =>
            action.run((signal) => listFailures(user, signal, page), setPage)
          }
        >
          실패 내역 더 보기
        </button>
      )}
      {selected && (
        <ConfirmationDialog
          title="재발송을 예약할까요?"
          confirmLabel="예약 요청"
          onClose={() => setSelected(null)}
          onConfirm={() => schedule(selected)}
          disabled={action.busy}
        >
          <Details item={selected} />
          <p>
            실패 원인을 확인한 뒤 요청하세요. 서버에서 수신 설정과 발송 기한을
            다시 확인해요.
          </p>
        </ConfirmationDialog>
      )}
    </>
  );
}
