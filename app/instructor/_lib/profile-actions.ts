"use server";

import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { revalidatePath } from "next/cache";
import type {
  InstructorProfile,
  ProfileErrors,
} from "@/components/instructor/profile";
import { ChangeReviewRequired } from "@/app/matches/_lib/condition-changes";
import { instructorWorkspace, storeProfile } from "./profile-store";
import { checkProfile, checkedExclusions } from "./profile-validation";

/** 제외 목록만 저장할 때에는 편집 중인 다른 조건을 보내거나 저장하지 않는다. */
export async function saveExcludedSchools(
  rows: InstructorProfile["excluded"],
  revision: number,
  context: string,
) {
  const current = await instructorWorkspace();
  if (!current || current.context !== context)
    return { kind: "denied" } as const;
  if (current.revision !== revision) return { kind: "conflict" } as const;
  const errors: ProfileErrors = {};
  const excluded = checkedExclusions(rows, errors);
  if (Object.keys(errors).length) return { kind: "invalid", errors } as const;
  const result = await storeProfile(
    { ...current.profile, excluded },
    revision,
    context,
  );
  if (result.kind === "saved") revalidatePath("/instructor/profile");
  return result;
}

/** 강사의 저장 동작으로만 실행하고, 오류 시 편집 중인 값과 기존 저장본을 보존한다. */
export async function saveInstructorProfile(
  raw: InstructorProfile,
  revision: number,
  context: string,
  confirmation?: string,
) {
  try {
    if ((await currentBoardSession()).role !== "instructor")
      return { kind: "denied" } as const;
    const { value, errors } = checkProfile(raw);
    if (Object.keys(errors).length) return { kind: "invalid", errors } as const;
    const result = await storeProfile(value, revision, context, confirmation);
    if (result.kind === "saved") {
      revalidatePath("/instructor/profile");
      revalidatePath("/instructor");
      revalidatePath("/matches", "layout");
      revalidatePath("/owner", "layout");
      revalidatePath("/proposals");
    }
    return result;
  } catch (error) {
    if (error instanceof ChangeReviewRequired)
      return { kind: "review", review: error.review } as const;
    const errors: ProfileErrors = {
      form: "저장하지 못했어요. 입력한 내용을 확인하고 다시 시도해 주세요.",
    };
    return { kind: "invalid", errors } as const;
  }
}
