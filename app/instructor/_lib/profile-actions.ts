"use server";

import { revalidatePath } from "next/cache";
import type {
  InstructorProfile,
  ProfileErrors,
} from "@/components/instructor/profile";
import { storeProfile } from "./profile-store";
import { checkProfile } from "./profile-validation";

/** 강사의 저장 동작으로만 실행하고, 오류 시 편집 중인 값과 기존 저장본을 보존한다. */
export async function saveInstructorProfile(
  raw: InstructorProfile,
  revision: number,
  context: string,
) {
  try {
    const { value, errors } = checkProfile(raw);
    if (Object.keys(errors).length) return { kind: "invalid", errors } as const;
    const result = await storeProfile(value, revision, context);
    if (result.kind === "saved") {
      revalidatePath("/instructor/profile");
      revalidatePath("/instructor");
    }
    return result;
  } catch {
    const errors: ProfileErrors = {
      form: "저장하지 못했어요. 입력한 내용을 확인하고 다시 시도해 주세요.",
    };
    return { kind: "invalid", errors } as const;
  }
}
