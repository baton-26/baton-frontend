import "server-only";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import type { NoticeState } from "@/app/notifications/_lib/member-state";
import type { ScheduleDelivery } from "@/app/notifications/_lib/schedule-delivery";
import type { MatchRound } from "@/app/matches/_lib/condition-round";
import type { InstructorProfile } from "@/components/instructor/profile";
import { join } from "node:path";
import {
  latestRevision,
  updateRevision,
} from "@/app/owner/_lib/revision-store";
import { OWNER_EXAMPLES } from "@/components/job-conditions";
import { publicNumber } from "@/components/job-identifiers";
import { postingAcademyId } from "@/components/owner/academy-types";
import type { OwnerRecruitment } from "@/components/recruitment";
import {
  boardPreviewRoot,
  pausedNumbers,
  currentPreview,
} from "./preview-store";

/** 소유 범위와 마지막 명시적인 저장 요청은 서버에만 남긴다. */
export type StoredRecruitment = OwnerRecruitment & {
  scope: string;
  lastRequest: string;
};
/** 공고 변경 하나를 원자적으로 반영하는 시연 DB다. */
export type RecruitmentCatalog = {
  rounds?: Record<string, MatchRound>;
  noticeStates?: Record<string, NoticeState>;
  scheduleDeliveries?: ScheduleDelivery[];
  profiles?: Record<string, { revision: number; profile: InstructorProfile }>;
  revision: number;
  records: Record<string, StoredRecruitment>;
};
const directory = join(boardPreviewRoot, "recruitment");
const initial: RecruitmentCatalog = { revision: 0, records: {} };

/** 회원의 비공개 자료와 추천 회차를 같은 버전에서 읽어 부분 반영을 피한다. */
export async function readCatalog() {
  // 개발 서버의 익명 게시판에서는 공개 설정된 공고를 시연하되, 실제 계정과 운영 빌드로는 전달하지 않는다.
  if (process.env.NODE_ENV !== "development" || (await hasWebSessionCookie()))
    return initial;
  return latestRevision(directory, initial);
}

/** 두 기존 공고의 번호와 이전 중지 상태를 유지한다. */
export async function recruitmentExamples(): Promise<StoredRecruitment[]> {
  const paused = await pausedNumbers();
  return Object.entries(OWNER_EXAMPLES).map(([id, example]) => ({
    ...example,
    id,
    academyId: postingAcademyId(id),
    state: paused.has(publicNumber(id)) ? "paused" : "open",
    version: 0,
    ongoing: id === "job-101" ? 5 : 0,
    scope: "example",
    lastRequest: "",
  }));
}

/** 예시와 실제로 저장한 변경을 같은 ID 기준으로 결합한다. */
export async function allRecruitments() {
  const [catalog, seeds] = await Promise.all([
    readCatalog(),
    recruitmentExamples(),
  ]);
  return { records: catalog.records, seeds };
}

/** 소유자용 응답에서 서버 내부 식별자를 제거한다. */
export function ownerView(stored: StoredRecruitment): OwnerRecruitment {
  const { id, academyId, job, state, version, publishedAt, ongoing } = stored;
  return { id, academyId, job, state, version, publishedAt, ongoing };
}

/** 회원 저장 경로를 열지 않고 검증된 개발용 운영자의 명시적인 처리만 같은 버전에 반영한다. */
export async function saveOperatorCatalog(
  update: (catalog: RecruitmentCatalog, operator: string) => RecruitmentCatalog,
) {
  const session = await currentPreview();
  if (session.role !== "operator")
    throw new Error("운영 권한을 확인해 주세요.");
  return updateRevision(directory, initial, (catalog) =>
    update(catalog, session.accountId),
  );
}
/** 요청과 버전 검사를 파일 반영과 함께 수행한다. */
export async function saveCatalog(
  update: (catalog: RecruitmentCatalog) => RecruitmentCatalog,
) {
  const { role } = await currentPreview();
  if (role !== "owner" && role !== "instructor")
    throw new Error("미리보기 세션을 확인해 주세요.");
  return updateRevision(directory, initial, update);
}
