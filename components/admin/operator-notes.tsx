"use client";
import { useState, useRef } from "react";
import {
  noteError,
  prepareNote,
  writeNote,
  type Subject,
} from "@/app/_lib/api/operator-notes";
import type { operatorHistory } from "@/app/_lib/api/operator-jobs";
import type { WebMember } from "@/app/_lib/api/session";
import { Entry } from "../member/work-controls";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import { useMemberAction, ActionMessage } from "../member/workspace";
import { History } from "./operator-search";

/** 외부 발송과 내부 저장은 각각 입력과 재시도 번호를 따로 보관한다. */
function NoteForm({
  subject,
  user,
  internal,
  add,
}: {
  user: WebMember;
  subject: Subject;
  internal: boolean;
  add: (item: Awaited<ReturnType<typeof writeNote>>) => void;
}) {
  const action = useMemberAction(),
    draft = useRef<ReturnType<typeof prepareNote> | undefined>(undefined);
  const [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState(false);
  const scope = internal
    ? "운영자 전용"
    : subject.kind === "caseId"
      ? "원장과 강사 양쪽"
      : "공고를 등록한 원장";
  const error = noteError(message);
  /** 응답을 잃으면 같은 내용과 같은 번호로만 재시도한다. */
  function save() {
    setConfirm(false);
    if (error || action.busy) return;
    const attempt = prepareNote(message, draft.current);
    draft.current = attempt;
    action.run(
      (s) => writeNote(user, subject, internal, attempt, s),
      (receipt) => {
        add(receipt);
        setMessage("");
        draft.current = undefined;
      },
      internal ? "내부 메모를 저장했어요." : "운영 안내를 보냈어요.",
    );
  }
  return (
    <fieldset className="member-stack" disabled={action.busy}>
      <Entry
        name={internal ? "내부 메모 · 운영자 전용" : "사용자에게 전달할 안내"}
        type="textarea"
        value={message}
        max={1000}
        change={(v) => {
          setMessage(v);
          action.clear();
        }}
        error={(message && error) || action.field("message")}
      />
      <div className="member-row">
        <span>
          {internal ? "회원에게 전달되지 않아요." : scope + "에게 전달해요."} ·{" "}
          {message.length}/1,000자
        </span>
        <button
          className={"svc-btn " + (internal ? "outline" : "primary")}
          disabled={!!error}
          onClick={() => setConfirm(true)}
        >
          {internal ? "내부 메모 저장" : "운영 안내 전송"}
        </button>
      </div>
      <ActionMessage action={action} />
      {confirm && (
        <ConfirmationDialog
          title={
            internal
              ? "내부 메모를 저장할까요?"
              : scope + "에게 안내를 보낼까요?"
          }
          onClose={() => setConfirm(false)}
          onConfirm={save}
          confirmLabel={internal ? "메모 저장" : "안내 보내기"}
        >
          <p
            className="op-event"
            style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
          >
            {message}
          </p>
          <p>
            {internal
              ? "운영자만 볼 수 있고 알림은 발송되지 않아요."
              : "학원명, 실명, 연락처를 포함하지 않았는지 확인해 주세요."}
          </p>
        </ConfirmationDialog>
      )}
    </fieldset>
  );
}

/** 회원 안내를 보낼 수 없는 종료 매칭도 내부 메모는 기록할 수 있다. */
export function OperatorNotes({
  subject,
  user,
  history,
  closed = false,
}: {
  subject: Subject;
  user: WebMember;
  history: ReturnType<typeof operatorHistory>;
  closed?: boolean;
}) {
  const [items, set] = useState(history);
  /** 재시도 결과도 한 번만 현재 화면에 반영한다. */
  function add(entry: Awaited<ReturnType<typeof writeNote>>) {
    set((previous) => [entry, ...previous].slice(0, 50));
  }
  return (
    <section className="member-stack">
      <h3>운영 안내와 내부 메모</h3>
      <p>이름, 연락처 등 개인정보는 입력하지 마세요.</p>
      {!closed && (
        <NoteForm subject={subject} user={user} internal={false} add={add} />
      )}
      <NoteForm subject={subject} user={user} internal add={add} />
      <History items={items} />
    </section>
  );
}
