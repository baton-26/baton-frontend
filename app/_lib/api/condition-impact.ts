import { memberRequest, type WebMember } from "./session";
import { array, choice, integer, nullable, record, uuid } from "./member-data";
import { readJob, type Job, type JobDetails } from "./jobs";
import { type Profile, type ProfileInput } from "./instructor-profile";
import { invalidResponse } from "./problem";
import { deadline, matchNumber } from "./recommendations";
const outcomes = {
  RECONFIRM: "재응답",
  END: "추천 종료",
  KEEP: "면접 유지",
  CANCEL: "면접 취소",
};
/** 사용자가 확인할 건수·익명 번호·예상 기한과 같은 요청에서 발급한 확인값이다. */
export function readImpact(user: WebMember, value: unknown) {
  const d = record(value);
  const totals = {
    RECONFIRM: integer(d.reconfirm),
    END: integer(d.end),
    KEEP: integer(d.keep),
    CANCEL: integer(d.cancel),
  };
  const targets = array(d.targets, (v) => {
    const r = record(v),
      action = choice(r.action, [
        "RECONFIRM",
        "END",
        "KEEP",
        "CANCEL",
      ] as const),
      expires = nullable(r.expiresAt);
    return {
      action,
      text: [
        matchNumber(user, integer(r.matchNo)),
        outcomes[action],
        expires && deadline(expires),
      ]
        .filter(Boolean)
        .join(" · "),
    };
  });
  for (const [key, n] of Object.entries(totals))
    if (targets.filter((x) => x.action === key).length !== n)
      throw invalidResponse(200);
  return {
    confirmation: uuid(d.confirmation),
    targets,
    counts: Object.entries(outcomes)
      .map(([k, v]) => v + " " + totals[k as keyof typeof totals] + "건")
      .join(" · "),
  };
}
/** 비교한 양식과 저장할 본문을 한 쌍으로 관리한다. */
export type Impact = ReturnType<typeof readImpact>;
/** 변경 영향은 최신 원본 버전을 보낸 버튼 동작에서만 조회한다. */
export async function previewJob(
  user: WebMember,
  job: Job,
  details: JobDetails,
  signal: AbortSignal,
) {
  const body = { rowVersion: job.rowVersion, details },
    path = "/job-requests/" + uuid(job.id) + "/conditions";
  const d = record(
    await memberRequest(user, path + "/preview", {
      method: "POST",
      signal,
      expectedStatus: 200,
      body,
    }),
  );
  if (
    d.rowVersion !== job.rowVersion ||
    d.conditionVersion !== job.conditionVersion
  )
    throw invalidResponse(200);
  return { body, impact: readImpact(user, d.impact) };
}
/** 공고의 조건 전용 경로에 미리 본 원본과 확인값을 한 번 전달한다. */
export async function applyJob(
  user: WebMember,
  job: Job,
  preview: Awaited<ReturnType<typeof previewJob>>,
  signal: AbortSignal,
) {
  return readJob(
    await memberRequest(user, "/job-requests/" + uuid(job.id) + "/conditions", {
      signal,
      method: "PUT",
      body: { ...preview.body, confirmation: preview.impact.confirmation },
      expectedStatus: 200,
    }),
    job.id,
  );
}
/** 프로필의 조건 버전과 최종 수정 시각을 둘 다 비교한다. */
export async function previewProfile(
  user: WebMember,
  profile: Profile,
  input: ProfileInput,
  signal: AbortSignal,
) {
  const { conditionVersion, updatedAt } = profile;
  const d = record(
    await memberRequest(user, "/instructors/me/profile/preview", {
      method: "POST",
      body: { conditionVersion, updatedAt, ...input },
      signal,
      expectedStatus: 200,
    }),
  );
  if (d.updatedAt !== updatedAt || d.conditionVersion !== conditionVersion)
    throw invalidResponse(200);
  return { input, impact: readImpact(user, d.impact) };
}
