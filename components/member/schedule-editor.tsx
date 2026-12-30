import { useState } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import {
  schedule,
  rangeErrors,
  when,
  type Interview,
  type ScheduleCommand,
} from "@/app/_lib/api/interviews";
import { ActionMessage, useMemberAction } from "./workspace";
import { Entry } from "./work-controls";
import { ConfirmationDialog } from "./confirmation-dialog";
const names = {
  slots: "후보 제안",
  "select-slot": "후보 선택",
  "request-slots": "다른 일정 요청",
  confirm: "일정 확정",
  reschedule: "일정 재조율",
  cancel: "면접 취소",
};
/** 서버가 알려 준 후보 선택 가능 여부와 내 역할에 맞는 동작만 연다. */
export function ScheduleEditor({
  user,
  item,
  venue,
  onCancelled,
  refresh,
}: {
  user: WebMember;
  item: Interview;
  venue: string | null;
  onCancelled: () => void;
  refresh: () => void;
}) {
  const owner = user.role === "OWNER",
    canArrange = !item.academyUnderReview,
    propose = canArrange && owner && item.needsProposal,
    choosing =
      canArrange &&
      !owner &&
      !item.waiting &&
      item.state === "SCHEDULING" &&
      item.slots.some((x) => x.available);
  const [draft, setDraft] = useState(() =>
    Array.from({ length: 3 }, () => ({ start: "", end: "" })),
  );
  const [place, setPlace] = useState(""),
    [errors, setErrors] = useState<string[]>([]),
    [cmd, setCmd] = useState<ScheduleCommand>();
  const action = useMemberAction();
  /** 실제 제출 직전에 화면에서 확인한 값만 전송한다. */
  function send() {
    if (!cmd) return;
    setCmd(undefined);
    action.run(
      (s) => schedule(user, item, cmd, s),
      cmd.kind === "cancel" ? onCancelled : refresh,
    );
  }
  const current =
    cmd && "slotId" in cmd
      ? item.slots.find((x) => x.id === cmd.slotId)
      : item.selected;
  return (
    <fieldset className="cf-card member-stack" disabled={action.busy}>
      <h2>{propose ? "면접 후보 3개 제안" : "면접 일정"}</h2>
      {owner && venue && <p>장소 · {venue}</p>}
      {propose ? (
        <>
          <p>
            정각 또는 30분에 시작하고 끝나는 시간을 입력하세요. 한 후보는 최소
            30분이에요.
          </p>
          {draft.map((slot, i) => (
            <section className="member-stack" key={i}>
              <h3>후보 {i + 1}</h3>
              <div className="cf-grid">
                {(["start", "end"] as const).map((k) => (
                  <Entry
                    key={k}
                    name={
                      "후보 " + (i + 1) + (k === "start" ? " 시작" : " 종료")
                    }
                    required
                    type="datetime-local"
                    value={slot[k]}
                    error={action.field("slots[" + i + "]." + k + "At")}
                    change={(v) => {
                      setErrors([]);
                      setDraft(
                        draft.map((x, j) => (i === j ? { ...x, [k]: v } : x)),
                      );
                    }}
                  />
                ))}
              </div>
              {errors[i] && (
                <p className="cf-error" role="alert">
                  {errors[i]}
                </p>
              )}
            </section>
          ))}
          <Entry
            name="별도 면접 장소"
            value={place}
            change={setPlace}
            hint="비워 두면 학원 주소를 사용해요. 양쪽 동의 후 공개돼요."
            error={action.field("venue")}
          />
          <button
            className="svc-btn primary"
            onClick={() => {
              const issues = rangeErrors(draft);
              setErrors(issues);
              if (!issues.some(Boolean))
                setCmd({ kind: "slots", slots: draft, venue: place });
            }}
          >
            후보 제안
          </button>
        </>
      ) : (
        <>
          {canArrange && !item.slots.length && (
            <p>원장이 일정을 제안하면 후보를 선택할 수 있어요.</p>
          )}
          {item.slots
            .filter(
              (x) => item.state !== "CONFIRMED" || item.selectedSlotId === x.id,
            )
            .map((x, i) => (
              <div className="member-row" key={x.id}>
                <span>{when(x)}</span>
                {item.selectedSlotId === x.id ? (
                  <strong>
                    {item.state === "CONFIRMED" ? "확정" : "선택"}
                  </strong>
                ) : choosing && x.available ? (
                  <button
                    className="svc-btn outline"
                    onClick={() =>
                      setCmd({ kind: "select-slot", slotId: x.id })
                    }
                  >
                    후보 {i + 1} 선택
                  </button>
                ) : (
                  canArrange &&
                  !x.available &&
                  !item.waiting && <span>선택 불가</span>
                )}
              </div>
            ))}
          {choosing && (
            <button
              className="svc-btn outline"
              onClick={() => setCmd({ kind: "request-slots" })}
            >
              다른 일정 요청
            </button>
          )}
          {canArrange && owner && item.waiting && item.selected && (
            <button
              className="svc-btn primary"
              onClick={() =>
                setCmd({ kind: "confirm", slotId: item.selected!.id })
              }
            >
              일정 확정
            </button>
          )}
        </>
      )}
      {item.canCancel && (
        <div className="member-actions">
          {canArrange && item.selected && (
            <button
              className="svc-btn outline"
              onClick={() => setCmd({ kind: "reschedule" })}
            >
              일정 재조율
            </button>
          )}
          <button
            className="svc-btn danger"
            onClick={() => setCmd({ kind: "cancel" })}
          >
            면접 취소
          </button>
        </div>
      )}
      <ActionMessage action={action} />
      {(action.error?.status === 409 || action.error?.status === 404) && (
        <p>현재 일정과 회차를 다시 확인해 주세요.</p>
      )}
      {cmd && (
        <ConfirmationDialog
          title={names[cmd.kind] + " · 계속할까요?"}
          confirmLabel={names[cmd.kind]}
          onClose={() => setCmd(undefined)}
          onConfirm={send}
        >
          {current && <p>{when(current)}</p>}
          {cmd.kind === "slots" &&
            cmd.slots.map((x) => (
              <p key={x.start}>
                {x.start.replace("T", " ")} – {x.end.replace("T", " ")}
              </p>
            ))}
          {cmd.kind === "cancel" ? (
            <p>
              매칭이 종료되고 정보 공개 동의가 해제돼요. 취소를 되돌릴 수
              없어요.
            </p>
          ) : cmd.kind === "reschedule" || cmd.kind === "request-slots" ? (
            <p>현재 일정과 동의를 해제하고 새 후보를 요청해요.</p>
          ) : (
            <p>선택한 내용으로 상대에게 알려요.</p>
          )}
        </ConfirmationDialog>
      )}
    </fieldset>
  );
}
