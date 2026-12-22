import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import { Disclosure } from "@/components/member/disclosure";
import { InterviewConditionScreen } from "@/components/member/interview-condition";
import { InterviewSync } from "@/components/member/interview-sync";
import { Schedule } from "@/components/member/schedule";
import { InterviewFrame } from "./interview-frame";
import {
  canEditInterview,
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
  if (state.hiringReview?.disputedAt && !interviewOnHold(state))
    redirect(match.path + "/result");
  const editable = canEditInterview(state, now);
  const closed =
    isFinalResult(result) && result !== "hired" && !state.cancelledBy;
  if (isFinalResult(result) && !state.cancelledBy && page === "schedule")
    redirect(match.path + "/result");
  const slot = confirmedSlot(state);
  const ends = slot && interviewEndsAt(slot);
  const change = interviewChangeView(state, role);
  const hold = interviewOnHold(state);
  const disclosure = page === "disclosure";
  const title = hold
    ? "면접 진행 종료"
    : disclosure
      ? "정보 공개 동의"
      : "면접 일정 조율";
  return (
    <div className="rec-private">
      <BoardSessionRefresh
        area="matches"
        validUntil={access.validUntil}
        refreshAt={
          ends && ends > now ? new Date(ends).toISOString() : undefined
        }
      />
      <InterviewFrame
        role={role}
        path={match.path + "/" + page}
        title={title}
        now={now}
      >
        <InterviewSync
          key={[number, role, state.revision].join(":")}
          number={number}
          role={role}
          revision={state.revision}
        >
          {state.cancelledBy || closed ? (
            <section className="svc-panel rec-stack">
              <p>
                {role === "owner" ? "TC-" : "AC-"}
                {number} · {match.posting}
              </p>
              <h1>
                {closed
                  ? "매칭 종료"
                  : state.cancelledBy === role
                    ? "면접을 취소했어요"
                    : "상대가 면접을 취소했어요"}
              </h1>
              <p>면접이 종료되어 상대 정보를 더 볼 수 없어요.</p>
              {closed && (
                <p>
                  {role === "owner"
                    ? "강사 이름과 연락처는"
                    : "학원명, 담당자 연락처와 면접 장소는"}{" "}
                  더 이상 표시되지 않아요.
                </p>
              )}
              <Link
                className="svc-btn outline"
                href={"/notifications?role=" + role}
              >
                알림함
              </Link>
              <Link className="svc-back" href={"/proposals?role=" + role}>
                추천 목록으로
              </Link>
            </section>
          ) : hold && change ? (
            <InterviewConditionScreen
              change={change}
              match={match}
              role={role}
            />
          ) : disclosure ? (
            <Disclosure
              editable={editable}
              match={match}
              role={role}
              view={disclosureView(state, role, access.fixture.instructor)}
              change={change}
              showResult={!!result}
            />
          ) : (
            <Schedule
              editable={editable}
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
