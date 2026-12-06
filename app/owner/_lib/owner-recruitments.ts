import "server-only";
import { allRecruitments, ownerView } from "@/app/jobs/_lib/recruitment-store";
import { recruitmentAccess } from "./academy-store";

/** 시연 원장과 현재 학원의 공고만 반환한다. 게스트에게는 공유 예시의 사적인 수정 내용을 전송하지 않는다. */
export async function ownerRecruitments(
  access: Awaited<ReturnType<typeof recruitmentAccess>>,
) {
  const { records, seeds } = await allRecruitments();
  const selected = access.workspace.selectedId;
  const examples = seeds.map(
    (seed) => (access.signedOwner ? records[seed.id] : undefined) ?? seed,
  );
  const personal = Object.values(records).filter(
    (row) => row.scope === access.key,
  );
  return {
    jobs: [...personal, ...examples]
      .filter((row) => row.academyId === selected)
      .map(ownerView),
    now: Date.now(),
  };
}
