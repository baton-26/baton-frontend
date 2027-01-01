import {
  array,
  choice,
  integer,
  nullable,
  record,
  str,
  uuid,
} from "./member-data";
import { type WebMember, memberRequest } from "./session";
import { flag } from "./jobs";
import { invalidResponse } from "./problem";
const fields = {
  NAME: "성명",
  PHONE: "전화번호",
  ACADEMY_NAME: "학원명",
  ACADEMY_CONTACT: "학원 연락처",
  VENUE: "면접 장소",
};
/** 이번 매칭의 정보 공개 요청 경로다. */
function path(id: string) {
  return "/interviews/" + uuid(id) + "/disclosure";
}
/** 연락처는 본인과 상대의 공개 범위에 따라 다른 필드만 읽는다. */
function contact(value: unknown, academy: boolean) {
  const d = record(value);
  return academy
    ? {
        학원명: nullable(d.academyName),
        "학원 연락처": nullable(d.academyContact),
        "면접 장소": nullable(d.venue),
      }
    : { 성명: nullable(d.name), 전화번호: nullable(d.phone) };
}
/** 미리보기와 동의 제출은 동의 여부만 반환한다. 열람 권한은 별도로 확인한다. */
function status(value: unknown) {
  const d = record(value),
    myConsent = flag(d.myConsent),
    bothConsented = flag(d.bothConsented);
  if (bothConsented && !myConsent) throw invalidResponse(200);
  return { myConsent, bothConsented };
}
/** 비교 값은 해석하거나 화면에 표시하지 않고 같은 회원·매칭 안에서만 비교한다. */
function revision(value: unknown) {
  const version = str(value);
  if (!version.trim()) throw invalidResponse(200);
  return version;
}
/** 원장이 받는 강사 정보에는 장소 변경 값이 없다. */
function versions(user: WebMember, data: Record<string, unknown>) {
  return {
    disclosureVersion: revision(data.disclosureVersion),
    venueRevision:
      user.role === "INSTRUCTOR" ? revision(data.venueRevision) : null,
  };
}
/** 원문과 동의에 쓰는 버전 정보를 분리한다. */
export function readReview(user: WebMember, value: unknown) {
  const d = record(value),
    p = record(d.preview),
    academy = user.role === "OWNER";
  const ownFields = academy
    ? ["ACADEMY_NAME", "ACADEMY_CONTACT", "VENUE"]
    : ["NAME", "PHONE"];
  const names = array(p.fields, (v) => choice(v, ownFields));
  if (
    names.length !== ownFields.length ||
    new Set(names).size !== ownFields.length
  )
    throw invalidResponse(200);
  const preview = {
    scheduleVersion: integer(p.scheduleVersion, 1),
    slotId: uuid(p.slotId),
    fields: names,
    noticeVersion: str(p.noticeVersion),
    accountInfoVersion: integer(p.accountInfoVersion, 1),
    academyInfoVersion:
      p.academyInfoVersion === null ? null : integer(p.academyInfoVersion, 1),
    venueVersion: p.venueVersion === null ? null : integer(p.venueVersion),
    revision: integer(p.revision),
  };
  return {
    preview,
    complete: flag(d.complete),
    notice: str(d.notice),
    own: contact(d.own, academy),
    status: status(d.status),
    other: array(
      d.counterpartFields,
      (v) => fields[choice(v, Object.keys(fields) as (keyof typeof fields)[])],
    ).join(" · "),
  };
}
/** 확인한 미리보기의 버전만 제출할 수 있다. */
export type Review = ReturnType<typeof readReview>;
/** 동의 전 본인 정보와 안내만 읽는다. */
export async function review(user: WebMember, id: string, signal: AbortSignal) {
  return readReview(
    user,
    await memberRequest(user, path(id), { signal, expectedStatus: 200 }),
  );
}
/** 열람 중 권한을 검사하되 감사 대상인 원문을 다시 요청하지 않는다. */
export async function consentStatus(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const data = record(
    await memberRequest(user, path(id) + "/status", {
      signal,
      expectedStatus: 200,
    }),
  );
  const consent = status(data);
  if (!flag(data.canViewCounterpart))
    return { ...consent, canViewCounterpart: false as const };
  const viewableUntil = nullable(data.viewableUntil);
  if (
    !consent.bothConsented ||
    (viewableUntil !== null &&
      (!viewableUntil.endsWith("Z") ||
        !Number.isFinite(Date.parse(viewableUntil))))
  )
    throw invalidResponse(200);
  return {
    ...consent,
    canViewCounterpart: true as const,
    viewableUntil,
    ...versions(user, data),
  };
}
/** 서버가 현재 열람을 허용한 응답에만 기한과 버전이 있다. */
export type ReadAccess = Extract<
  Awaited<ReturnType<typeof consentStatus>>,
  { canViewCounterpart: true }
>;
/** 동의에 주소·전화번호 원문을 돌려보내지 않는다. */
export async function consent(
  user: WebMember,
  id: string,
  seen: Review,
  signal: AbortSignal,
) {
  if (!seen.complete) throw invalidResponse(200);
  return status(
    await memberRequest(user, path(id) + "/consent", {
      method: "POST",
      body: { agree: true, preview: seen.preview },
      signal,
      expectedStatus: 200,
    }),
  );
}
/** 사용자의 열람 동작에서만 호출하는 감사 대상 요청이다. */
export async function counterpart(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const data = record(
    await memberRequest(user, path(id) + "/counterpart", {
      signal,
      expectedStatus: 200,
    }),
  );
  return {
    rows: contact(data, user.role === "INSTRUCTOR"),
    ...versions(user, data),
  };
}
/** 장소가 바뀌어도 동의 유지 여부는 서버 재조회 결과로 결정한다. */
export async function relocate(
  user: WebMember,
  id: string,
  seen: Review,
  venue: string,
  signal: AbortSignal,
) {
  const { scheduleVersion, slotId, academyInfoVersion, venueVersion } =
    seen.preview;
  return readReview(
    user,
    await memberRequest(user, "/interviews/" + uuid(id) + "/venue", {
      signal,
      method: "PATCH",
      body: {
        scheduleVersion,
        slotId,
        academyInfoVersion,
        venueVersion,
        venue,
      },
      expectedStatus: 200,
    }),
  );
}
/** 조회와 저장 모두 서버가 정규화해 반환한 본인 정보와 최신 버전을 사용한다. */
function readContact(value: unknown) {
  const d = record(value);
  return {
    name: nullable(d.name) ?? "",
    phone: nullable(d.phone) ?? "",
    infoVersion: integer(d.infoVersion, 1),
  };
}
/** 강사 본인의 성명과 연락처를 조회한다. */
export async function personal(user: WebMember, signal: AbortSignal) {
  return readContact(
    await memberRequest(user, "/accounts/me/contact", {
      signal,
      expectedStatus: 200,
    }),
  );
}

/** 사용자가 입력한 구분 기호와 양쪽 공백은 실제 변경 여부를 판단할 때 제외한다. */
export function cleanContact(input: ReturnType<typeof readContact>) {
  return {
    ...input,
    name: input.name.trim(),
    phone: input.phone.replace(/[\s-]/g, ""),
  };
}

/** 표기만 바뀐 연락처로 기존 정보 공개 동의를 종료하지 않는다. */
export function contactChanged(
  original: ReturnType<typeof readContact>,
  input: ReturnType<typeof readContact>,
) {
  const before = cleanContact(original);
  const after = cleanContact(input);
  return before.name !== after.name || before.phone !== after.phone;
}

/** 저장 전에 필수값과 서버가 허용하는 길이를 확인한다. */
export function contactErrors(input: ReturnType<typeof readContact>) {
  const { name, phone } = cleanContact(input);
  return {
    name: !name
      ? "성명을 입력해 주세요."
      : name.length > 80
        ? "성명은 80자까지 입력할 수 있어요."
        : undefined,
    phone: /^\d{8,11}$/.test(phone)
      ? undefined
      : "연락처는 숫자 8~11자리로 입력해 주세요.",
  };
}

/** 바뀐 성명과 연락처를 저장하고 기존 동의 대신 새 미리보기를 요청하도록 한다. */
export async function updateContact(
  user: WebMember,
  input: Awaited<ReturnType<typeof personal>>,
  signal: AbortSignal,
) {
  const { name, phone, infoVersion } = input;
  return readContact(
    await memberRequest(user, "/accounts/me/contact", {
      signal,
      method: "PATCH",
      body: { name, phone, infoVersion },
      expectedStatus: 200,
    }),
  );
}
