import type { MatchRole } from "./recommendations";
import type { ConditionDelta } from "./condition-revision";

export const INTERVIEW_MINUTES = 45;

/** 서버가 현재 참여자에게 허용한 면접 조건 변경 안내다. */
export type InterviewChangeView = {
  status: "ended" | "notice";
  subject: "공고 조건" | "강사 희망 조건";
  rows: ConditionDelta[];
};

/** 기존 일정 화면이 사용하는 비식별 면접 시간 후보다. */
export type Slot = { id: string; date: string; time: string; enabled: boolean };
/** 성사된 매칭에서 두 역할에게 공유할 수 있는 일정이다. */
export type InterviewSchedule = {
  revision: number;
  stage: "accepted" | "offered" | "selected" | "requested" | "confirmed";
  slots: Slot[];
  selection?: string;
  /** 장소는 일정 조율 중 원장 응답에만 있다. */
  venue?: string;
  defaultVenue?: string;
};
/** 일정 조율 화면에서 사용자가 제출할 수 있는 변경이다. */
export type ScheduleChange =
  | { stage: "offered"; slots: Slot[]; venue: string }
  | { stage: "selected"; selection: string }
  | { stage: "requested" | "confirmed" | "reschedule" };
/** 면접 화면에 전달하는 공개 가능 조건이다. */
export type InterviewSummary = {
  id: string;
  posting: string;
  path: string;
  subject: string;
  academy: string;
  hours: string;
  pay: string;
  flag: string;
};
/** 기존 일정 폼에는 익명 요약과 사용자에게 허용한 일정만 전달한다. */
export type ScheduleProps = {
  role: MatchRole;
  match: InterviewSummary;
  progress: InterviewSchedule;
  rescheduling?: boolean;
  editable: boolean;
  change?: InterviewChangeView;
};
/** 양측 동의와 일정 확정 뒤 해당 역할에게 공개 가능한 상대방 정보다. */
export type ReleasedContact = { name: string; phone: string; place?: string };
/** 동의 페이지가 받을 수 있는 내 동의와 선택적인 공개 결과다. */
export type DisclosureView = {
  consented: boolean;
  mine: ReleasedContact | null;
  defaultVenue?: string;
  previousVenue?: string;
  contact: ReleasedContact | null;
  slot: Slot | null;
  revision: number;
};
