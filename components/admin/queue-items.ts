/** 운영 업무 한 건의 익명 대상, 진행 상태, 담당자와 이동 경로. */
type QueueItem = {
  id: string;
  type: string;
  target: string;
  status: string;
  assignee: string;
  elapsed: string;
  href: string;
  urgency: "urgent" | "normal";
  detail: string;
};
export const queueItems: QueueItem[] = [
  {
    id: "v-101",
    type: "인증 검수",
    target: "한길학원 · 구미시",
    status: "검수 대기",
    assignee: "김수민",
    elapsed: "접수 3시간 전",
    href: "/admin/verifications/verification-101",
    urgency: "urgent",
    detail: "사업자 정보와 담당자 운영 권한 확인",
  },
  {
    id: "m-102",
    type: "후보 부족",
    target: "중등 수학 정규 강사 · 구미 인동동",
    status: "조건 보완 필요",
    assignee: "미배정",
    elapsed: "대기 2시간",
    href: "/admin/matches/match-101",
    urgency: "urgent",
    detail: "조건 일치 후보 1명 · 학원 확인 요청",
  },
  {
    id: "m-101",
    type: "조건 확인",
    target: "중등 수학 정규 강사 · BT-2026-0101",
    status: "제안 금액 확인",
    assignee: "김수민",
    elapsed: "접수 1시간 전",
    href: "/admin/matches/match-101",
    urgency: "normal",
    detail:
      "희망 최소 240만 원이 구인 범위 220–250만 원 안에 포함되어 제안 금액 확인",
  },
  {
    id: "m-101-s",
    type: "일정 지연",
    target: "중등 수학 정규 강사 · BT-2026-0101",
    status: "상대 일정 확인 지연",
    assignee: "김수민",
    elapsed: "지연 48분",
    href: "/admin/matches/match-101",
    urgency: "urgent",
    detail: "양측 일정 조율 상태 확인",
  },
  {
    id: "r-101",
    type: "신고",
    target: "BT-2026-0101 제안 메시지",
    status: "신규 접수",
    assignee: "미배정",
    elapsed: "접수 25분 전",
    href: "/admin/reports/report-101",
    urgency: "urgent",
    detail: "부적절한 조건 안내 신고",
  },
  {
    id: "n-101",
    type: "알림 발송 실패",
    target: "BT-2026-0101 일정 알림",
    status: "재시도 필요",
    assignee: "시스템",
    elapsed: "실패 10분 전",
    href: "/admin",
    urgency: "normal",
    detail: "이메일 알림 전달 실패 · 수신 주소 비노출",
  },
];
