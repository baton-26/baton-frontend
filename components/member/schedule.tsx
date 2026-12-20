"use client";
import { ConfirmationDialog } from "./confirmation-dialog";
import { CancelInterview, VenueInput } from "./interview-controls";
import { slotLabels } from "./match-preview";
import type { Slot } from "./interview-types";

import type { ScheduleProps, ScheduleChange } from "./interview-types";
import { saveSchedule } from "@/app/matches/_lib/interview-actions";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3 } from "lucide-react";
import { roleUrl, Action, Heading, Pill } from "./ui";
import { InterviewNotice, interviewLabel } from "./interview-condition";
import { PrivacyNote } from "./recommendation-list";
import "./interview-result.css";

/** 원장의 면접 시간 제안과 강사의 시간 선택을 처리한다. */
export function Schedule({
  role,
  match,
  progress,
  change,
  rescheduling,
  editable,
}: ScheduleProps) {
  const owner = role === "owner";
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const slots = progress.slots;
  const [venue, setVenue] = useState(progress.venue ?? "");
  const [draftSlots, setDraftSlots] = useState<Slot[] | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [editor, setEditor] = useState<Slot | null>(null);
  const [error, setError] = useState("");
  const editableSlots = draftSlots ?? slots;
  const available = slots.filter((slot) => slot.enabled);
  const requested = progress.stage === "requested";
  const selectionSent = progress.stage === "selected";
  const selected = selectionSent
    ? progress.selection
    : (choice ??
      progress.selection ??
      available[Math.min(1, available.length - 1)]?.id);
  const ownerSent = progress.stage === "offered" && draftSlots === null;
  const confirmed = progress.stage === "confirmed";
  const selectedSlot = slots.find((slot) => slot.id === progress.selection);
  const disclosureHref = roleUrl(match.path + "/disclosure", role);
  /** 강사가 시간을 전달한 뒤에는 원장만 최종 확정할 수 있다. */
  function stageLabel() {
    if (confirmed) return "일정 확정";
    if (selectionSent) return owner ? "일정 확정 필요" : "학원 확인 대기";
    if (owner && !ownerSent) return "후보 시간 편집";
    if (requested || progress.stage === "accepted") return "후보 시간 대기";
    return owner ? "강사 선택 대기" : "시간 선택 필요";
  }
  /** 새 후보를 추가하거나 편집한 날짜·시간을 현재 초안에 반영한다. */
  function saveSlot() {
    if (!editor?.date || !editor.time) return;
    if (
      editableSlots.some(
        (slot) =>
          slot.id !== editor.id &&
          slot.date === editor.date &&
          slot.time === editor.time,
      )
    ) {
      setError("같은 날짜와 시간이 이미 있어요.");
      return;
    }
    if (
      Date.parse(editor.date + "T" + editor.time + ":00+09:00") <= Date.now()
    ) {
      setError("앞으로 다가올 날짜와 시간을 선택해 주세요.");
      return;
    }
    const exists = editableSlots.some((slot) => slot.id === editor.id);
    setDraftSlots(
      exists
        ? editableSlots.map((slot) => (slot.id === editor.id ? editor : slot))
        : [...editableSlots, editor],
    );
    setEditor(null);
  }
  /** 기존 일정 버튼의 동작을 서버에서 검증한 뒤 최신 공유 단계로 교체한다. */
  function update(change: ScheduleChange) {
    if (pending) return;
    setNotice("");
    startTransition(async () => {
      try {
        if (await saveSchedule(match.id, role, progress.revision, change))
          setDraftSlots(null);
        else setNotice("면접 일정이 변경됐어요. 최신 상태를 확인해 주세요.");
      } catch {
        setNotice("일정을 저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  }
  return (
    <div className="rec-page iv-page">
      <Link href={roleUrl(match.path, role)} className="svc-back">
        ← 매칭 상세로
      </Link>
      <Heading
        eyebrow={interviewLabel(match, role)}
        title="면접 일정 조율"
        description={
          confirmed
            ? "양쪽이 정보 공개에 동의하면 연락처와 면접 장소를 확인할 수 있어요."
            : rescheduling
              ? "새로운 면접 시간을 골라 다시 일정을 조율해 주세요."
              : "강사가 시간을 선택하고 원장이 최종 확인하면 면접 일정이 확정돼요."
        }
        action={<Pill tone="amber">{stageLabel()}</Pill>}
      />
      {change?.status === "notice" && <InterviewNotice change={change} />}
      {notice && <p role="alert">{notice}</p>}
      <div className="svc2-schedule-layout">
        <section className="svc-panel svc2-schedule-main">
          <div className="svc-panel-head">
            <div>
              <h2>
                {confirmed
                  ? "확정된 면접 시간"
                  : selectionSent
                    ? "선택한 면접 시간"
                    : owner || requested || progress.stage === "accepted"
                      ? "면접 후보 시간"
                      : "가능한 시간 선택"}
              </h2>
              {owner && !ownerSent && !selectionSent && !confirmed && (
                <p>강사에게 보낼 날짜와 시간을 골라 주세요.</p>
              )}
              {!owner && !confirmed && (
                <p>정확한 위치는 양측이 공개에 동의한 후 알려드려요.</p>
              )}
            </div>
            <CalendarDays size={20} />
          </div>
          {confirmed && selectedSlot ? (
            <div className="svc2-schedule-state" role="status">
              <CalendarDays size={18} />
              <span>
                면접 일정이 확정됐어요. {slotLabels(selectedSlot).date} ·{" "}
                {slotLabels(selectedSlot).time}
              </span>
            </div>
          ) : null}
          {confirmed ? (
            <Action href={disclosureHref}>
              면접 정보 공개 동의 <ArrowRight size={15} />
            </Action>
          ) : owner && ownerSent ? (
            <div className="rec-stack">
              <h2>면접 후보 시간을 보냈어요</h2>
              <p>
                강사가 시간을 선택하면 알림을 보내 드려요. 선택한 시간을
                확인하고 일정을 확정해 주세요.
              </p>
              <dl className="iv-details">
                <div>
                  <dt>면접 장소</dt>
                  <dd>{progress.venue}</dd>
                </div>
              </dl>
              <p>장소는 양측 공개 동의 전까지 원장님만 볼 수 있어요.</p>
              <Action href="/notifications?role=owner">알림함</Action>
              <Action variant="outline" onClick={() => setDraftSlots(slots)}>
                후보 시간 다시 선택
              </Action>
            </div>
          ) : owner ? (
            <>
              {progress.stage === "selected" && selectedSlot && (
                <div className="member-schedule-reply">
                  <p>
                    강사가 선택한 시간은 {slotLabels(selectedSlot).date}{" "}
                    {slotLabels(selectedSlot).time}입니다.
                  </p>
                  <Action
                    disabled={pending}
                    onClick={() => update({ stage: "confirmed" })}
                  >
                    이 시간으로 일정 확정
                  </Action>
                </div>
              )}
              {requested && (
                <p className="svc2-schedule-state" role="status">
                  강사가 다른 후보 시간을 요청했어요.
                </p>
              )}
              <div className="svc2-owner-dates">
                {editableSlots.map((slot) => (
                  <div className="svc2-date-edit" key={slot.id}>
                    <label>
                      <input
                        type="checkbox"
                        aria-label={
                          slotLabels(slot).date + " " + slot.time + " 발송"
                        }
                        checked={slot.enabled}
                        onChange={(event) =>
                          setDraftSlots(
                            editableSlots.map((item) =>
                              item.id === slot.id
                                ? { ...item, enabled: event.target.checked }
                                : item,
                            ),
                          )
                        }
                      />
                      <span>
                        <b>{slotLabels(slot).date}</b>
                        <small>{slotLabels(slot).time}</small>
                      </span>
                    </label>
                    <button
                      type="button"
                      aria-label={slotLabels(slot).date + " 시간 변경"}
                      onClick={() => {
                        setError("");
                        setEditor(slot);
                      }}
                    >
                      편집
                    </button>
                  </div>
                ))}
              </div>
              <VenueInput
                value={venue}
                onChange={setVenue}
                address={progress.defaultVenue ?? ""}
              />
              <p>강사에게는 양측이 공개에 동의한 후 알려드려요.</p>
              <div className="svc2-owner-date-actions">
                <Action
                  variant="outline"
                  onClick={() => {
                    setError("");
                    setEditor({
                      id: crypto.randomUUID(),
                      date: "",
                      time: "",
                      enabled: true,
                    });
                  }}
                >
                  + 후보 시간 추가
                </Action>
                <Action
                  onClick={() =>
                    update({ stage: "offered", slots: editableSlots, venue })
                  }
                  disabled={
                    pending || !editableSlots.some((slot) => slot.enabled)
                  }
                >
                  후보 시간 전달
                </Action>
              </div>
            </>
          ) : (
            <>
              {progress.stage === "accepted" && (
                <p>원장이 면접 후보 시간을 보내면 선택할 수 있어요.</p>
              )}
              {requested && (
                <div className="rec-stack">
                  <h2>다른 일정을 요청했어요</h2>
                  <p>새로운 후보 시간이 도착하면 알림을 보내 드려요.</p>
                  <Action href="/notifications?role=instructor">알림함</Action>
                </div>
              )}
              {progress.stage !== "accepted" && !requested && (
                <>
                  <div className="svc2-date-options">
                    {available.map((slot) => (
                      <label
                        key={slot.id}
                        className={`svc2-date-option ${selected === slot.id ? "chosen" : ""}`}
                      >
                        <input
                          type="radio"
                          name="schedule"
                          disabled={pending || selectionSent}
                          value={slot.id}
                          checked={selected === slot.id}
                          onChange={() => setChoice(slot.id)}
                        />
                        <span className="svc2-radio" />
                        <span className="svc2-date-copy">
                          <b>{slotLabels(slot).date}</b>
                          <small>{slotLabels(slot).time} · 45분</small>
                        </span>
                        <span className="svc2-date-state">
                          {selected === slot.id ? "선택됨" : "선택"}
                        </span>
                      </label>
                    ))}
                  </div>
                  <div className="svc2-schedule-state" role="status">
                    <Clock3 size={16} />
                    <span>
                      {selectionSent
                        ? "선택한 시간을 보냈어요. 학원의 최종 확인 전까지 일정은 확정되지 않습니다."
                        : "선택한 시간을 보내면 학원의 최종 확인을 기다립니다."}
                    </span>
                  </div>
                  <div className="svc2-schedule-actions">
                    <Action
                      disabled={
                        pending || !selected || progress.stage !== "offered"
                      }
                      onClick={() =>
                        update({
                          stage: "selected",
                          selection: selected!,
                        })
                      }
                    >
                      {selectionSent ? "선택 전달 완료" : "선택한 시간 전달"}{" "}
                      <ArrowRight size={15} />
                    </Action>
                    <Action
                      variant="outline"
                      disabled={pending || progress.stage !== "offered"}
                      onClick={() =>
                        update({
                          stage: "requested",
                        })
                      }
                    >
                      다른 일정 요청
                    </Action>
                  </div>
                </>
              )}
            </>
          )}
        </section>
        <aside className="svc-stack">
          <section className="svc-panel rec-stack">
            <h2>일정 진행 상황</h2>
            <dl className="iv-details">
              <div>
                <dt>매칭</dt>
                <dd>
                  {owner ? "TC-" : "AC-"}
                  {match.id}
                </dd>
              </div>
              <div>
                <dt>면접 일정</dt>
                <dd>{confirmed ? "일정 확정" : "조율 중"}</dd>
              </div>
            </dl>
            <PrivacyNote />
            {editable && (
              <CancelInterview
                match={match}
                role={role}
                revision={progress.revision}
              />
            )}
          </section>
        </aside>
      </div>
      {editor && (
        <ConfirmationDialog
          title={
            editableSlots.some((slot) => slot.id === editor.id)
              ? "후보 시간 편집"
              : "후보 시간 추가"
          }
          confirmLabel="시간 저장"
          onClose={() => setEditor(null)}
          onConfirm={saveSlot}
          disabled={!editor.date || !editor.time}
        >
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
          {error && <p role="alert">{error}</p>}
        </ConfirmationDialog>
      )}
    </div>
  );
}
