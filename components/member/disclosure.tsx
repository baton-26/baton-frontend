"use client";
import { useRouter } from "next/navigation";
import { ConfirmationDialog } from "./confirmation-dialog";
import {
  defaultSlots,
  slotLabels,
  useDisclosurePreview,
  saveDisclosureConsent,
} from "./match-preview";

import type { MatchScreenProps } from "./sample-matches";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { roleUrl, Action, Heading, Pill } from "./ui";

/** 매칭별 동의 상태에 맞게 면접 장소와 예시 연락처를 표시한다. */
export function Disclosure({ role, state, match }: MatchScreenProps) {
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState(false);
  const router = useRouter();
  const [copyFeedback, setCopyFeedback] = useState("");
  const [failedAction, setFailedAction] = useState<
    "consented" | "withdrawn" | null
  >(null);
  const progress = useDisclosurePreview(match.id);
  const owner = role === "owner";
  const otherName = owner ? "강사" : "학원";
  const mine = progress?.disclosure[role];
  const theirs = progress?.disclosure[owner ? "instructor" : "owner"];
  const withdrawn = mine === "withdrawn" || theirs === "withdrawn";
  // 최초 S06 시안은 양측 동의 예시다. 실제로 저장된 철회는 어떤 예시 주소보다 우선한다.
  const unlocked =
    !withdrawn &&
    state !== "locked" &&
    (mine === "consented" || state === "unlocked");
  const waiting = mine === "consented" && theirs === "withdrawn";

  /** 현재 당사자의 의사만 기록하고 대표 URL에서 저장 결과를 다시 표시한다. */
  function changeConsent(approved: boolean) {
    const value = approved ? "consented" : "withdrawn";
    try {
      saveDisclosureConsent(match.id, role, value);
    } catch {
      setFailedAction(value);
      setNotice(false);
      return;
    }
    setFailedAction(null);
    setNotice(false);
    setConsent(false);
    setCopyFeedback("");
    router.replace(roleUrl(match.path + "/disclosure", role));
  }
  /** 복사 가능 여부에 따라 접근 가능한 상태 메시지를 표시한다. */
  async function copyPhone(phone: string) {
    try {
      await navigator.clipboard.writeText(phone);
      setCopyFeedback("연락처를 복사했어요.");
    } catch {
      setCopyFeedback("복사할 수 없어요. 표시된 번호를 직접 선택해 주세요.");
    }
  }
  if (!progress || failedAction)
    return (
      <>
        <Heading
          eyebrow={match.subject + " · 정보 공개 동의"}
          title="면접 정보 공개"
          description="이 브라우저에서 동의 상태를 확인한 후 면접 정보를 표시합니다."
        />
        <section className="svc-panel" role="status">
          <LockKeyhole size={18} />{" "}
          {failedAction
            ? "변경을 저장하지 못했어요. 브라우저 저장 공간을 확인한 뒤 다시 시도해 주세요."
            : "동의 상태를 확인할 때까지 연락처와 면접 장소를 숨깁니다."}
          {failedAction && (
            <Action
              variant="outline"
              onClick={() => changeConsent(failedAction === "consented")}
            >
              저장 다시 시도
            </Action>
          )}
        </section>
      </>
    );
  const slot =
    (progress.slots ?? defaultSlots).find(
      (slot) => slot.id === progress.selection,
    ) ?? defaultSlots[1];
  const labels = slotLabels(slot);
  const withdrawalDialog = notice && (
    <ConfirmationDialog
      title="동의 철회를 요청할까요?"
      onConfirm={() => changeConsent(false)}
      onClose={() => setNotice(false)}
    >
      <p>철회를 확인하면 이 매칭의 연락처와 장소를 다시 숨깁니다.</p>
    </ConfirmationDialog>
  );
  if (unlocked)
    return (
      <>
        <Heading
          eyebrow={match.subject + " · 면접 정보"}
          title="양측 동의가 완료됐어요"
          description="아래 정보는 이 매칭의 상대에게만 표시됩니다."
          action={<Pill tone="green">정보 공개 완료</Pill>}
        />
        <div className="svc2-disclosure-layout">
          <div className="svc-stack">
            <section className="svc-panel">
              <div className="svc-panel-head">
                <div>
                  <h2>확정된 면접 일정</h2>
                  <p>
                    {slot.date.slice(0, 4)}년 {labels.date} · {labels.time}
                  </p>
                </div>
                <CalendarDays size={20} />
              </div>
              <div className="svc2-unlocked-place">
                <ShieldCheck size={21} />
                <div>
                  <b>{match.disclosedSchool} · 학원 내 면접실</b>
                  <span>{match.address}</span>
                </div>
              </div>
            </section>
            <section className="svc-panel">
              <div className="svc-panel-head">
                <div>
                  <h2>{owner ? "강사 연락처" : "학원 담당자 연락처"}</h2>
                  <p>상대방이 공개에 동의한 정보입니다.</p>
                </div>
                <Pill tone="green">동의 완료</Pill>
              </div>
              <div className="svc2-contact-card">
                <span className="svc-avatar">
                  {owner ? match.teacherName[0] : match.disclosedSchool[0]}
                </span>
                <div>
                  <b>
                    {owner
                      ? match.teacherName
                      : match.disclosedSchool + " 담당자"}
                  </b>
                  <small>
                    {owner
                      ? "강사 · 이 매칭에 한해 공개"
                      : "학원 담당자 · 이 매칭에 한해 공개"}
                  </small>
                </div>
                <a
                  href={`tel:${(owner ? match.teacherPhone : match.phone).replaceAll("-", "")}`}
                >
                  {owner ? match.teacherPhone : match.phone}
                </a>
                <Action
                  variant="outline"
                  onClick={() =>
                    copyPhone(owner ? match.teacherPhone : match.phone)
                  }
                >
                  연락처 복사
                </Action>
              </div>
              {!owner && (
                <div className="svc2-contact-card">
                  <span className="svc-avatar">{match.teacherName[0]}</span>
                  <div>
                    <b>{match.teacherName}</b>
                    <small>강사 · 내 연락처 · 이 매칭에 한해 공개</small>
                  </div>
                  <a href={"tel:" + match.teacherPhone.replaceAll("-", "")}>
                    {match.teacherPhone}
                  </a>
                  <Action
                    variant="outline"
                    onClick={() => copyPhone(match.teacherPhone)}
                  >
                    연락처 복사
                  </Action>
                </div>
              )}
            </section>
          </div>
          <aside className="svc-stack">
            <section className="svc-panel">
              <h2>정보 공개 동의</h2>
              <div className="svc2-consent-status">
                <span>
                  <Check size={15} />{" "}
                  {owner ? "강사 동의 완료" : "학원 동의 완료"}
                </span>
                <span>
                  <Check size={15} /> 내 동의 완료
                </span>
              </div>
              <p className="svc-muted">
                동의 철회 또는 정보 관련 문의가 필요하면 운영팀에 요청할 수
                있습니다.
              </p>
              <Action variant="outline" onClick={() => setNotice(true)}>
                동의 철회 요청
              </Action>
            </section>
            <section className="svc2-privacy-note">
              <LockKeyhole size={18} />
              <p>
                <b>이 매칭에서만 공개</b>
                <br />
                다른 학원이나 강사에게 이 정보를 전달하지 않습니다.
              </p>
            </section>
          </aside>
        </div>
        <p className="svc-save-feedback" role="status">
          {copyFeedback}
        </p>
        {withdrawalDialog}
      </>
    );
  return (
    <>
      <Link href={roleUrl(match.path + "/schedule", role)} className="svc-back">
        ← 일정 조율로
      </Link>
      <Heading
        eyebrow={match.subject + " · 정보 공개 동의"}
        title="면접 정보 공개를 확인해 주세요"
        description="가입 약관 동의와 별개의 동의입니다. 이 매칭 상대에게만 정보를 제공합니다."
        action={
          <Pill tone={theirs === "withdrawn" ? "amber" : "green"}>
            일정 확정 · {otherName}{" "}
            {theirs === "withdrawn" ? "동의 대기" : "동의 완료"}
          </Pill>
        }
      />
      <div className="svc2-disclosure-layout">
        <div className="svc-stack">
          <section className="svc-panel">
            <div className="svc-panel-head">
              <div>
                <h2>확정된 면접 일정</h2>
                <p>
                  {slot.date.slice(0, 4)}년 {labels.date} · {labels.time}
                </p>
              </div>
              <CalendarDays size={20} />
            </div>
            <div className="svc2-safe-place">
              <LockKeyhole size={18} />
              <span>학원 내 면접실 · 정확한 장소는 양측 동의 후 확인</span>
            </div>
            <div className="svc2-consent-status">
              <span className={theirs === "withdrawn" ? "pending" : undefined}>
                {theirs === "withdrawn" ? "◷" : <Check size={15} />} {otherName}{" "}
                {theirs === "withdrawn" ? "동의 대기" : "동의 완료"}
              </span>
              <span className={waiting ? undefined : "pending"}>
                {waiting ? "✓ 내 동의 완료" : "◷ 내 동의 필요"}
              </span>
            </div>
          </section>
          <section className="svc-panel">
            <h2>동의하면 공개되는 정보</h2>
            <div className="svc2-disclosure-columns">
              <div>
                <small>내가 제공하는 정보</small>
                <b>
                  {withdrawn
                    ? owner
                      ? "학원 · 담당자"
                      : "강사"
                    : owner
                      ? match.disclosedSchool + " · 담당자"
                      : match.teacherName + " · 강사"}
                </b>
                <span>
                  {withdrawn
                    ? "연락처 비공개"
                    : "연락처 " + (owner ? match.phone : match.teacherPhone)}
                </span>
                {owner && !withdrawn && <span>{match.address}</span>}
                <small>면접 상대에게만 공개</small>
              </div>
              <div>
                <small>상대가 제공하는 정보</small>
                <b>{owner ? "강사 이름 · 연락처" : "학원명 · 담당자 연락처"}</b>
                <span>
                  {owner ? "이 매칭 상대의 연락 정보" : "정확한 면접 장소"}
                </span>
                <small>동의 전에는 실제 값이 표시되지 않습니다.</small>
              </div>
            </div>
          </section>
          <section className="svc-panel svc2-consent-box">
            {waiting ? (
              <>
                <p role="status">
                  내 동의가 기록되었습니다. {otherName}에서 다시 동의하면 면접
                  정보를 확인할 수 있어요.
                </p>
                <Action variant="outline" onClick={() => setNotice(true)}>
                  내 동의 철회 요청
                </Action>
              </>
            ) : (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  <span>
                    <b>
                      이 매칭 상대에게만 위 정보가 공개되는 것에 동의합니다.
                    </b>
                    <small>
                      정보 공개 동의는 회원가입 약관과 별도이며, 다른 사용자에게
                      공개되지 않습니다.
                    </small>
                  </span>
                </label>
                <p
                  id="disclosure-consent-hint"
                  className="svc2-consent-guidance"
                  role="status"
                >
                  {consent
                    ? "동의가 선택되었습니다. 확인 후에만 정보 공개 화면으로 이동합니다."
                    : "위 내용을 확인하고 동의 항목을 체크하면 다음 단계로 진행할 수 있습니다."}
                </p>
                <Action
                  disabled={!consent}
                  aria-describedby="disclosure-consent-hint"
                  onClick={() => {
                    if (consent) changeConsent(true);
                  }}
                >
                  {theirs === "withdrawn"
                    ? "내 동의 기록"
                    : "동의하고 면접 정보 확인"}{" "}
                  <ArrowRight size={15} />
                </Action>
              </>
            )}
          </section>
        </div>
        <aside className="svc-stack">
          <section className="svc-panel">
            <div className="svc-label">매칭 정보</div>
            <h2>{match.subject}</h2>
            <dl className="svc2-definition">
              <div>
                <dt>지역</dt>
                <dd>{match.area}</dd>
              </div>
              <div>
                <dt>시간</dt>
                <dd>
                  {labels.date} · {slot.time}
                </dd>
              </div>
              <div>
                <dt>급여</dt>
                <dd>{match.pay}</dd>
              </div>
            </dl>
            <Pill tone="amber">{match.flag || "조건 확인"}</Pill>
          </section>
          <section className="svc2-privacy-note">
            <ShieldCheck size={18} />
            <p>
              <b>동의 전 정보는 잠겨 있어요</b>
              <br />
              아직 상대의 이름, 실제 학원명, 상세 주소, 전화번호는 표시하지
              않습니다.
            </p>
          </section>
        </aside>
      </div>
      {withdrawalDialog}
    </>
  );
}
