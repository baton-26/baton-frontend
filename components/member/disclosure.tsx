"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { saveConsent } from "@/app/matches/_lib/interview-actions";
import { CancelInterview, VenueEditor } from "./interview-controls";
import { Heading, Action, Pill } from "./ui";
import type {
  DisclosureView,
  InterviewChangeView,
  InterviewSummary,
  ReleasedContact,
} from "./interview-types";
import { InterviewNotice, interviewLabel } from "./interview-condition";
import { useInterviewStatus } from "./interview-sync";
import { InterviewStep, InterviewTime } from "./interview-step";
import type { MatchRole } from "./recommendations";

/** 동의할 당사자와 상대의 정보를 명확하게 구분하고 실제 공개 항목만 나열한다. */
function ContactFields({
  data,
  academy,
  place,
  peer = false,
}: {
  data: ReleasedContact;
  academy: boolean;
  place?: string;
  peer?: boolean;
}) {
  return (
    <dl className="iv-details">
      <div>
        <dt>{academy ? "학원명" : peer ? "강사 이름" : "이름"}</dt>
        <dd>{data.name}</dd>
      </div>
      <div>
        <dt>{academy ? "담당자 연락처" : peer ? "강사 연락처" : "연락처"}</dt>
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
  const { status, check } = useInterviewStatus();
  const [rechecked, setRechecked] = useState(false);
  const [copyResult, setCopyResult] = useState<"done" | "failed" | null>(null);
  const [copying, setCopying] = useState(false);
  const label = interviewLabel(match, role);
  const contact = status === "public" ? view.contact : null;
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
  /** 이미 동의한 뒤에는 상태만 조회한다. 상대 동의를 추정하거나 다시 제출하지 않는다. */
  function recheck() {
    if (pending) return;
    setMessage("");
    start(async () => {
      const result = await check();
      if (result === "private" && !view.contact) setRechecked(true);
      else if (result === "error" || result === "checking")
        setMessage(
          "동의 상태를 확인하지 못했어요. 연결을 확인하고 다시 시도해 주세요.",
        );
      else if (result === "public" && view.contact) {
        router.refresh();
        setMessage("면접 진행 상태를 다시 확인했어요.");
      } else if (result !== "changed" || status === "changed") router.refresh();
    });
  }

  /** 복사 직전에도 권한이 유효한지 확인하고 결과에는 전화번호를 남기지 않는다. */
  async function copyPhone() {
    if (!contact || copying) return;
    setCopying(true);
    try {
      if ((await check()) !== "public") return;
      await navigator.clipboard.writeText(contact.phone);
      setCopyResult("done");
    } catch {
      setCopyResult("failed");
    } finally {
      setCopying(false);
    }
  }

  const back = (
    <Link href={match.path + "/schedule"} className="svc-back">
      ← 면접 일정으로
    </Link>
  );
  const changes = change?.status === "notice" && (
    <InterviewNotice change={change} />
  );
  const checkButton = (
    <Action disabled={pending} onClick={recheck}>
      {pending ? "확인 중…" : "동의 상태 다시 확인"}
    </Action>
  );
  // 기존 공개 응답이 있어도 현재 권한이 확인되지 않은 탭에서는 이전 연락처와 장소를 사용하지 않는다.
  if ((view.contact && !contact) || status === "changed") {
    return (
      <div className="rec-page iv-page">
        {back}
        <section className="svc-panel rec-stack" role="status">
          <h1>
            {status === "error"
              ? "공개 상태를 확인하지 못했어요"
              : "공개 상태를 확인하고 있어요"}
          </h1>
          <p>현재 열람 권한을 확인할 때까지 상대 정보는 표시하지 않아요.</p>
          {checkButton}
        </section>
      </div>
    );
  }
  if (copyResult && contact) {
    const done = copyResult === "done";
    return (
      <div className="rec-page iv-page">
        <InterviewStep
          icon="contact"
          label={label}
          title={done ? "연락처를 복사했어요" : "연락처를 복사하지 못했어요"}
          description={
            done
              ? "이 면접을 위한 연락에만 사용해 주세요."
              : "브라우저 권한을 확인하거나 면접 정보에서 번호를 직접 선택해 주세요."
          }
        >
          <p className="iv-tip">
            면접이 취소되거나 매칭이 종료되면 상대 정보는 다시 보이지 않아요.
          </p>
          <div className="iv-actions">
            {!done && (
              <Action disabled={copying} onClick={copyPhone}>
                {copying ? "복사 중…" : "다시 복사"}
              </Action>
            )}
            <Action
              disabled={copying}
              variant={done ? "primary" : "outline"}
              onClick={() => setCopyResult(null)}
            >
              면접 정보로 돌아가기
            </Action>
          </div>
        </InterviewStep>
      </div>
    );
  }
  if (rechecked && view.consented && view.slot && !view.contact) {
    return (
      <div className="rec-page iv-page">
        {back}
        {changes}
        <InterviewStep
          icon="shield"
          label={label}
          title="아직 공개 대기 중이에요"
          description="내 동의가 저장됐어요. 양측의 동의가 확인되면 상대 정보를 볼 수 있어요."
          slot={view.slot}
        >
          <p className="iv-tip" role="status">
            {pending
              ? "동의 상태를 확인하고 있어요."
              : message ||
                "동의 상태를 다시 확인했어요. 상대 정보는 계속 비공개예요."}
          </p>
          <div className="iv-actions">
            {checkButton}
            {editable && (
              <CancelInterview
                compact
                disabled={pending}
                match={match}
                role={role}
                revision={view.revision}
              />
            )}
          </div>
          {editor}
        </InterviewStep>
      </div>
    );
  }
  return (
    <div className="rec-page iv-page">
      {back}
      <Heading
        eyebrow={interviewLabel(match, role)}
        title={contact ? "양측 동의가 완료됐어요" : "면접 정보 공개 동의"}
        description={
          contact
            ? "아래 정보는 이 매칭의 상대에게만 표시돼요."
            : view.consented
              ? "상대의 동의를 기다리고 있어요."
              : view.slot && view.mine
                ? "공개할 정보를 확인하고 한 번에 동의해 주세요."
                : "일정을 확정한 뒤에 공개할 정보를 확인할 수 있어요."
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
      {changes}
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
                <ContactFields
                  data={contact}
                  academy={!owner}
                  place={place}
                  peer
                />
                {editor}
                <div className="iv-actions">
                  <Action
                    variant="outline"
                    disabled={copying}
                    onClick={copyPhone}
                  >
                    {copying ? "복사 중…" : "연락처 복사"}
                  </Action>
                  <Action href={"tel:" + contact.phone.replaceAll("-", "")}>
                    전화
                  </Action>
                </div>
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
                <Action disabled={pending} onClick={recheck}>
                  {pending ? "확인 중…" : "면접 정보 확인"}
                </Action>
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
                    disabled={pending}
                    checked={checked}
                    onChange={(event) => setChecked(event.target.checked)}
                  />
                  위의 내 정보 전체를 이번 면접 상대에게 공개하는 데 동의합니다.
                </label>
                <Action disabled={!checked || pending} onClick={consent}>
                  {pending ? "동의 저장 중…" : "정보 공개에 동의"}
                </Action>
              </>
            )}
            {message && <p role="status">{message}</p>}
          </section>
          <aside className="svc-panel rec-stack">
            <h2>확정된 면접</h2>
            <b>
              <InterviewTime slot={view.slot} />
            </b>
            <p>{interviewLabel(match, role)}</p>
            {showResult ? (
              <Action href={match.path + "/result"}>면접 결과 확인</Action>
            ) : (
              <>
                <p>확정한 시간에 면접을 진행해 주세요.</p>
                {contact && (
                  <Action
                    variant="outline"
                    disabled={pending}
                    onClick={recheck}
                  >
                    {pending ? "확인 중…" : "면접 진행 상태 확인"}
                  </Action>
                )}
              </>
            )}
            {editable && (
              <CancelInterview
                match={match}
                role={role}
                revision={view.revision}
                disabled={pending}
              />
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
