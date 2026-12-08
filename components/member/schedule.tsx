"use client";
import { ConfirmationDialog } from "./confirmation-dialog";
import { defaultSlots, slotLabels, type Slot } from "./match-preview";

import type { ScheduleProps, ScheduleChange } from "./interview-types";
import { saveSchedule } from "@/app/matches/_lib/interview-actions";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3, LockKeyhole } from "lucide-react";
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
}: ScheduleProps) {
  const owner = role === "owner";
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const slots =
    owner && progress.stage === "accepted" ? defaultSlots : progress.slots;
  const [draftSlots, setDraftSlots] = useState<Slot[] | null>(null);
  const [customTimes, setCustomTimes] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [editor, setEditor] = useState<Slot | null>(null);
  const [error, setError] = useState("");
  const editableSlots = draftSlots ?? slots;
  const available = slots.filter((slot) => slot.enabled);
  const selected =
    choice ??
    progress.selection ??
    available[Math.min(1, available.length - 1)]?.id;
  const requested = progress.stage === "requested";
  const selectionSent =
    progress.stage === "selected" && selected === progress.selection;
  const ownerSent = progress.stage === "offered" && draftSlots === null;
  const confirmed = progress.stage === "confirmed";
  const selectedSlot = slots.find((slot) => slot.id === progress.selection);
  const disclosureHref = roleUrl(match.path + "/disclosure", role);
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
  if (owner && rescheduling && progress.stage === "accepted" && !customTimes) {
    return (
      <div className="rec-page ir-reschedule">
        <Heading
          eyebrow={interviewLabel(match, role)}
          title="면접 일정 조율"
          description="새로운 면접 시간을 골라 다시 일정을 조율해 주세요."
          action={<Pill tone="green">매칭 성사</Pill>}
        />
        <div className="svc2-schedule-layout">
          <section className="svc-panel rec-stack">
            <div>
              <h2>면접 후보 시간</h2>
              <p>
                학원 내 면접실 · 정확한 위치는 양측이 공개에 동의한 후
                알려드려요.
              </p>
            </div>
            <div className="ir-slots">
              {editableSlots.map((slot) => {
                const when = slotLabels(slot);
                return (
                  <label key={slot.id}>
                    <input
                      type="checkbox"
                      checked={slot.enabled}
                      onChange={(e) =>
                        setDraftSlots(
                          editableSlots.map((item) =>
                            item.id === slot.id
                              ? { ...item, enabled: e.target.checked }
                              : item,
                          ),
                        )
                      }
                    />
                    <CalendarDays size={16} aria-hidden="true" />
                    <span>
                      {when.date} {when.time}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="ir-actions">
              <Action
                disabled={
                  pending || !editableSlots.some((slot) => slot.enabled)
                }
                onClick={() =>
                  update({ stage: "offered", slots: editableSlots })
                }
              >
                후보 시간 전달
              </Action>
              <Action
                variant="quiet"
                disabled={pending}
                onClick={() => setCustomTimes(true)}
              >
                다른 시간 입력
              </Action>
            </div>
            {notice && <p role="alert">{notice}</p>}
          </section>
          <aside className="svc-panel rec-stack">
            <h2>일정 진행 상황</h2>
            <dl className="ir-facts">
              <div>
                <dt>매칭</dt>
                <dd>TC-{match.id}</dd>
              </div>
              <div>
                <dt>면접 일정</dt>
                <dd>조율 중</dd>
              </div>
            </dl>
            <PrivacyNote />
          </aside>
        </div>
      </div>
    );
  }
  return (
    <>
      <Link href={roleUrl(match.path, role)} className="svc-back">
        ← 매칭 상세로
      </Link>
      <Heading
        eyebrow={interviewLabel(match, role)}
        title="면접 일정 조율"
        description={
          rescheduling && !confirmed
            ? "새로운 면접 시간을 골라 다시 일정을 조율해 주세요."
            : "양측이 같은 시간을 확인하면 면접 일정이 확정돼요."
        }
        action={
          <Pill tone="amber">
            {confirmed
              ? "일정 확정"
              : owner
                ? ownerSent
                  ? "강사 선택 대기"
                  : "후보 시간 편집"
                : selectionSent
                  ? "학원 확인 대기"
                  : "강사 선택 대기"}
          </Pill>
        }
      />
      {change?.status === "notice" && <InterviewNotice change={change} />}
      {notice && <p role="alert">{notice}</p>}
      <div className="svc2-schedule-layout">
        <section className="svc-panel svc2-schedule-main">
          <div className="svc-panel-head">
            <div>
              <h2>{owner ? "제안할 후보 시간" : "학원이 제안한 후보 시간"}</h2>
              <p>
                {owner
                  ? "후보 시간을 편집하고 선택한 시간만 발송할 수 있어요."
                  : "가능한 시간 하나를 선택해 주세요."}
              </p>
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
          ) : owner ? (
            <>
              {progress.stage === "selected" && selectedSlot && (
                <div className="member-schedule-reply">
                  <p>
                    강사가 {slotLabels(selectedSlot).date}{" "}
                    {slotLabels(selectedSlot).time}을 선택했어요.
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
                    update({ stage: "offered", slots: editableSlots })
                  }
                  disabled={
                    pending ||
                    ownerSent ||
                    !editableSlots.some((slot) => slot.enabled)
                  }
                >
                  {ownerSent ? "후보 시간 발송 완료" : "후보 시간 발송"}
                </Action>
              </div>
            </>
          ) : (
            <>
              {progress.stage === "accepted" && (
                <p>원장이 면접 후보 시간을 보내면 선택할 수 있어요.</p>
              )}
              <div className="svc2-date-options">
                {available.map((slot) => (
                  <label
                    key={slot.id}
                    className={`svc2-date-option ${selected === slot.id ? "chosen" : ""}`}
                  >
                    <input
                      type="radio"
                      name="schedule"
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
                  {requested
                    ? "다른 일정 요청을 보냈어요. 학원의 새 후보를 기다려 주세요."
                    : selectionSent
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
                  {selectionSent ? "선택 전달 완료" : "이 시간으로 응답하기"}{" "}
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
                  가능한 시간이 없어요
                </Action>
              </div>
            </>
          )}
        </section>
        <aside className="svc-stack">
          <section className="svc-panel">
            <div className="svc-label">추천 조건</div>
            <h2>{match.subject}</h2>
            <dl className="svc2-definition">
              <div>
                <dt>근무지</dt>
                <dd>{match.academy}</dd>
              </div>
              <div>
                <dt>가능 시간</dt>
                <dd>{match.hours}</dd>
              </div>
              <div>
                <dt>급여</dt>
                <dd>{match.pay}</dd>
              </div>
            </dl>
            <Pill tone="amber">{match.flag || "조건 확인"}</Pill>
          </section>
          <section className="svc2-privacy-note">
            <LockKeyhole size={18} />
            <p>
              <b>면접 장소는 아직 비공개</b>
              <br />
              학원 내 면접실 · 정확한 주소는 일정 확정 및 양측 동의 후
              안내됩니다.
            </p>
          </section>
          <section className="svc-panel">
            <h2>진행 상태</h2>
            <div className="svc2-status-steps">
              <span className="complete">추천 확인</span>
              <span className="complete">면접 의사 확인</span>
              <span className="active">일정 조율</span>
              <span>양측 확정</span>
            </div>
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
    </>
  );
}
