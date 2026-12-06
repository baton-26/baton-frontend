import "server-only";
import { join } from "node:path";
import {
  latestRevision,
  updateRevision,
} from "@/app/owner/_lib/revision-store";
import { OWNER_EXAMPLES } from "@/components/job-conditions";
import { publicNumber } from "@/components/job-identifiers";
import { postingAcademyId } from "@/components/owner/academy-types";
import type { OwnerRecruitment } from "@/components/recruitment";
import { boardPreviewRoot, pausedNumbers } from "./preview-store";

/** 소유 범위와 마지막 명시적인 저장 요청은 서버에만 남긴다. */
export type StoredRecruitment = OwnerRecruitment & {
  scope: string;
  lastRequest: string;
};
/** 공고 변경 하나를 원자적으로 반영하는 시연 DB다. */
type RecruitmentCatalog = {
  revision: number;
  records: Record<string, StoredRecruitment>;
};
const directory = join(boardPreviewRoot, "recruitment");
const initial: RecruitmentCatalog = { revision: 0, records: {} };

/** 두 기존 공고의 번호와 이전 중지 상태를 유지한다. 추천 수와 결과 요청은 서버 예시값이다. */
export async function recruitmentExamples(): Promise<StoredRecruitment[]> {
  const paused = await pausedNumbers();
  return Object.entries(OWNER_EXAMPLES).map(([id, example]) => ({
    ...example,
    id,
    academyId: postingAcademyId(id),
    state: paused.has(publicNumber(id)) ? "paused" : "open",
    version: 0,
    ongoing: id === "job-101" ? 5 : 0,
    ...(id === "job-101" ? { result: { teacher: "TC-482510" } } : {}),
    scope: "example",
    lastRequest: "",
  }));
}

/** 예시와 실제로 저장한 변경을 같은 ID 기준으로 결합한다. */
export async function allRecruitments() {
  const [catalog, seeds] = await Promise.all([
    latestRevision(directory, initial),
    recruitmentExamples(),
  ]);
  return { records: catalog.records, seeds };
}

/** 소유자용 응답에서 서버 내부 식별자를 제거한다. */
export function ownerView(stored: StoredRecruitment): OwnerRecruitment {
  const { id, academyId, job, state, version, publishedAt, ongoing, result } =
    stored;
  return { id, academyId, job, state, version, publishedAt, ongoing, result };
}

/** 요청과 버전 검사를 파일 반영과 함께 수행한다. */
export function saveCatalog(
  update: (catalog: RecruitmentCatalog) => RecruitmentCatalog,
) {
  return updateRevision(directory, initial, update);
}
