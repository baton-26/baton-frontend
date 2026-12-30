import { readPage, record, str, uuid, choice } from "./member-data";
import { memberRequest, type WebMember } from "./session";
import { ApiError, invalidResponse } from "./problem";
import { moment } from "./interviews";

/** 운영 기록의 대상은 한 공고 또는 한 매칭이다. */
export type Subject = { kind: "jobRequestId" | "caseId"; id: string };
/** 업무 종류에 따라 주입 가능한 수신자나 공개 범위를 제거한다. */
function target(subject: Subject) {
  return {
    [choice(subject.kind, ["jobRequestId", "caseId"])]: uuid(subject.id),
  };
}

/** 학원명과 연락처 판정은 서버에 맡기고 공백과 HTML, 제어 문자를 먼저 확인한다. */
export function noteError(value: string) {
  if (!value.replace(/[\p{Z}\p{Cf}\s]/gu, "")) return "내용을 입력해 주세요.";
  if (value.length > 1000) return "1,000자 이내로 작성해 주세요.";
  if (
    /[<>]/.test(value) ||
    Array.from(value).some((c) => /\p{Cc}/u.test(c) && !"\t\n\r".includes(c))
  )
    return "꺾쇠와 제어 문자는 사용할 수 없어요.";
}
/** 최초 확인한 내용과 같은 경우에만 요청 번호를 재사용한다. */
export function prepareNote(
  message: string,
  previous?: { message: string; requestId: string },
) {
  if (noteError(message)) throw new TypeError("운영 기록을 확인해 주세요.");
  return previous?.message === message.trim()
    ? previous
    : { message: message.trim(), requestId: crypto.randomUUID() };
}
/** 내부 메모는 안내 경로로 전송하지 않는다. 성공 영수증으로만 새 이력을 추가한다. */
export async function writeNote(
  user: WebMember,
  subject: Subject,
  internal: boolean,
  draft: ReturnType<typeof prepareNote>,
  signal: AbortSignal,
) {
  if (user.role !== "OPERATOR" || noteError(draft.message))
    throw new TypeError("작성 권한과 내용을 확인해 주세요.");
  const value = record(
    await memberRequest(
      user,
      internal ? "/admin/internal-memos" : "/admin/notices",
      {
        method: "POST",
        expectedStatus: 201,
        signal,
        body: {
          ...target(subject),
          requestId: uuid(draft.requestId),
          message: draft.message,
        },
      },
    ),
  );
  return {
    id: uuid(value.id),
    type: internal ? "INTERNAL_MEMO" : "OPERATOR_NOTICE",
    message: draft.message,
    at: moment(str(value.occurredAt)),
  };
}

/** 수신 안내의 대상이 하나인지 확인한다. 공고 안내는 원장만 열 수 있다. */
export function noticeSubject(search: URLSearchParams): Subject | null {
  const entries = Array.from(search);
  if (entries.length !== 1) return null;
  const [[kind, id]] = entries;
  if (kind !== "caseId" && kind !== "jobRequestId") return null;
  try {
    return { kind, id: uuid(id) };
  } catch {
    return null;
  }
}
/** 다른 대상의 수신 기록은 섞지 않는다. 조회는 읽음 처리를 반복하지 않는다. */
export async function receivedNotices(
  user: WebMember,
  subject: Subject | null,
  signal: AbortSignal,
  cursor?: string,
) {
  if (
    !subject ||
    user.role === "OPERATOR" ||
    (subject.kind === "jobRequestId" && user.role !== "OWNER")
  )
    throw new ApiError(404, "INVALID_SUBJECT", "이 안내를 열 수 없어요.");
  const other = subject.kind === "jobRequestId" ? "caseId" : "jobRequestId";
  return readPage(
    user,
    "/operator-notices?" + new URLSearchParams(target(subject)),
    (v) => {
      const d = record(v);
      if (d[subject.kind] !== subject.id || d[other] !== null)
        throw invalidResponse(200);
      return {
        id: uuid(d.id),
        message: str(d.message),
        at: moment(str(d.occurredAt)),
      };
    },
    signal,
    cursor,
  );
}
