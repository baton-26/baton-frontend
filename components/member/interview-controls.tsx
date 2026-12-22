"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  cancelSchedule,
  saveVenue,
} from "@/app/matches/_lib/interview-actions";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { ConfirmationDialog } from "./confirmation-dialog";
import { interviewLabel } from "./interview-condition";
import type { InterviewSummary } from "./interview-types";
import type { MatchRole } from "./recommendations";
import { Action } from "./ui";
import "./interview-controls.css";

/** 후보 발송과 확정 후 편집에서 같은 장소 입력과 복원 동작을 사용한다. */
export function VenueInput({
  value,
  address,
  disabled = false,
  onChange,
}: {
  value: string;
  disabled?: boolean;
  address: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="iv-venue">
      <label>
        면접 장소
        <input
          type="text"
          value={value}
          placeholder={address}
          disabled={disabled}
          maxLength={200}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      {value !== address && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(address)}
        >
          학원 주소로 되돌리기
        </button>
      )}
      <small>
        공고를 등록한 학원 주소가 기본값이에요. 다른 장소나 화상 면접으로 변경할
        수 있어요.
      </small>
    </div>
  );
}

/** 변경 전후를 원장이 검토한 다음 장소만 저장한다. */
export function VenueEditor({
  number,
  revision,
  place,
  address,
  shared,
}: {
  number: string;
  revision: number;
  place: string;
  address: string;
  shared: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const value = draft?.trim() || address;
  /** 다른 탭에서 먼저 일정을 바꾼 경우에는 이전 변경을 덮어쓰지 않는다. */
  function save() {
    start(async () => {
      try {
        const ok = await saveVenue(number, revision, value);
        if (!ok) {
          setError("면접 상태가 달라졌어요. 다시 확인해 주세요.");
          return;
        }
        setDraft(null);
        setReview(false);
        announceBoardSessionChange("baton:match-consent-change");
      } catch {
        setError("장소를 저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  }
  return (
    <>
      <Action
        variant="outline"
        onClick={() => {
          setDraft(place);
          setReview(false);
          setError("");
        }}
      >
        면접 장소 {shared ? "변경" : "수정"}
      </Action>
      {draft !== null && (
        <ConfirmationDialog
          title={review ? "면접 장소를 변경할까요?" : "면접 장소 수정"}
          closeLabel={review ? "돌아가기" : "취소"}
          confirmLabel={
            review ? "장소 변경" : shared ? "변경 내용 확인" : "장소 저장"
          }
          disabled={busy || value === place}
          onClose={() => {
            if (!busy) {
              if (review) setReview(false);
              else setDraft(null);
            }
          }}
          onConfirm={() => {
            if (shared && !review) setReview(true);
            else save();
          }}
        >
          {review ? (
            <>
              <dl className="iv-details">
                <div>
                  <dt>변경 전</dt>
                  <dd>{place}</dd>
                </div>
                <div>
                  <dt>변경 후</dt>
                  <dd>{value}</dd>
                </div>
              </dl>
              <p>강사에게 변경 알림을 보내요. 공개 동의는 유지됩니다.</p>
            </>
          ) : (
            <VenueInput value={draft} address={address} onChange={setDraft} />
          )}
          {error && <p role="alert">{error}</p>}
        </ConfirmationDialog>
      )}
    </>
  );
}

/** 당사자의 명시적인 재확인을 받은 뒤에만 해당 회차를 종료한다. */
export function CancelInterview({
  match,
  role,
  revision,
  compact = false,
  disabled = false,
}: {
  compact?: boolean;
  disabled?: boolean;
  match: InterviewSummary;
  role: MatchRole;
  revision: number;
}) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  /** 취소가 반영되면 다른 탭에도 다시 조회하도록 알린다. */
  function cancel() {
    if (busy) return;
    start(async () => {
      try {
        const ok = await cancelSchedule(match.id, role, revision);
        if (ok) {
          setConfirm(false);
          announceBoardSessionChange("baton:match-consent-change");
          router.refresh();
        } else
          setError(
            "이미 변경되었거나 면접이 시작됐어요. 최신 상태를 확인해 주세요.",
          );
      } catch {
        setError("면접 취소를 저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  }
  return (
    <div className={compact ? "iv-compact-cancel" : "iv-cancel"}>
      {!compact && (
        <p>
          면접 전까지 취소할 수 있어요. 취소하면 상대 정보를 다시 볼 수 없어요.
        </p>
      )}
      <button
        type="button"
        className={compact ? "svc-btn outline" : undefined}
        disabled={disabled || busy}
        onClick={() => {
          setConfirm(true);
          setError("");
        }}
      >
        면접 취소
      </button>
      {confirm && (
        <ConfirmationDialog
          title="면접을 취소할까요?"
          confirmLabel="면접 취소"
          closeLabel="돌아가기"
          disabled={busy}
          onClose={() => {
            if (!busy) setConfirm(false);
          }}
          onConfirm={cancel}
        >
          <p>취소하면 되돌릴 수 없고 상대에게 알림이 가요.</p>
          <b>{interviewLabel(match, role)}</b>
          <p>
            취소 즉시{" "}
            {role === "owner"
              ? "강사 이름과 연락처를"
              : "학원명, 담당자 연락처와 면접 장소를"}{" "}
            더 볼 수 없어요.
          </p>
          {error && <p role="alert">{error}</p>}
        </ConfirmationDialog>
      )}
    </div>
  );
}
