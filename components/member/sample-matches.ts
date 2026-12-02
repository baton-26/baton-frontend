/** 제안함과 연결된 각 화면에서 공유하는 디자인 시안 데이터. */
export const sampleMatches = [
  {
    id: "match-101",
    path: "/matches/match-101",
    academy: "구미 인동동 학원",
    area: "구미 인동동",
    teacher: "강사 1042",
    subject: "중등 수학 정규 강사",
    conditionNote:
      "강사 희망 최소 240만 원은 학원 구인 범위 220–250만 원 안에 포함됩니다. 실제 제안 금액을 확인해 주세요. 제안 확인은 급여 합의나 채용 확정이 아닙니다.",
    message:
      "안녕하세요. 중등 수학 정규 강사 구인 제안을 드립니다. 희망 최소 240만 원은 구인 범위 220–250만 원 안에 포함되어 있어, 실제 제안 금액과 시작 가능일을 면접 전에 확인하고 싶습니다.",
    hours: "월·수·금 16:00–20:00",
    pay: "월 220–250만 원 · 세전",
    deadline: "12월 4일 (금)",
    status: "응답 필요",
    flag: "제안 금액 확인",
    minimum: "월 최소 240만 원",
    disclosedSchool: "한길학원",
    address: "경북 구미시 인동중앙로 32, 3층",
    teacherName: "이서연",
    phone: "010-0000-0101",
    teacherPhone: "010-0000-1042",
  },
  {
    id: "match-102",
    path: "/matches/match-102",
    academy: "구미 형곡동 학원",
    area: "구미 형곡동",
    teacher: "강사 1088",
    subject: "중등 수학 파트 강사",
    conditionNote: "화·목 근무와 월 급여 범위를 확인해 주세요.",
    message:
      "안녕하세요. 중등 수학 파트 강사 구인 제안을 드립니다. 화·목 근무가 가능하신지 면접 전에 확인하고 싶습니다.",
    hours: "화·목 15:00–19:00",
    pay: "월 230–260만 원",
    deadline: "12월 6일 (일)",
    status: "상대 응답 대기",
    flag: "조건 확인 필요",
    minimum: "월 최소 240만 원",
    disclosedSchool: "형곡수학학원",
    address: "경북 구미시 형곡로 18, 2층",
    teacherName: "김서윤",
    phone: "010-0000-0102",
    teacherPhone: "010-0000-1088",
  },
  {
    id: "match-103",
    path: "/matches/match-103",
    academy: "구미 송정동 학원",
    area: "구미 송정동",
    teacher: "강사 1136",
    subject: "초등 수학 강사",
    conditionNote: "초등 수업의 시급과 월·수 근무시간을 확인해 주세요.",
    message:
      "안녕하세요. 초등 수학 강사 구인 제안을 드립니다. 월·수 초등 수학 수업 진행과 시작 가능일을 면접에서 이야기하고 싶습니다.",
    hours: "월·수 14:00–18:00",
    pay: "시급 2.8–3.2만 원",
    deadline: "일정 조율 중",
    status: "면접 진행",
    flag: "",
    minimum: "시급 최소 2.8만 원",
    disclosedSchool: "송정수학학원",
    address: "경북 구미시 송정대로 17, 4층",
    teacherName: "박민지",
    phone: "010-0000-0103",
    teacherPhone: "010-0000-1136",
  },
] as const;

/** 매칭별 화면에 전달하는 역할, 제안 데이터와 상태 시안. */
export type MatchScreenProps = {
  role: "owner" | "instructor";
  match: (typeof sampleMatches)[number];
  state?: string;
};
