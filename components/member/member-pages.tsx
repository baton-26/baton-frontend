import { safetyView, reportTargets } from "@/app/account/safety";
import { redirect } from "next/navigation";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import {
  currentMember,
  memberState,
} from "@/app/notifications/_lib/member-state";
import { noticeFeed } from "@/app/notifications/_lib/notice-feed";
import { recruitmentAccess } from "@/app/owner/_lib/academy-store";
import { ownerRecruitments } from "@/app/owner/_lib/owner-recruitments";
import { Account } from "./account";
import { Notifications } from "./notifications";
import { InstructorFrame } from "./ui";
import { AcademyProvider } from "../owner/academy-context";
import { AppFrame } from "../owner/layout";
import "../owner/academies.css";
import "./member-notices.css";

const accountTabs = {
  alerts: "알림 설정",
  security: "로그인·보안",
  safety: "차단·신고",
  consents: "약관 및 동의 관리",
  "consents-changed": "약관 및 동의 관리",
  "consents-error": "약관 및 동의 관리",
} as const;

/** 서버에서 확인한 회원에게 본인 계정·알림과 해당 역할의 메뉴를 제공한다. */
export async function MemberPages({
  path,
  role,
  state,
  tab,
}: {
  path: "/account" | "/notifications";
  role: "owner" | "instructor";
  state?: string;
  tab?: string;
}) {
  const member = await currentMember();
  const account = path === "/account";
  const accountTab =
    state && Object.hasOwn(accountTabs, state)
      ? accountTabs[state as keyof typeof accountTabs]
      : "기본 정보";
  const filter =
    tab && ["unread", "recommendation", "interview", "account"].includes(tab)
      ? tab
      : state === "result-reminder"
        ? "interview"
        : "";
  if (!member) {
    const query =
      account && accountTab !== "기본 정보"
        ? "?state=" + state
        : !account && filter
          ? "?tab=" + filter
          : "";
    redirect(
      "/auth?role=" + role + "&returnTo=" + encodeURIComponent(path + query),
    );
  }
  const title = account
    ? accountTab === "기본 정보"
      ? "내 계정"
      : accountTab
    : "알림함";
  const saved = account ? await memberState(member.accountId) : null;
  const content = saved ? (
    <Account
      key={member.profile.email}
      role={member.role}
      profile={{ ...member.profile, ...saved.details }}
      preferences={saved.preferences}
      safety={
        accountTab === "차단·신고"
          ? {
              ...safetyView(member, saved),
              targets: await reportTargets(member),
            }
          : null
      }
      tab={accountTab}
      showRevision={state === "consents-changed" || state === "consents-error"}
      retryExample={state === "consents-error"}
    />
  ) : (
    <Notifications
      key={member.profile.email}
      items={await noticeFeed(member)}
      initialFilter={filter}
    />
  );
  let frame;
  if (member.role === "owner") {
    const access = await recruitmentAccess();
    const { jobs, now } = await ownerRecruitments(access);
    frame = (
      <AcademyProvider workspace={access.workspace} jobs={jobs} now={now}>
        <AppFrame path={path} screenTitle={title}>
          {content}
        </AppFrame>
      </AcademyProvider>
    );
  } else {
    frame = (
      <InstructorFrame
        current={account ? "내 계정" : "알림"}
        screenTitle={title}
        role={member.role}
      >
        {content}
      </InstructorFrame>
    );
  }
  return (
    <div className="rec-private member-notice-pages">
      <BoardSessionRefresh area="matches" validUntil={member.validUntil} />
      {frame}
    </div>
  );
}
