import "server-only";
import { readCatalog } from "@/app/jobs/_lib/recruitment-store";
import { recommendations } from "@/app/matches/_lib/match-store";
import {
  anonymousTitle,
  formatMatchDeadline,
} from "@/components/member/recommendations";
import type { MemberNotice } from "@/components/member/notification-types";
import {
  defaultNoticeState,
  type Member,
  type NoticeState,
} from "./member-state";
import type { ScheduleDelivery } from "./schedule-delivery";

/** 예시 서버가 발급한 추천 번호와 발송 시각이다. 화면은 추천 순서·기한·발송 시각을 만들지 않는다. */
const recommendationDeliveries = [
  {
    number: "482131",
    arrived: "2026-12-06T15:00:00+09:00",
    reminder: "2026-12-08T15:00:00+09:00",
  },
  {
    number: "517204",
    arrived: "2026-12-05T15:00:00+09:00",
    reminder: "2026-12-08T15:00:00+09:00",
  },
  {
    number: "482304",
    arrived: "2026-12-06T15:10:00+09:00",
    reminder: "2026-12-08T15:10:00+09:00",
  },
  {
    number: "482286",
    arrived: "2026-12-06T15:30:00+09:00",
    reminder: "2026-12-08T15:30:00+09:00",
  },
  {
    number: "482167",
    arrived: "2026-12-06T15:20:00+09:00",
    reminder: "2026-12-08T15:20:00+09:00",
  },
  {
    number: "482209",
    arrived: "2026-12-06T15:40:00+09:00",
    reminder: "2026-12-08T15:40:00+09:00",
  },
];
const exampleInterviews: ScheduleDelivery[] = [
  {
    id: "confirmed-482510",
    recipient: "owner-main",
    number: "482510",
    stage: "confirmed",
    sentAt: "2026-11-29T11:02:00+09:00",
  },
];
const scheduleTitles = {
  accepted: "면접 일정을 다시 잡아 주세요",
  offered: "면접 후보 시간을 선택해 주세요",
  selected: "선택한 면접 시간을 확인해 주세요",
  requested: "다른 면접 시간을 제안해 주세요",
  confirmed: "면접 일정이 확정됐어요",
  venue: "면접 장소가 변경됐어요",
  cancelled: "상대가 면접을 취소했어요",
  disclosed: "양측 동의가 완료됐어요",
};

/** 발송 시점의 수신 설정을 적용한다. 설정 저장이 지난 알림을 삭제하거나 다시 만들어서는 안 된다. */
function enabledAt(
  state: NoticeState,
  kind: "recommendations" | "interviews",
  at: string,
) {
  const change = state.changes?.findLast(
    (entry) => Date.parse(entry.at) <= Date.parse(at),
  );
  return (change?.preferences ?? defaultNoticeState.preferences)[kind];
}

/** 회원에게 전달된 알림을 새것부터 읽는다. 조회와 미리 읽기는 읽음 기록을 남기지 않는다. */
export async function noticeFeed(member: Member): Promise<MemberNotice[]> {
  const catalog = await readCatalog();
  const items = await recommendations(member, undefined, catalog);
  const state = catalog.noticeStates?.[member.accountId] ?? defaultNoticeState;
  const now = Date.now();
  const notices: MemberNotice[] = [];
  const owner = member.role === "owner";
  /** 지정된 시각이 된 예시 발송만 노출하고 서버에서 읽은 개별 읽음 상태를 적용한다. */
  function add(notice: Omit<MemberNotice, "read">, initiallyRead = false) {
    if (Date.parse(notice.sentAt) <= now)
      notices.push({
        ...notice,
        read: initiallyRead || Object.hasOwn(state.readAt, notice.id),
      });
  }
  for (const delivery of recommendationDeliveries) {
    const item = items.find((row) => row.number === delivery.number);
    if (!item) continue;
    const href = "/matches/" + item.number;
    if (enabledAt(state, "recommendations", delivery.arrived))
      add({
        id: "arrival-" + item.number,
        kind: "추천",
        icon: "file",
        title: owner
          ? "조건이 맞는 강사가 있어요"
          : "조건이 맞는 공고가 있어요",
        summary: anonymousTitle(item) + " · " + item.fit,
        sentAt: delivery.arrived,
        href,
      });
    const round = catalog.rounds?.[item.number];
    const answered = round?.respondedAt?.[member.role];
    const reminder = round?.deadline
      ? new Date(Date.parse(round.deadline) - 24 * 60 * 60 * 1000).toISOString()
      : delivery.reminder;
    // 회차에 보존된 내 응답과 변경된 실제 기한을 함께 확인한다.
    if (
      item.status !== "required" ||
      round?.change?.ended ||
      (round?.intents[member.role] &&
        (!answered || Date.parse(answered) <= Date.parse(reminder))) ||
      !enabledAt(state, "recommendations", reminder)
    )
      continue;
    add({
      id: ["reminder", item.number, reminder].join("-"),
      kind: "추천",
      icon: "clock",
      title: "응답 기한이 하루 남았어요",
      summary:
        anonymousTitle(item) + " · " + formatMatchDeadline(item.deadline),
      sentAt: reminder,
      href,
    });
  }
  for (const event of [
    ...exampleInterviews,
    ...(catalog.scheduleDeliveries ?? []),
  ]) {
    if (event.recipient !== member.accountId) continue;
    const item = items.find((row) => row.number === event.number);
    if (!item) continue;
    add(
      {
        id: event.id,
        kind: "면접",
        icon: event.stage === "confirmed" ? "confirmed" : "calendar",
        title: scheduleTitles[event.stage],
        summary: anonymousTitle(item) + " · " + item.posting,
        sentAt: event.sentAt,
        href:
          "/matches/" +
          item.number +
          (["confirmed", "venue", "disclosed"].includes(event.stage)
            ? "/disclosure"
            : "/schedule"),
      },
      event.id === "confirmed-482510",
    );
  }
  for (const item of items) {
    for (const change of catalog.rounds?.[item.number]?.conditionEvents ?? []) {
      if (
        change.actor === member.role ||
        !enabledAt(
          state,
          change.interview ? "interviews" : "recommendations",
          change.sentAt,
        )
      )
        continue;
      add({
        id: "conditions-" + item.number + "-" + change.sentAt,
        kind: change.interview ? "면접" : "추천",
        icon: change.interview ? "calendar" : "file",
        title: change.ended
          ? "조건 변경으로 " +
            (change.interview ? "면접" : "추천") +
            "이 종료됐어요"
          : (owner ? "강사 희망 조건" : "공고 조건") + "이 변경됐어요",
        summary: anonymousTitle(item) + " · " + item.posting,
        sentAt: change.sentAt,
        href: "/matches/" + item.number + (change.interview ? "/schedule" : ""),
      });
    }
    if (!owner || !item.resultRequested || !item.resultRequestedAt) continue;
    add({
      id: "result-" + item.number + "-" + item.resultRequestedAt,
      kind: "면접",
      icon: "calendar",
      title: "채용 결과를 기록해 주세요",
      summary: anonymousTitle(item) + " · " + item.posting + " · 아직 결정 전",
      sentAt: item.resultRequestedAt,
      href: "/matches/" + item.number + "/result",
    });
  }
  add(
    {
      id: "account-review",
      kind: "계정",
      icon: "account",
      title: owner
        ? "학원 기본 정보를 확인해 주세요"
        : "프로필 확인이 필요해요",
      summary: owner
        ? "학원 기본 정보를 확인해 주세요."
        : "시작 가능일을 입력하면 프로필이 더 정확해져요.",
      sentAt: "2026-11-30T16:20:00+09:00",
      href: owner ? "/owner/academy" : "/instructor/profile",
    },
    true,
  );
  return notices.sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
}
