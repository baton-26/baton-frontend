import { memberRequest, type WebMember } from "./session";
import { invalidResponse } from "./problem";
import {
  appendPage,
  integer,
  nullable,
  readPage,
  record,
  str,
  todayInKorea,
  uuid,
} from "./member-data";
import {
  verificationType,
  academyStatus,
  detailLabels,
  readDetails,
  readOutcome,
  type AcademyDetails,
} from "./academy-data";

const root = "/academies";
/** 학원 선택에 필요한 요약만 보관한다. */
function summary(value: unknown) {
  const data = record(value);
  return {
    id: uuid(data.id),
    name: nullable(data.name),
    alias: nullable(data.alias),
    status: academyStatus(data.status),
    rowVersion: integer(data.rowVersion),
  };
}
/** 학원 전환 목록에 표시하는 원장용 항목이다. */
export type AcademySummary = ReturnType<typeof summary>;

/** 조회·저장 응답의 최신 버전을 다음 요청에도 사용한다. */
export function readAcademy(value: unknown) {
  const data = record(value);
  return {
    id: uuid(data.id),
    details: readDetails(data.details),
    status: academyStatus(data.verificationStatus),
    verificationVersion: integer(data.verificationVersion, 1),
    rowVersion: integer(data.rowVersion),
  };
}
/** 편집 대상 학원과 서버가 부여한 버전이다. */
export type Academy = ReturnType<typeof readAcademy>;

/** 원장 본인의 학원만 페이지별로 가져온다. */
export function listAcademies(
  user: WebMember,
  signal: AbortSignal,
  cursor?: string,
) {
  return readPage(user, root, summary, signal, cursor);
}

/** 공고마다 학원을 구별할 수 있도록 본인 소유 학원 요약만 읽는다. */
export async function listAllAcademies(user: WebMember, signal: AbortSignal) {
  let page = await listAcademies(user, signal);
  while (page.nextCursor) {
    const next = await listAcademies(user, signal, page.nextCursor);
    page = appendPage(page, next);
  }
  return page.items;
}

/** 학원을 전환할 때 목록에서 선택한 학원의 현재 정보를 조회한다. */
export async function getAcademy(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const current = readAcademy(
    await memberRequest(user, root + "/" + uuid(id), {
      expectedStatus: 200,
      signal,
    }),
  );
  if (current.id !== id) throw invalidResponse(200);
  return current;
}

/** 등록·수정의 본문과 성공 상태를 구분한다. 자동 재검수는 확인한 경우에만 허용한다. */
export async function saveAcademy(
  user: WebMember,
  previous: Academy | null,
  details: AcademyDetails,
  signal: AbortSignal,
  confirmReverification = false,
) {
  if (!previous)
    return readAcademy(
      await memberRequest(user, root, {
        method: "POST",
        body: details,
        signal,
        expectedStatus: 201,
      }),
    );
  const updated = readAcademy(
    await memberRequest(user, root + "/" + uuid(previous.id), {
      method: "PUT",
      body: { rowVersion: previous.rowVersion, details, confirmReverification },
      signal,
      expectedStatus: 200,
    }),
  );
  if (updated.id !== previous.id) throw invalidResponse(200);
  return updated;
}

/** 다른 탭에서 공고나 검수 이력이 생긴 경우 서버가 삭제를 거절한다. */
export function deleteDraft(
  user: WebMember,
  academy: Academy,
  signal: AbortSignal,
) {
  return memberRequest(user, root + "/" + uuid(academy.id), {
    method: "DELETE",
    body: { rowVersion: academy.rowVersion },
    signal,
    expectedStatus: 204,
  });
}

/** 현재 저장된 학원과 검수 대상 버전을 함께 보내고 접수증의 학원 버전을 적용한다. */
export async function submitVerification(
  user: WebMember,
  academy: Academy,
  signal: AbortSignal,
) {
  const { rowVersion, verificationVersion } = academy;
  const data = record(
    await memberRequest(
      user,
      root + "/" + uuid(academy.id) + "/verifications",
      {
        method: "POST",
        signal,
        body: { rowVersion, verificationVersion },
        expectedStatus: 200,
      },
    ),
  );
  return {
    id: uuid(data.id),
    verificationType: verificationType(data.verificationType),
    roundNo: integer(data.roundNo, 1),
    submittedAt: str(data.submittedAt),
    academyVersion: integer(data.academyVersion),
  };
}

/** 공개된 결과와 사유만 조회한다. */
export function listResults(
  user: WebMember,
  id: string,
  signal: AbortSignal,
  cursor?: string,
) {
  return readPage(
    user,
    root + "/" + uuid(id) + "/verifications",
    readOutcome,
    signal,
    cursor,
  );
}

/** 원장이 요청한 회차의 검수 사본을 읽는다. */
export async function getSubmission(
  user: WebMember,
  id: string,
  review: string,
  signal: AbortSignal,
) {
  return readDetails(
    await memberRequest(
      user,
      root + "/" + uuid(id) + "/verifications/" + uuid(review),
      { signal, expectedStatus: 200 },
    ),
  );
}

export const detailKeys = Object.keys(detailLabels) as (keyof AcademyDetails)[];
/** 서버가 공백과 하이픈을 정리하는 규칙에 맞춰 형식만 바뀐 경우에는 재검수를 요청하지 않는다. */
export function normalized(input: AcademyDetails) {
  const details = { ...input };
  for (const key of detailKeys) details[key] = details[key]?.trim() || null;
  if (details.businessId && /^\d{3}-?\d{2}-?\d{5}$/.test(details.businessId))
    details.businessId = details.businessId.replaceAll("-", "");
  return details;
}

/** 별칭과 연락처는 승인된 학원의 검수 항목에 속하지 않는다. */
export function requiresReview(academy: Academy | null, next: AcademyDetails) {
  return (
    academy?.status === "APPROVED" &&
    detailKeys.some(
      (key) =>
        key !== "alias" &&
        key !== "contact" &&
        academy.details[key] !== next[key],
    )
  );
}

/** 초안은 빈 항목을 허용한다. 신청하거나 재검수로 넘어갈 때만 전체 입력을 확인한다. */
export function checkDetails(details: AcademyDetails, complete: boolean) {
  const errors: Partial<Record<keyof AcademyDetails, string>> = {};
  if (complete)
    for (const key of detailKeys) {
      if (key !== "alias" && !details[key])
        errors[key] =
          key === "regionId"
            ? "읍·면·동을 선택해 주세요."
            : "인증 신청에 필요한 항목이에요.";
    }
  if (
    details.contact &&
    (!/^[0-9 ()-]+$/.test(details.contact) ||
      !/^\d{8,11}$/.test(details.contact.replace(/\D/g, "")))
  )
    errors.contact = "연락처의 숫자 8~11자리를 확인해 주세요.";
  if (details.businessId && !/^\d{10}$/.test(details.businessId))
    errors.businessId = "사업자등록번호 10자리를 확인해 주세요.";
  if (details.openedOn && details.openedOn > todayInKorea())
    errors.openedOn = "오늘까지의 날짜를 입력해 주세요.";
  return errors;
}
