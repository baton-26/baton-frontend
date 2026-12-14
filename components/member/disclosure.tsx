"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { saveConsent } from "@/app/matches/_lib/interview-actions";
import { CancelInterview, VenueEditor } from "./interview-controls";
import { Heading, Action, Pill } from "./ui";
import { slotLabels } from "./match-preview";
import type {
  DisclosureView,
  InterviewChangeView,
  InterviewSummary,
  ReleasedContact,
} from "./interview-types";
import { InterviewNotice, interviewLabel } from "./interview-condition";
import { useContactVisibility } from "./interview-sync";
import type { MatchRole } from "./recommendations";

/** 동의할 당사자와 상대의 정보를 명확하게 구분하고 실제 공개 항목만 나열한다. */
function ContactFields({
  data,
  academy,
  place,
}: {
  data: ReleasedContact;
  academy: boolean;
  place?: string;
}) {
  return (
    <dl className="iv-details">
      <div>
        <dt>{academy ? "학원명" : "이름"}</dt>
        <dd>{data.name}</dd>
      </div>
      <div>
        <dt>{academy ? "담당자 연락처" : "연락처"}</dt>
        <dd>
          <a href={"tel:" + data.phone.replaceAll("-", "")}>{data.phone}</a>
        </dd>
      </div>
      {place && (
        <div>
          <dt>면접 장소</dt>
          <dd>{place}</dd>
        </div>
      )}
    </dl>
  );
}

/** 내 정보 확인, 공개 대기, 양방향 공개 완료를 구분한다. 권한 재확인 실패 시 이전 장소도 가린다. */
export function Disclosure({
  match,
  role,
  view,
  change,
  showResult,
  editable,
}: {
  match: InterviewSummary;
  role: MatchRole;
  view: DisclosureView;
  change?: InterviewChangeView;
  showResult: boolean;
  editable: boolean;
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const owner = role === "owner";
  const visible = useContactVisibility();
  const contact = visible ? view.contact : null;
  const place = owner ? view.mine?.place : contact?.place;
  const expected = owner
    ? "강사 이름 · 강사 연락처"
    : "학원명 · 담당자 연락처 · 면접 장소";
  const editor = owner && editable && view.mine?.place && view.defaultVenue && (
    <VenueEditor
      place={view.mine.place}
      address={view.defaultVenue}
      number={match.id}
      revision={view.revision}
      shared={!!view.contact}
    />
  );
  /** 확인한 회차에 본인의 동의만 한 번 저장한다. 상대방 동의는 서버의 다음 응답을 기다린다. */
  function consent() {
    if (pending || !checked) return;
    setMessage("");
    start(async () => {
      try {
        if (await saveConsent(match.id, role, view.revision))
          announceBoardSessionChange("baton:match-consent-change");
        else setMessage("동의 상태가 바뀌었어요. 다시 확인해 주세요.");
      } catch {
        setMessage("동의를 저장하지 못했어요. 다시 시도해 주세요.");
      }
    });
  }
  return (
    <div className="rec-page iv-page">
      <Link href={match.path + "/schedule"} className="svc-back">
        ← 면접 일정으로
      </Link>
      <Heading
        eyebrow={interviewLabel(match, role)}
        title={contact ? "양측 동의가 완료됐어요" : "면접 정보 공개 동의"}
        description={
          contact
            ? "아래 정보는 이 매칭의 상대에게만 표시돼요."
            : view.consented
              ? "상대의 동의를 기다리고 있어요."
              : "공개할 정보를 확인하고 한 번에 동의해 주세요."
        }
        action={
          <Pill tone={contact ? "green" : "blue"}>
            {contact
              ? "정보 공개 완료"
              : view.consented
                ? "공개 대기"
                : view.slot
                  ? "일정 확정"
                  : "조율 중"}
          </Pill>
        }
      />
      {change?.status === "notice" && <InterviewNotice change={change} />}
      {contact && view.previousVenue && (
        <section className="iv-stamp">
          <h2>{owner ? "면접 장소를 변경했어요" : "면접 장소가 변경됐어요"}</h2>
          <dl className="iv-details">
            <div>
              <dt>변경 전</dt>
              <dd>{view.previousVenue}</dd>
            </div>
            <div>
              <dt>변경 후</dt>
              <dd>{place}</dd>
            </div>
          </dl>
          {owner && <p>동의를 다시 받지 않아도 됩니다.</p>}
        </section>
      )}
      {!view.slot || !view.mine ? (
        <p className="svc-panel">면접 일정을 먼저 확정해 주세요.</p>
      ) : (
        <div className="svc2-disclosure-layout">
          <section className="svc-panel rec-stack">
            {contact ? (
              <>
                <h2>
                  {owner ? "강사 연락처와 면접 장소" : "학원과 면접 장소"}
                </h2>
                <ContactFields data={contact} academy={!owner} place={place} />
                {editor}
                <Action
                  variant="outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(contact.phone);
                      setMessage("연락처를 복사했어요.");
                    } catch {
                      setMessage("표시된 전화번호를 직접 선택해 주세요.");
                    }
                  }}
                >
                  연락처 복사
                </Action>
              </>
            ) : view.consented ? (
              <>
                <h2>정보 공개에 동의했어요</h2>
                <p>
                  양쪽이 모두 동의하면 상대 정보를 볼 수 있어요. 동의가 완료되면
                  면접 정보를 확인해 주세요.
                </p>
                <div className="iv-stamp">공개 예정 · {expected}</div>
                {editor}
                <Action onClick={() => router.refresh()}>면접 정보 확인</Action>
              </>
            ) : (
              <>
                <div className="svc-panel-head">
                  <h2>상대에게 공개될 내 정보</h2>
                  <Link
                    href={owner ? "/owner/academy" : "/account?role=instructor"}
                  >
                    수정
                  </Link>
                </div>
                <p>내 정보가 정확한지 먼저 확인해 주세요.</p>
                <ContactFields
                  data={view.mine}
                  academy={owner}
                  place={view.mine.place}
                />
                {editor}
                <h2>동의가 끝나면 받게 될 상대 정보</h2>
                <p>{expected}</p>
                <p>양쪽이 모두 동의하기 전에는 상대 정보가 보이지 않아요.</p>
                <label className="iv-check">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => setChecked(event.target.checked)}
                  />
                  위의 내 정보 전체를 이번 면접 상대에게 공개하는 데 동의합니다.
                </label>
                <Action disabled={!checked || pending} onClick={consent}>
                  정보 공개에 동의
                </Action>
              </>
            )}
            {message && <p role="status">{message}</p>}
          </section>
          <aside className="svc-panel rec-stack">
            <h2>확정된 면접</h2>
            <b>
              {slotLabels(view.slot).date} {slotLabels(view.slot).time}
            </b>
            <p>{interviewLabel(match, role)}</p>
            {showResult ? (
              <Action href={match.path + "/result"}>면접 결과 확인</Action>
            ) : (
              <p>확정한 시간에 면접을 진행해 주세요.</p>
            )}
            {editable && (
              <CancelInterview
                match={match}
                role={role}
                revision={view.revision}
              />
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
