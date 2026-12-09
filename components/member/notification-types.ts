/** 회원이 선택할 수 있는 알림 주제와 수신 방법이다. 계정·인증 안내는 항상 받는다. */
export type NoticePreferences = {
  recommendations: boolean;
  interviews: boolean;
  email: boolean;
};

/** 수신자에게 전달해도 되는 알림 한 건이다. 다른 참여자와 발송 정보는 포함하지 않는다. */
export type MemberNotice = {
  id: string;
  kind: "추천" | "면접" | "계정";
  icon: "file" | "clock" | "calendar" | "account" | "confirmed";
  title: string;
  summary: string;
  sentAt: string;
  href: string;
  read: boolean;
};

/** 내 계정에 표시할 본인 정보와 가입에 사용한 단일 수단이다. */
export type AccountSummary = {
  name: string;
  email: string;
  phone: string;
  provider: "Google" | "카카오" | "네이버" | "이메일";
};
