/** 운영 업무 한 건의 익명 대상, 진행 상태와 이동 경로. */
type QueueItem = {
  id: string;
  type: string;
  target: string;
  status: string;
  elapsed: string;
  href: string;
  urgency: "urgent" | "normal";
  detail: string;
};
/** 운영 현황에서 추천을 기다리는 공고와 상세 화면의 선택 대상을 맞춘다. */
export const pendingPosting = "BT-1048";

export const queueItems: QueueItem[] = [
  {
    id: "v-101",
    type: "인증 검수",
    target: "구미시 · 학원 인증",
    status: "검수 대기",
    elapsed: "접수 3시간 전",
    href: "/admin/verifications/verification-101",
    urgency: "urgent",
    detail: "사업자 정보·운영 권한 확인",
  },
  {
    id: "m-102",
    type: "추천 대기",
    target: "중등 수학 정규 강사 · 구미 인동동",
    status: "조건 보완 필요",
    elapsed: "대기 2시간",
    href: "/admin/matches/match-101?posting=" + pendingPosting,
    urgency: "urgent",
    detail: "조건에 맞는 강사 탐색 중",
  },
  {
    id: "m-101-s",
    type: "일정 지연",
    target: "중등 수학 정규 강사 · 매칭 482131",
    status: "상대 일정 확인 지연",
    elapsed: "지연 48분",
    href: "/admin/matches/match-101?match=482131&state=scheduling",
    urgency: "urgent",
    detail: "양측 일정 조율 상태 확인",
  },
  {
    id: "r-101",
    type: "신고",
    target: "BT-1048 · 공고 내용",
    status: "신규 접수",
    elapsed: "접수 25분 전",
    href: "/admin/reports/report-101",
    urgency: "urgent",
    detail: "부적절한 조건 안내 신고",
  },
  {
    id: "r-102",
    type: "신고",
    target: "매칭 482167 · 프로필 내용",
    status: "검토 중",
    elapsed: "접수 1시간 전",
    href: "/admin/reports/report-102",
    urgency: "normal",
    detail: "프로필 수업 경력 관련 신고",
  },
  {
    id: "n-101",
    type: "알림 발송 실패",
    target: "매칭 482131 · 일정 알림",
    status: "재시도 필요",
    elapsed: "실패 10분 전",
    href: "/admin",
    urgency: "normal",
    detail: "이메일 알림 전달 실패 · 수신 주소 비노출",
  },
];
