import "server-only";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import {
  boardDemoAccounts,
  conditionDemoAccounts,
} from "@/app/jobs/_lib/demo-accounts";
import { readCatalog, saveCatalog } from "@/app/jobs/_lib/recruitment-store";
import type {
  AccountSummary,
  NoticePreferences,
} from "@/components/member/notification-types";
import type { MatchRole } from "@/components/member/recommendations";

/** 예시 로그인으로 재현할 가입 시점의 회원 정보다. 실제 소셜 인증을 요청하지 않는다. */
const accounts: Record<string, AccountSummary> = {
  "owner-main": {
    name: "한길학원",
    email: boardDemoAccounts.owner,
    phone: "010-****-0101",
    provider: "이메일",
  },
  "instructor-main": {
    name: "이서연",
    email: boardDemoAccounts.instructor,
    phone: "010-****-1042",
    provider: "Google",
  },
  "instructor-history": {
    name: "면접 결과 예시 강사",
    email: "history@baton.example",
    phone: "010-****-0510",
    provider: "이메일",
  },
  "instructor-time": {
    name: "시간 조건 예시 강사",
    email: conditionDemoAccounts.time,
    phone: "010-****-0167",
    provider: "네이버",
  },
  "instructor-duties": {
    name: "업무 조건 예시 강사",
    email: conditionDemoAccounts.duties,
    phone: "010-****-0209",
    provider: "카카오",
  },
};

/** 검증한 세션만 개인 화면의 계정과 역할을 결정한다. */
export async function currentMember() {
  const { accountId, role, validUntil } = await currentBoardSession();
  if (role === "guest" || !accountId || !Object.hasOwn(accounts, accountId))
    return null;
  return { accountId, role, validUntil, profile: accounts[accountId] };
}

/** 인증을 통과한 알림 수신자다. */
export type Member = { accountId: string; role: MatchRole };

/** 회원별 읽음 시각과 선택 가능한 알림 설정만 저장한다. */
export type NoticeState = import("@/app/account/safety").SafetyRecord & {
  readAt: Record<string, string>;
  preferences: NoticePreferences;
  changes?: { at: string; preferences: NoticePreferences }[];
};
export const defaultNoticeState: NoticeState = {
  readAt: {},
  preferences: { recommendations: true, interviews: true, email: true },
};

/** 회원의 이전 저장값을 복원한다. 기존 예시 데이터는 기본 설정으로 열린다. */
export async function memberState(accountId: string) {
  return (await readCatalog()).noticeStates?.[accountId] ?? defaultNoticeState;
}

/** 다른 탭의 읽음 처리와 설정 저장이 서로의 변경을 덮어쓰지 않도록 같은 버전에서 갱신한다. */
export function updateMemberState(
  accountId: string,
  update: (before: NoticeState) => NoticeState,
) {
  return saveCatalog((catalog) => {
    const before = catalog.noticeStates?.[accountId] ?? defaultNoticeState;
    const after = update(before);
    if (before === after) return catalog;
    return {
      ...catalog,
      noticeStates: { ...catalog.noticeStates, [accountId]: after },
    };
  });
}
