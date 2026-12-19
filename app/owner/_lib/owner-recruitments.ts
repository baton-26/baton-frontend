import "server-only";
import { allRecruitments, ownerView } from "@/app/jobs/_lib/recruitment-store";
import { recruitmentAccess } from "./academy-store";

/** 원장 미리보기에서 권한을 확인한 학원의 공고만 반환한다. */
export async function ownerRecruitments(
  access: Awaited<ReturnType<typeof recruitmentAccess>>,
) {
  const { records, seeds } = await allRecruitments();
  const selected = access.workspace.selectedId;
  const examples = seeds.map((seed) => records[seed.id] ?? seed);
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
