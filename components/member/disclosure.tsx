"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { saveConsent } from "@/app/matches/_lib/interview-actions";
import { ConfirmationDialog } from "./confirmation-dialog";
import { Heading, Action } from "./ui";
import { slotLabels } from "./match-preview";
import type {
  DisclosureView,
  InterviewChangeView,
  InterviewSummary,
} from "./interview-types";
import { InterviewNotice, interviewLabel } from "./interview-condition";
import { useContactVisibility } from "./interview-sync";
import type { MatchRole } from "./recommendations";

/** 성사된 매칭에서 서버가 허용한 상대 정보만 표시하고 철회하면 즉시 가린다. */
export function Disclosure({
  match,
  role,
  view,
  change: conditionChange,
  showResult = false,
  withdrawOnly = false,
}: {
  match: InterviewSummary;
  role: MatchRole;
  view: DisclosureView;
  change?: InterviewChangeView;
  showResult?: boolean;
  withdrawOnly?: boolean;
}) {
  const number = match.id;
  const [checked, setChecked] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [hide, setHide] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const authorized = useContactVisibility();
  const contact = hide || !authorized ? null : view.contact;
  /** 저장 오류가 나면 연락처를 계속 가린 채로 재시도할 수 있게 한다. */
  function change(consent: boolean) {
    if (!consent) setHide(true);
    setMessage("");
    setConfirm(false);
    startTransition(async () => {
      try {
        const ok = await saveConsent(number, role, view.revision, consent);
        if (ok) {
          announceBoardSessionChange("baton:match-consent-change");
          setChecked(false);
          setHide(!consent);
        } else setMessage("동의 상태가 바뀌었어요. 다시 확인해 주세요.");
      } catch {
        setMessage("변경을 저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  }
  return (
    <div className="rec-page">
      {withdrawOnly ? (
        <Action
          variant="outline"
          disabled={pending}
          onClick={() => setConfirm(true)}
        >
          내 동의 철회 요청
        </Action>
      ) : (
        <>
          <Link href={"/matches/" + number + "/schedule"} className="svc-back">
            ← 면접 일정으로
          </Link>
          <Heading
            eyebrow={interviewLabel(match, role)}
            title={contact ? "양측 동의가 완료됐어요" : "면접 정보 공개"}
            description="면접 일정이 확정되고 양측이 동의하면 이 매칭의 상대에게만 연락처가 공개돼요."
          />
          {conditionChange?.status === "notice" && (
            <InterviewNotice change={conditionChange} />
          )}
          <section className="svc-panel rec-stack">
            {!view.slot ? (
              <p>
                <LockKeyhole size={16} /> 면접 일정을 먼저 확정해 주세요.
              </p>
            ) : (
              <>
                <h2>확정된 면접 일정</h2>
                <p>
                  {slotLabels(view.slot).date} · {slotLabels(view.slot).time}
                </p>
                {contact ? (
                  <div className="svc2-contact-card">
                    <div>
                      <b>{contact.name}</b>
                      {contact.place && <p>{contact.place}</p>}
                    </div>
                    <a href={"tel:" + contact.phone.replaceAll("-", "")}>
                      {contact.phone}
                    </a>
                    <Action
                      variant="outline"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(contact.phone);
                          setMessage("연락처를 복사했어요.");
                        } catch {
                          setMessage("표시된 번호를 직접 선택해 주세요.");
                        }
                      }}
                    >
                      연락처 복사
                    </Action>
                  </div>
                ) : (
                  <p>연락처와 면접 장소는 비공개예요.</p>
                )}
                {view.consented ? (
                  <>
                    <p>
                      {contact
                        ? "이 매칭에 한해 공개했어요."
                        : "내 동의를 기록했어요."}
                    </p>
                    <Action
                      variant="outline"
                      disabled={pending}
                      onClick={() => setConfirm(true)}
                    >
                      내 동의 철회 요청
                    </Action>
                  </>
                ) : (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => setChecked(event.target.checked)}
                      />{" "}
                      이 매칭 상대에게만 정보를 공개하는 데 동의합니다.
                    </label>
                    <Action
                      disabled={!checked || pending}
                      onClick={() => change(true)}
                    >
                      동의하고 면접 정보 확인
                    </Action>
                  </>
                )}
              </>
            )}
          </section>
          {showResult && (
            <section className="svc-panel rec-stack">
              <h2>면접과 결과</h2>
              <p>면접 일시가 지났어요.</p>
              <div>
                <Action href={match.path + "/result"}>
                  {role === "owner" ? "면접 결과 기록" : "면접 결과 확인"}
                </Action>
              </div>
            </section>
          )}
        </>
      )}
      {message && <p role="status">{message}</p>}
      {confirm && (
        <ConfirmationDialog
          title="동의 철회를 요청할까요?"
          onClose={() => setConfirm(false)}
          onConfirm={() => change(false)}
        >
          <p>철회하면 연락처와 면접 장소가 다시 비공개로 돌아갑니다.</p>
        </ConfirmationDialog>
      )}
    </div>
  );
}
