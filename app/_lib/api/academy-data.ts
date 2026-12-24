import { choice, integer, nullable, record, str, uuid } from "./member-data";

/** 원장과 운영자 화면에서 공통으로 사용하는 검수 상태의 표시 이름이다. */
export const statusLabels = {
  NOT_SUBMITTED: "미신청",
  PENDING: "검수 대기",
  SUPPLEMENT_REQUESTED: "보완 요청",
  APPROVED: "승인",
  REJECTED: "반려",
};
/** 등록 전 초안을 포함한 학원 상태다. */
export type ReviewStatus = keyof typeof statusLabels;
export const reviewStates = [
  "PENDING",
  "SUPPLEMENT_REQUESTED",
  "APPROVED",
  "REJECTED",
] as const;

/** 미제출 상태는 학원 자체에만 허용한다. */
export function academyStatus(value: unknown) {
  return choice(value, ["NOT_SUBMITTED", ...reviewStates] as const);
}

export const detailLabels = {
  alias: "구분 이름",
  name: "학원명",
  regionId: "학원 소재지",
  address: "상세 주소",
  contact: "담당자 연락처",
  businessId: "사업자등록번호",
  representativeName: "대표자명",
  openedOn: "개업일",
};
/** 초안의 각 값은 비어 있을 수 있다. */
export type AcademyDetails = Record<keyof typeof detailLabels, string | null>;

/** 검수 사본과 현재 정보에서 계약에 포함된 항목만 추린다. */
export function readDetails(value: unknown): AcademyDetails {
  const data = record(value);
  return {
    alias: nullable(data.alias),
    name: nullable(data.name),
    regionId: nullable(data.regionId),
    address: nullable(data.address),
    contact: nullable(data.contact),
    businessId: nullable(data.businessId),
    representativeName: nullable(data.representativeName),
    openedOn: nullable(data.openedOn),
  };
}

/** 목록에는 담당자나 내부 메모가 없다. */
export function readRound(value: unknown) {
  const data = record(value);
  return {
    id: uuid(data.id),
    verificationType: verificationType(data.verificationType),
    roundNo: integer(data.roundNo, 1),
    submittedAt: str(data.submittedAt),
    status: choice(data.status, reviewStates),
  };
}

/** 원장이 열람할 수 있는 사유만 전달한다. */
export function readOutcome(value: unknown) {
  return { ...readRound(value), reason: nullable(record(value).reason) };
}
/** 공개 사유가 포함된 한 회차의 결과다. */
export type Outcome = ReturnType<typeof readOutcome>;

/** 구버전과 새 유형은 회차만 표시한다. 학원의 현재 상태로 과거 유형을 추측하지 않는다. */
export function verificationType(
  value: unknown,
): "INITIAL" | "REVERIFICATION" | "REAPPLICATION" | null {
  if (
    value === "INITIAL" ||
    value === "REVERIFICATION" ||
    value === "REAPPLICATION"
  )
    return value;
  return null;
}

/** 접수증과 원장·운영자 이력에서 같은 이름으로 신청을 구별한다. */
export function roundLabel(
  item: Pick<Outcome, "roundNo" | "verificationType">,
) {
  const labels = {
    INITIAL: "최초 인증",
    REVERIFICATION: "재검수",
    REAPPLICATION: "반려 후 재신청",
  };
  return (
    (item.verificationType ? labels[item.verificationType] + " " : "") +
    item.roundNo +
    "차"
  );
}

/** 신청 유형과 처리 결과는 별개의 응답값이다. */
export function outcomeLabel(item: ReturnType<typeof readRound>) {
  return roundLabel(item) + " · " + statusLabels[item.status];
}
