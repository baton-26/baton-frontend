import type { optional } from "./selection";

/** 화면 예시용 선택 동의 두 가지다. 서비스 알림과 면접별 동의는 다루지 않는다. */
export type Preference = (typeof optional)[number];
/** 검토 중인 필수 문서의 버전과 선택 동의의 마지막 변경 이력을 분리한다. */
export type ConsentRecord = {
  renewedOn?: string;
  marketing: { agreed: boolean; date?: string };
  email: { agreed: boolean; date?: string };
};
/** 열람이나 취소로는 기록을 갱신하지 않는다. */
export type Change = { item: Preference; agree: boolean } | { item: "renewal" };

export const initialRecord: ConsentRecord = {
  marketing: { agreed: true, date: "2026. 12. 05." },
  email: { agreed: false },
};

/** 저장에 성공한 항목만 교체한다. 필수 재동의 이후에도 가입 시점은 보존한다. */
export function afterConfirmation(
  before: ConsentRecord,
  change: Change,
  date: string,
): ConsentRecord {
  if (change.item === "renewal") return { ...before, renewedOn: date };
  return { ...before, [change.item]: { agreed: change.agree, date } };
}
