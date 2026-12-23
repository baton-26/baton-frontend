import {
  array,
  choice,
  integer,
  nullable,
  readPage,
  record,
  str,
  uuid,
} from "./member-data";
import { type WebMember, memberRequest } from "./session";
import { invalidResponse } from "./problem";
import { categories, reportTypes, statuses } from "./safety";
import { publicJob, publicTeacher, codes } from "./recommendations";
import { grades, subjects } from "./instructor-profile";
import { label } from "./jobs";
const root = "/admin/reports";
export const measures = {
  NONE: "조치 없음",
  NOTICE: "주의 안내",
  WARNING: "경고",
  SUSPEND_7: "7일 정지",
  SUSPEND_30: "30일 정지",
  SUSPEND_INDEFINITE: "무기한 정지",
};
/** 상태별 운영 목록에서는 사유·사본을 요청하지 않는다. */
export function reports(
  user: WebMember,
  signal: AbortSignal,
  status = "NEW",
  cursor?: string,
) {
  return readPage(
    user,
    root + "?status=" + choice(status, Object.keys(statuses)),
    (v) => {
      const d = record(v);
      return {
        id: uuid(d.id),
        number: str(d.number),
        category: label(categories, str(d.category)),
        type: label(reportTypes, str(d.type)),
        createdAt: str(d.createdAt),
      };
    },
    signal,
    cursor,
  );
}
/** 신고가 접수된 시점의 익명 조건과 처리에 필요한 이력만 읽는다. */
export async function reportDetail(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const d = record(
    await memberRequest(user, root + "/" + uuid(id), {
      signal,
      expectedStatus: 200,
    }),
  );
  if (d.id !== id) throw invalidResponse(200);
  const snap = record(d.reportedSnapshot),
    decision = d.decision === null ? null : record(d.decision),
    measure = d.measure === null ? null : record(d.measure);
  return {
    id,
    number: str(d.reportNo),
    status: choice(d.status, ["NEW", "REVIEWING", "RESOLVED"] as const),
    version: integer(d.version),
    mine: d.handler === user.id,
    category: label(categories, str(d.category)),
    type: label(reportTypes, str(d.reportType)),
    reason: str(d.reason),
    region: str(snap.region),
    job: {
      과목: codes(subjects, snap.subjects),
      "수강 대상": codes(grades, snap.grades),
      ...publicJob(snap.job),
    },
    teacher: publicTeacher(snap.instructor),
    history: array(d.history, (v) => {
      const h = record(v);
      return { type: str(h.type), at: str(h.at) };
    }),
    decision: decision
      ? {
          조치: label(measures, str(decision.action)),
          "처리 근거": str(decision.resolution),
          "전달한 답변": str(decision.reporterReply),
          "내부 기록": nullable(decision.internalNote),
        }
      : null,
    measure: measure
      ? {
          kind: choice(measure.kind, ["WARNING", "SUSPENSION"] as const),
          start: str(measure.start),
          end: nullable(measure.end),
          revokedAt: nullable(measure.revokedAt),
          reason: nullable(measure.revokeReason),
        }
      : null,
  };
}
/** 담당자와 버전은 서버에서 갱신한다. */
export type Review = Awaited<ReturnType<typeof reportDetail>>;
/** 공개 답변과 운영 기록을 구분한 결정 입력이다. */
export type Decision = {
  action: string;
  resolution: string;
  reporterReply: string;
  internalNote: string;
};
/** 검토 시작과 최종 결정을 구분하여 필요한 필드만 제출한다. */
export async function reviewReport(
  user: WebMember,
  item: Review,
  signal: AbortSignal,
  decision?: Decision,
) {
  const path = root + "/" + uuid(item.id) + (decision ? "/resolve" : "/review");
  const body = {
    version: item.version,
    ...(decision
      ? {
          action: choice(decision.action, Object.keys(measures)),
          resolution: decision.resolution.trim(),
          reporterReply: decision.reporterReply.trim(),
          internalNote: decision.internalNote.trim() || null,
        }
      : {}),
  };
  const d = record(
    await memberRequest(user, path, {
      method: "POST",
      body,
      signal,
      expectedStatus: 200,
    }),
  );
  if (d.id !== item.id || d.status !== (decision ? "RESOLVED" : "REVIEWING"))
    throw invalidResponse(200);
  return {
    ...item,
    version: integer(d.version),
    mine: true,
    status: choice(d.status, ["RESOLVED", "REVIEWING"] as const),
  };
}
/** 이 신고에 따른 정지만 해제한다. */
export function revoke(
  user: WebMember,
  id: string,
  reason: string,
  signal: AbortSignal,
) {
  return memberRequest(user, root + "/" + uuid(id) + "/revoke", {
    method: "POST",
    body: { reason: reason.trim() },
    signal,
    expectedStatus: 204,
  });
}
