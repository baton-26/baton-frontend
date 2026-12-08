import { notFound, redirect } from "next/navigation";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import { Disclosure } from "@/components/member/disclosure";
import { InterviewConditionScreen } from "@/components/member/interview-condition";
import { InterviewSync } from "@/components/member/interview-sync";
import { Schedule } from "@/components/member/schedule";
import { InterviewFrame } from "./interview-frame";
import {
  disclosureView,
  interviewAccess,
  publicSchedule,
} from "./interview-access";
import { interviewChangeView, interviewOnHold } from "./interview-change";
import {
  confirmedSlot,
  interviewEndsAt,
  resultStatus,
} from "./interview-result";
import { isFinalResult } from "@/components/member/interview-result-types";

/** 두 면접 경로 모두 같은 참여자·기한·공개 권한을 검사한 뒤 허용된 화면만 구성한다. */
export async function InterviewScreen({
  number,
  page,
}: {
  number: string;
  page: "schedule" | "disclosure";
}) {
  const access = await interviewAccess(number);
  if (!access) notFound();
  const { role, state, match, now } = access;
  const result = resultStatus(state, now);
  if (isFinalResult(result)) redirect(match.path + "/result");
  const slot = confirmedSlot(state);
  const ends = slot && interviewEndsAt(slot);
  const change = interviewChangeView(state, role);
  const hold = interviewOnHold(state);
  const disclosure = page === "disclosure";
  const title = hold
    ? change?.status === "ended"
      ? "면접 진행 종료"
      : "면접 진행 확인"
    : disclosure
      ? "정보 공개 동의"
      : "면접 일정 조율";
  return (
    <div className="rec-private">
      <BoardSessionRefresh
        area="matches"
        validUntil={access.validUntil}
        refreshAt={
          change?.deadline ??
          (ends && ends > now ? new Date(ends).toISOString() : undefined)
        }
      />
      <InterviewFrame
        role={role}
        path={match.path + "/" + page}
        title={title}
        now={now}
      >
        <InterviewSync number={number} role={role} revision={state.revision}>
          {hold && change ? (
            <>
              <InterviewConditionScreen
                change={change}
                match={match}
                role={role}
                revision={state.revision}
              />
              {disclosure && state.consents[role] && (
                <Disclosure
                  match={match}
                  role={role}
                  view={disclosureView(state, role)}
                  withdrawOnly
                />
              )}
            </>
          ) : disclosure ? (
            <Disclosure
              match={match}
              role={role}
              view={disclosureView(state, role)}
              change={change}
              showResult={!!result}
            />
          ) : (
            <Schedule
              match={match}
              role={role}
              progress={publicSchedule(state, role)}
              rescheduling={(state.scheduleVersion ?? 1) > 1}
              change={change}
            />
          )}
        </InterviewSync>
      </InterviewFrame>
    </div>
  );
}
