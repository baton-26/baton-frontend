"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { saveSchedule } from "@/app/matches/_lib/interview-actions";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { ConfirmationDialog } from "./confirmation-dialog";
import { CancelInterview, VenueInput } from "./interview-controls";
import { InterviewNotice, interviewLabel } from "./interview-condition";
import { InterviewStep, InterviewTime } from "./interview-step";
import { useInterviewStatus } from "./interview-sync";
import { offerError, slotError, slotStart } from "./interview-slots";
import { slotLabels } from "./match-preview";
import type { ScheduleProps, ScheduleChange, Slot } from "./interview-types";
import { roleUrl, Action, Heading, Pill } from "./ui";
import "./interview-result.css";

/** 실패한 작업을 그대로 기억해 재시도할 때 다른 단계의 변경이 일어나지 않게 한다. */
const failureTitles = {
  offered: "시간을 전달하지 못했어요",
  selected: "시간을 전달하지 못했어요",
  confirmed: "일정을 확정하지 못했어요",
  requested: "다른 일정을 요청하지 못했어요",
  reschedule: "일정을 다시 조율하지 못했어요",
};

/** 원장과 강사가 같은 형식으로 읽는 면접 시작·종료 시각이다. */
function slotText(slot: Slot) {
  const { date, time } = slotLabels(slot);
  return date + " " + time;
}

/** 원장의 복수 후보 제안과 강사의 단일 선택, 원장의 최종 확정을 구분한다. */
export function Schedule({
  role,
  match,
  progress,
  change,
  rescheduling,
  editable,
}: ScheduleProps) {
  const { stage, slots, revision } = progress;
  const owner = role === "owner";
  const { check, status: visibility } = useInterviewStatus();
  const shared = visibility === "public";
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const [venue, setVenue] = useState(progress.venue ?? "");
  const [draftSlots, setDraftSlots] = useState<Slot[] | null>(null);
  const [choice, setChoice] = useState("");
  const [editor, setEditor] = useState<Slot | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<ScheduleChange | null>(null);
  const [reschedule, setReschedule] = useState(false);
  const [validation, setValidation] = useState("");
  const options = useRef<HTMLDivElement>(null);
  const editableSlots = draftSlots ?? slots;
  const original =
    editor && editableSlots.find((slot) => slot.id === editor.id);
  const selected = slots.find((slot) => slot.id === progress.selection);
  const chosen = slots.find((slot) => slot.id === choice && slot.enabled);
  const confirmed = stage === "confirmed";
  const requested = stage === "requested";
  const ownerSent = owner && stage === "offered" && draftSlots === null;
  const label = interviewLabel(match, role);
  const cancel = editable && (
    <CancelInterview
      compact
      disabled={pending}
      match={match}
      role={role}
      revision={revision}
    />
  );

  /** 편집 중인 행은 자기 자신과 비교하지 않는다. */
  function saveSlot() {
    if (!editor?.date || !editor.time) return;
    const issue = slotError(editor, editableSlots, Date.now());
    if (issue) {
      setError(issue);
      return;
    }
    setDraftSlots(
      original
        ? editableSlots.map((slot) => (slot.id === editor.id ? editor : slot))
        : [...editableSlots, editor],
    );
    setValidation("");
    setEditor(null);
  }

  /** 선택 오류는 하단 전송 버튼 근처에 두고 첫 선택지로 바로 돌아가게 한다. */
  function validate(message: string) {
    setRetry(null);
    setValidation(message);
  }

  /** 실패 중에도 입력값을 유지한다. 저장 시각이 지나면 다시 고르도록 한다. */
  function update(action: ScheduleChange) {
    if (pending) return;
    if (action.stage === "offered") {
      const issue = offerError(action.slots, Date.now());
      if (issue) return validate(issue);
    }
    if (
      action.stage === "selected" &&
      (!chosen || slotStart(chosen) <= Date.now())
    )
      return validate(
        "지난 시간은 선택할 수 없어요. 다른 시간을 선택하거나 새 일정을 요청해 주세요.",
      );
    if (
      action.stage === "confirmed" &&
      (!selected || slotStart(selected) <= Date.now())
    ) {
      setRetry(null);
      setNotice("선택한 시간이 지났어요. 다른 시간을 제안해 주세요.");
      return;
    }
    setNotice("");
    setValidation("");
    startTransition(async () => {
      try {
        const saved = await saveSchedule(match.id, role, revision, action);
        setRetry(null);
        setReschedule(false);
        if (!saved)
          setNotice("면접 일정이 변경됐어요. 최신 상태를 확인해 주세요.");
        else if (action.stage === "reschedule")
          announceBoardSessionChange("baton:match-consent-change");
      } catch {
        setReschedule(false);
        setRetry(action);
      }
    });
  }

  /** 알림을 기다리는 상태에서 저장 요청 없이 현재 회차만 재확인한다. */
  function recheck() {
    if (pending) return;
    setNotice("");
    startTransition(async () => {
      const result = await check();
      if (result === "changed") return;
      setNotice(
        result === "error" || result === "checking"
          ? "일정 상태를 확인하지 못했어요. 다시 시도해 주세요."
          : "일정 상태를 확인했어요. 아직 변경된 내용이 없어요.",
      );
    });
  }

  /** 요청을 다시 보내기 전까지 현재 선택과 장소를 유지한다. */
  function openEditor(slot?: Slot) {
    setError("");
    setEditor(
      slot ?? { id: crypto.randomUUID(), date: "", time: "", enabled: true },
    );
  }

  const status = notice && (
    <p className="iv-tip" role="status">
      {notice}
    </p>
  );
  const validationHint = validation && (
    <div className="iv-warning" role="alert">
      {validation}
      <button
        type="button"
        onClick={() => options.current?.querySelector("input")?.focus()}
      >
        다시 선택
      </button>
    </div>
  );
  const editRequest = editable && (
    <Action
      variant="outline"
      disabled={pending}
      onClick={() => setReschedule(true)}
    >
      {confirmed
        ? "면접 일정 다시 잡기"
        : owner
          ? "다른 시간 제안"
          : "다른 일정 요청"}
    </Action>
  );
  /** 대기 단계마다 어떤 정보를 다시 읽는지 버튼에 표시한다. */
  const checkButton = (text: string) => (
    <Action disabled={pending} onClick={recheck}>
      {pending ? "확인 중…" : text}
    </Action>
  );

  // 원장이 최종 확정한 일정에만 공개 동의 링크를 제공한다.
  let content;
  if (confirmed && selected)
    content = (
      <InterviewStep
        icon="calendar"
        label={label}
        title="면접 일정이 확정됐어요"
        description={
          shared
            ? "양쪽 모두 정보 공개에 동의했어요."
            : "상대 정보를 확인하려면 양측의 공개 동의가 필요해요."
        }
        slot={selected}
      >
        {!shared && (
          <p className="iv-tip">
            {owner
              ? "강사 이름과 연락처는"
              : "학원명, 담당자 연락처와 면접 장소는"}{" "}
            양측의 동의 후 확인할 수 있어요.
          </p>
        )}
        {status}
        <div className="iv-actions">
          <Action href={roleUrl(match.path + "/disclosure", role)}>
            {shared ? "면접 정보 확인" : "공개할 정보 확인"}
          </Action>
          {cancel}
        </div>
        {editRequest}
      </InterviewStep>
    );
  else if (stage === "selected" && selected)
    content = (
      <InterviewStep
        icon="calendar"
        label={label}
        title={
          owner
            ? "강사가 선택한 시간을 확인해 주세요"
            : "선택한 시간을 전달했어요"
        }
        description={
          owner
            ? "시간을 확정하면 서로의 정보 공개 동의 단계로 넘어가요."
            : "원장님의 최종 확정을 기다리고 있어요. 확정되면 알림으로 알려드려요."
        }
        slot={selected}
        venue={owner ? progress.venue : undefined}
      >
        <p className="iv-tip">
          {owner
            ? "양측이 모두 동의하기 전에는 강사에게 장소가 보이지 않아요."
            : "일정이 확정되기 전에는 정보 공개에 동의할 수 없어요."}
        </p>
        {status}
        <div className="iv-actions">
          {owner ? (
            <Action
              disabled={pending}
              onClick={() => update({ stage: "confirmed" })}
            >
              {pending ? "확정 중…" : "이 시간으로 일정 확정"}
            </Action>
          ) : (
            checkButton("일정 상태 확인")
          )}
          {editRequest}
        </div>
        {cancel}
      </InterviewStep>
    );
  else if (!owner && (requested || stage === "accepted"))
    content = (
      <InterviewStep
        icon="calendar"
        label={label}
        title={
          requested ? "다른 일정을 요청했어요" : "후보 시간을 기다리고 있어요"
        }
        description={
          requested
            ? "새로운 후보 시간이 도착하면 알림을 보내 드려요."
            : "원장님이 시간을 제안하면 가능한 시간 한 개를 선택해 주세요."
        }
      >
        {status}
        <div className="iv-actions">
          {checkButton(requested ? "새 후보 시간 확인" : "후보 시간 확인")}
          <Action
            variant="outline"
            href={
              requested
                ? "/notifications?role=instructor"
                : "/proposals?role=instructor"
            }
          >
            {requested ? "알림함" : "추천 공고함으로"}
          </Action>
        </div>
        {cancel}
      </InterviewStep>
    );
  else if (owner && requested && !draftSlots)
    content = (
      <InterviewStep
        icon="calendar"
        label={label}
        title="다른 일정을 요청받았어요"
        description="강사가 기존 후보 시간에 참석하기 어려워요. 새 시간을 제안해 주세요."
      >
        <p className="iv-tip">
          새 일정이 확정되면 정보 공개 동의도 다시 받아요.
        </p>
        <div className="iv-actions">
          <Action onClick={() => setDraftSlots(slots)}>
            새 후보 시간 제안
          </Action>
          <Action variant="outline" href="/proposals?role=owner">
            추천 목록으로
          </Action>
        </div>
        {cancel}
      </InterviewStep>
    );
  else
    content = (
      <>
        <Heading
          eyebrow={label}
          title="면접 일정 조율"
          description={
            rescheduling
              ? "새로운 면접 시간을 골라 다시 일정을 조율해 주세요."
              : owner
                ? "강사가 시간을 선택하고 원장이 최종 확인하면 면접 일정이 확정돼요."
                : "하나를 고르면 원장님이 최종 확정해요."
          }
          action={
            <Pill tone="blue">
              {ownerSent ? "강사 선택 대기" : "매칭 성사"}
            </Pill>
          }
        />
        <div className="svc2-schedule-layout">
          <section className="svc-panel iv-choices">
            {ownerSent ? (
              <>
                <h2>면접 후보 시간을 보냈어요</h2>
                <p>
                  강사가 시간을 선택하면 원장님이 일정을 최종 확정해 주세요.
                </p>
                <ul className="iv-offered">
                  {slots
                    .filter((s) => s.enabled)
                    .map((s) => (
                      <li key={s.id}>
                        <InterviewTime slot={s} />
                      </li>
                    ))}
                </ul>
                <dl className="iv-details">
                  <div>
                    <dt>면접 장소</dt>
                    <dd>{progress.venue}</dd>
                  </div>
                </dl>
                <p>장소는 양측 공개 동의 전까지 원장님만 볼 수 있어요.</p>
                {status}
                <div className="iv-actions">
                  {checkButton("강사 선택 확인")}
                  <Action
                    variant="outline"
                    disabled={pending}
                    onClick={() => {
                      setNotice("");
                      setDraftSlots(slots);
                    }}
                  >
                    후보 시간 수정
                  </Action>
                </div>
                <Action href="/notifications?role=owner" variant="quiet">
                  알림함
                </Action>
              </>
            ) : owner ? (
              <>
                <h2>면접 후보 시간</h2>
                <p>보낼 시간을 선택해 주세요.</p>
                <div
                  ref={options}
                  className="svc2-owner-dates"
                  role="group"
                  aria-label="면접 후보 시간"
                >
                  {editableSlots.map((slot) => (
                    <div className="svc2-date-edit" key={slot.id}>
                      <label>
                        <input
                          type="checkbox"
                          checked={slot.enabled}
                          disabled={pending}
                          onChange={(event) => {
                            setValidation("");
                            setDraftSlots(
                              editableSlots.map((item) =>
                                item.id === slot.id
                                  ? { ...item, enabled: event.target.checked }
                                  : item,
                              ),
                            );
                          }}
                        />
                        <InterviewTime slot={slot} />
                      </label>
                      <button
                        type="button"
                        aria-label={slotText(slot) + " 시간 수정"}
                        disabled={pending}
                        onClick={() => openEditor(slot)}
                      >
                        수정
                      </button>
                    </div>
                  ))}
                </div>
                <Action
                  variant="outline"
                  disabled={pending}
                  onClick={() => openEditor()}
                >
                  + 후보 시간 추가
                </Action>
                <VenueInput
                  value={venue}
                  onChange={setVenue}
                  address={progress.defaultVenue ?? ""}
                  disabled={pending}
                />
                <p>강사에게는 양측이 공개에 동의한 후 알려드려요.</p>
                {validationHint}
                {status}
                <Action
                  disabled={pending}
                  onClick={() =>
                    update({ stage: "offered", slots: editableSlots, venue })
                  }
                >
                  {pending ? "전달 중…" : "후보 시간 전달"}
                </Action>
              </>
            ) : (
              <>
                <h2>가능한 시간 선택</h2>
                <p>정확한 위치는 양측이 공개에 동의한 후 알려드려요.</p>
                <div
                  ref={options}
                  className="svc2-date-options"
                  role="radiogroup"
                  aria-label="가능한 시간 선택"
                >
                  {slots
                    .filter((s) => s.enabled)
                    .map((slot) => (
                      <label
                        key={slot.id}
                        className={
                          "svc2-date-option" +
                          (choice === slot.id ? " chosen" : "")
                        }
                      >
                        <input
                          type="radio"
                          name="schedule"
                          disabled={pending}
                          value={slot.id}
                          checked={choice === slot.id}
                          onChange={() => {
                            setValidation("");
                            setChoice(slot.id);
                          }}
                        />
                        <span className="svc2-radio" />
                        <InterviewTime slot={slot} />
                      </label>
                    ))}
                </div>
                {validationHint}
                {status}
                <div className="iv-actions">
                  <Action
                    disabled={pending}
                    onClick={() =>
                      chosen
                        ? update({ stage: "selected", selection: chosen.id })
                        : validate(
                            "가능한 시간을 골라 주세요. 후보 중 한 개만 선택할 수 있어요.",
                          )
                    }
                  >
                    {pending ? "처리 중…" : "선택한 시간 전달"}
                  </Action>
                  <Action
                    variant="outline"
                    disabled={pending}
                    onClick={() => update({ stage: "requested" })}
                  >
                    다른 일정 요청
                  </Action>
                </div>
              </>
            )}
          </section>
          <aside className="svc-panel rec-stack">
            <h2>일정 진행 상황</h2>
            <dl className="iv-details">
              <div>
                <dt>매칭</dt>
                <dd>
                  {owner
                    ? "TC-" + match.id
                    : "AC-" + match.id + " · " + match.academy}
                </dd>
              </div>
              <div>
                <dt>면접 일정</dt>
                <dd>조율 중</dd>
              </div>
            </dl>
            <p className="iv-tip iv-lock">
              일정 확정과 양측 동의 후에만 상대 정보를 확인할 수 있어요.
            </p>
            {cancel}
          </aside>
        </div>
      </>
    );

  const failedSlot =
    retry?.stage === "selected"
      ? chosen
      : retry?.stage === "confirmed"
        ? selected
        : null;
  return (
    <div className="rec-page iv-page">
      <Link href={roleUrl(match.path, role)} className="svc-back">
        ← 매칭 상세로
      </Link>
      {change?.status === "notice" && <InterviewNotice change={change} />}
      {content}
      {reschedule && (
        <ConfirmationDialog
          title="면접 일정을 다시 잡을까요?"
          confirmLabel="다시 조율하기"
          closeLabel="돌아가기"
          disabled={pending}
          onClose={() => {
            if (!pending) setReschedule(false);
          }}
          onConfirm={() => update({ stage: "reschedule" })}
        >
          <p>
            기존 일정과 공개 동의가 해제돼요. 새 시간을 정하고 원장님이 일정을
            확정한 뒤 양측이 다시 동의해야 상대 정보를 볼 수 있어요.
          </p>
        </ConfirmationDialog>
      )}
      {retry && (
        <ConfirmationDialog
          title={failureTitles[retry.stage]}
          confirmLabel={pending ? "처리 중…" : "다시 시도"}
          closeLabel="돌아가기"
          disabled={pending}
          onClose={() => {
            if (!pending) setRetry(null);
          }}
          onConfirm={() => update(retry)}
        >
          <p className="iv-label iv-calendar">{label}</p>
          <p role="alert">
            선택한 내용을 유지했어요. 연결을 확인하고 다시 시도해 주세요.
          </p>
          {failedSlot && (
            <p>
              면접 시간 · <InterviewTime slot={failedSlot} />
            </p>
          )}
        </ConfirmationDialog>
      )}
      {editor && (
        <ConfirmationDialog
          title={original ? "후보 시간 수정" : "후보 시간 추가"}
          confirmLabel="시간 저장"
          onClose={() => setEditor(null)}
          onConfirm={saveSlot}
          disabled={!editor.date || !editor.time}
        >
          {original && (
            <p>
              기존 시간 · <InterviewTime slot={original} />
            </p>
          )}
          <p>이미 등록한 시간이나 지난 시간은 사용할 수 없어요.</p>
          <label className="svc-field">
            면접 날짜
            <input
              type="date"
              value={editor.date}
              onChange={(event) => {
                setEditor({ ...editor, date: event.target.value });
                setError("");
              }}
            />
          </label>
          <label className="svc-field">
            시작 시간
            <input
              type="time"
              value={editor.time}
              onChange={(event) => {
                setEditor({ ...editor, time: event.target.value });
                setError("");
              }}
            />
          </label>
          {error && (
            <p className="iv-warning" role="alert">
              {error}
            </p>
          )}
        </ConfirmationDialog>
      )}
    </div>
  );
}
