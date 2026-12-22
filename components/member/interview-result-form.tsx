"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveInterviewResult } from "@/app/matches/_lib/interview-actions";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { slotLabels } from "./match-preview";
import { Pill } from "./ui";
import {
  absenceLabels,
  hiringLabels,
  type AbsenceReason,
  type HiringOutcome,
  type ResultDecision,
} from "./interview-result-types";
import type { Slot } from "./interview-types";

/** 전체 레이블을 누르거나 방향키로 선택할 수 있는 단일 선택 항목이다. */
function Choice({
  name,
  label,
  hint,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  hint?: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="ir-choice">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

/** 확정된 면접의 진행 여부를 선택하고, 그 선택에 필요한 값만 기록자의 명시적인 제출로 저장한다. */
export function InterviewResultForm({
  number,
  posting,
  slot,
  revision,
  undecided,
  requested,
  onOperatorSave,
}: {
  number: string;
  posting: string;
  slot: Slot;
  revision: number;
  undecided: boolean;
  requested: boolean;
  onOperatorSave?: (decision: ResultDecision) => boolean;
}) {
  const [held, setHeld] = useState<boolean | null>(undecided ? true : null);
  const [hiring, setHiring] = useState<HiringOutcome | null>(
    undecided ? "undecided" : null,
  );
  const [reason, setReason] = useState<AbsenceReason | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [retry, setRetry] = useState<ResultDecision | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const saving = useRef(false);
  const router = useRouter();
  const when = slotLabels(slot);
  /** 다른 진행 여부로 전환하면 화면에서 사라지는 선택값도 함께 비운다. */
  function chooseHeld(next: boolean) {
    setRetry(null);
    setHeld(next);
    setHiring(null);
    setReason(null);
    setError("");
  }
  /** 응답 전 연속 클릭을 막고 실패하면 입력을 유지해 같은 화면에서 다시 시도한다. */
  function save(decision: ResultDecision) {
    if (saving.current) return;
    saving.current = true;
    setRetry(null);
    setError("");
    startTransition(async () => {
      try {
        // 운영자용 시안에서는 원장 전용 저장 요청을 호출하지 않는다.
        if (onOperatorSave) {
          if (!onOperatorSave(decision))
            setError("대리 기록을 저장하지 못했어요.");
          return;
        }
        if (!(await saveInterviewResult(number, revision, decision))) {
          setError("면접 기록이 변경됐어요. 최신 내용을 확인해 주세요.");
          return;
        }
        announceBoardSessionChange("baton:match-response-change");
        if (!decision.held && decision.next === "reschedule")
          router.replace("/matches/" + number + "/schedule");
      } catch {
        setRetry(decision);
        setError(
          "결과를 저장하지 못했어요. 선택한 내용은 그대로예요. 다시 시도해 주세요.",
        );
      } finally {
        saving.current = false;
      }
    });
  }
  const issue = error && (
    <div className="ir-issue" role="alert">
      <p>{error}</p>
      {retry && (
        <button
          type="button"
          className="svc-btn outline"
          disabled={pending}
          onClick={() => save(retry)}
        >
          다시 시도
        </button>
      )}
    </div>
  );
  if (choosing)
    return (
      <section
        className="svc-panel ir-panel ir-review"
        aria-busy={pending}
        aria-labelledby="ir-recruit"
      >
        <strong>면접 결과 / 채용 기록</strong>
        <h2 id="ir-recruit">이 공고의 모집을 종료할까요?</h2>
        <p>
          모집을 계속해도 채용 결과는 기록돼요. 강사에게는 채용 사실 확인을
          요청해요.
        </p>
        <div className="ir-summary">
          <b>
            TC-{number} · {posting}
          </b>
          <dl className="ir-facts">
            <div>
              <dt>면접 진행 여부</dt>
              <dd>진행함</dd>
            </div>
            <div>
              <dt>채용 결과</dt>
              <dd>채용</dd>
            </div>
          </dl>
        </div>
        <p className="ir-info">
          공고를 종료하면 새 추천이 멈추고 진행 중인 추천은 유지돼요.
          <br />
          모집을 종료하면 채용 결과가 달라져도 공고를 다시 열 수 없어요.
        </p>
        {issue}
        <button
          type="button"
          className="svc-btn primary"
          disabled={pending}
          onClick={() =>
            save({ held: true, hiring: "hired", recruitment: "keep" })
          }
        >
          모집 계속하고 채용 기록
        </button>
        <button
          type="button"
          className="svc-btn outline"
          disabled={pending}
          onClick={() =>
            save({ held: true, hiring: "hired", recruitment: "close" })
          }
        >
          모집 종료하고 채용 기록
        </button>
        <button
          type="button"
          className="svc-btn outline"
          disabled={pending}
          onClick={() => {
            setChoosing(false);
            setError("");
            setRetry(null);
          }}
        >
          결과 선택으로 돌아가기
        </button>
      </section>
    );
  return (
    <section
      className="svc-panel ir-panel"
      aria-labelledby="ir-info"
      aria-busy={pending}
    >
      <div className="ir-header">
        <h2 id="ir-info">면접 정보</h2>
        <Pill tone={requested ? "amber" : "gray"}>
          {requested ? "결과 기록 필요" : "기록 가능"}
        </Pill>
      </div>
      <dl className="ir-facts">
        <div>
          <dt>매칭</dt>
          <dd>
            {onOperatorSave ? "매칭 " : "TC-"}
            {number}
          </dd>
        </div>
        <div>
          <dt>공고</dt>
          <dd>{posting}</dd>
        </div>
        <div>
          <dt>면접 일시</dt>
          <dd>
            {when.date} {when.time}
          </dd>
        </div>
      </dl>
      <fieldset disabled={pending || undecided}>
        <legend>면접 진행 여부</legend>
        <div className="ir-attendance">
          <Choice
            name="attendance"
            label="진행함"
            hint="전화·화상 면접도 포함돼요"
            checked={held === true}
            onChange={() => chooseHeld(true)}
          />
          <Choice
            name="attendance"
            label="진행하지 않음"
            checked={held === false}
            onChange={() => chooseHeld(false)}
          />
        </div>
      </fieldset>
      {held === true && (
        <>
          <fieldset disabled={pending}>
            <legend>채용 결과</legend>
            <div className="ir-segments">
              {(Object.keys(hiringLabels) as HiringOutcome[]).map((value) => (
                <Choice
                  key={value}
                  name="hiring"
                  label={hiringLabels[value]}
                  checked={hiring === value}
                  onChange={() => {
                    setHiring(value);
                    setError("");
                    setRetry(null);
                  }}
                />
              ))}
            </div>
          </fieldset>
          {undecided && (
            <p className="ir-hint" role="status">
              아직 결정 전으로 기록했어요. 결정되면 최종 결과를 저장해 주세요.
            </p>
          )}
          <button
            type="button"
            className="svc-btn primary"
            disabled={
              pending || !hiring || (undecided && hiring === "undecided")
            }
            onClick={() => {
              if (hiring === "hired" && !onOperatorSave) setChoosing(true);
              else if (hiring) save({ held: true, hiring });
            }}
          >
            결과 저장
          </button>
        </>
      )}
      {held === false && (
        <>
          <fieldset disabled={pending}>
            <legend>미진행 사유</legend>
            <div className="ir-segments">
              {(Object.keys(absenceLabels) as AbsenceReason[]).map((value) => (
                <Choice
                  key={value}
                  name="reason"
                  label={absenceLabels[value]}
                  checked={reason === value}
                  onChange={() => {
                    setReason(value);
                    setError("");
                    setRetry(null);
                  }}
                />
              ))}
            </div>
          </fieldset>
          {reason && (
            <fieldset disabled={pending} className="ir-next">
              <legend>다음 단계</legend>
              <div className="ir-actions">
                <button
                  type="button"
                  className="svc-btn primary"
                  onClick={() =>
                    save({ held: false, reason, next: "reschedule" })
                  }
                >
                  면접 일정 다시 잡기
                </button>
                <button
                  type="button"
                  className="svc-btn outline ir-close"
                  onClick={() => save({ held: false, reason, next: "close" })}
                >
                  매칭 종료
                </button>
              </div>
            </fieldset>
          )}
        </>
      )}
      {issue}
    </section>
  );
}
