import { notFound } from "next/navigation";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import { Disclosure } from "@/components/member/disclosure";
import { InterviewConditionScreen } from "@/components/member/interview-condition";
import { InterviewSync } from "@/components/member/interview-sync";
import { Schedule } from "@/components/member/schedule";
import { InstructorFrame } from "@/components/member/ui";
import {
  disclosureView,
  interviewAccess,
  publicSchedule,
} from "./interview-access";
import { interviewChangeView, interviewOnHold } from "./interview-change";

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
  const { role, state, match } = access;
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
        refreshAt={change?.deadline}
      />
      <InstructorFrame
        current={role === "owner" ? "추천함" : "추천 공고함"}
        role={role}
        screenTitle={title}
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
            />
          ) : (
            <Schedule
              match={match}
              role={role}
              progress={publicSchedule(state, role)}
              change={change}
            />
          )}
        </InterviewSync>
      </InstructorFrame>
    </div>
  );
}
