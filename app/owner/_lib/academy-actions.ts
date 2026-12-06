"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { resolveWorkRegion } from "@/components/work-regions";
import {
  emptyAcademy,
  pendingExampleId,
  verificationFileError,
  type Academy,
  type AcademyApplication,
  type AcademyDetails,
  type AcademyErrors,
  type AcademyWorkspace,
  type AcademyResult,
  type Submission,
} from "@/components/owner/academy-types";
import { pendingAcademy } from "./academy-fixtures";
import {
  changeWorkspace,
  ownerWorkspace,
  AcademyValidation,
} from "./academy-store";

/** 최신 목록과 필드 오류를 같은 형식으로 돌려준다. */
async function commit(
  update: (before: AcademyWorkspace) => AcademyWorkspace,
): Promise<AcademyResult> {
  try {
    const workspace = await changeWorkspace(update);
    revalidatePath("/owner", "layout");
    return { ok: true, workspace };
  } catch (error) {
    if (error instanceof AcademyValidation)
      return { ok: false, errors: error.errors };
    return {
      ok: false,
      errors: {
        form: "저장하지 못했어요. 입력한 내용으로 다시 시도해 주세요.",
      },
    };
  }
}

/** 소유한 현재 학원의 최신 버전으로 작업 중인지 검사한다. */
function current(before: AcademyWorkspace, id: string, version: number) {
  const academy = before.academies.find((item) => item.id === id);
  if (!academy || before.selectedId !== id || academy.version !== version)
    throw new AcademyValidation({
      form: "학원 정보가 변경됐어요. 현재 학원과 최신 정보를 확인해 주세요.",
    });
  return academy;
}

/** 기본 정보의 빈 값과 서비스 지역, 확인 체크를 서버에서도 검증한다. */
function basic(
  input: AcademyDetails,
  consent: boolean,
  requireRegion: boolean,
): AcademyDetails {
  const errors: AcademyErrors = {};
  const fields = { ...emptyAcademy };
  for (const key of Object.keys(fields) as (keyof AcademyDetails)[]) {
    fields[key] = typeof input?.[key] === "string" ? input[key].trim() : "";
  }
  if (!fields.name) errors.name = "학원명을 입력해 주세요.";
  if (!fields.registration)
    errors.registration = "사업자등록번호를 입력해 주세요.";
  const region = resolveWorkRegion(fields.region).full;
  if ((requireRegion || fields.region) && !region)
    errors.region = "학원 소재 읍·면·동을 선택해 주세요.";
  if (!fields.address) errors.address = "상세 주소를 입력해 주세요.";
  if (!fields.phone) errors.phone = "담당자 연락처를 입력해 주세요.";
  if (consent !== true)
    errors.consent = "입력한 정보가 사실임을 확인해 주세요.";
  if (Object.keys(errors).length) throw new AcademyValidation(errors);
  return { ...fields, region: region || "" };
}

/** 신청서마다 서류 형식과 용량을 검사하고 서버 시각으로 제출 회차를 남긴다. */
function submission(
  application: Pick<AcademyApplication, "files" | "requestId">,
): Submission {
  if (!/^[a-f0-9]{32}$/.test(application.requestId))
    throw new AcademyValidation({ form: "다시 제출해 주세요." });
  if (!Array.isArray(application.files) || !application.files.length)
    throw new AcademyValidation({ documents: "인증 서류를 선택해 주세요." });
  for (const file of application.files) {
    const issue = verificationFileError(file);
    if (issue) throw new AcademyValidation({ documents: issue });
  }
  return {
    requestId: application.requestId,
    submittedAt: new Date().toISOString(),
    files: application.files.map(({ name, size }) => ({ name, size })),
  };
}

/** 기존 목록에서 한 학원만 갱신한다. */
function replace(before: AcademyWorkspace, next: Academy) {
  return {
    ...before,
    academies: before.academies.map((item) =>
      item.id === next.id ? next : item,
    ),
  };
}

/** 현재 원장의 학원만 전환한다. S55의 인증 대기 예시는 직접 선택했을 때 등록한다. */
export async function selectAcademy(id: string) {
  return commit((before) => {
    if (before.selectedId === id) return before;
    let academies = before.academies;
    if (id === pendingExampleId && !academies.some((a) => a.id === id))
      academies = [...academies, pendingAcademy];
    if (!academies.some((a) => a.id === id))
      throw new AcademyValidation({ form: "선택할 수 없는 학원이에요." });
    return { ...before, selectedId: id, academies };
  });
}

/** 새 학원의 인증을 신청한다. 동일 요청의 재시도는 새 학원이나 회차를 만들지 않는다. */
export async function applyForAcademy(application: AcademyApplication) {
  return commit((before) => {
    const details = basic(application.details, application.consent, true);
    const round = submission(application);
    if (
      before.academies.some((a) =>
        a.submissions.some((s) => s.requestId === round.requestId),
      )
    )
      return before;
    const academy: Academy = {
      ...details,
      id: randomUUID(),
      label: details.name,
      version: 1,
      basicSaved: true,
      status: "pending",
      submissions: [round],
    };
    return {
      ...before,
      selectedId: academy.id,
      academies: [...before.academies, academy],
    };
  });
}

/** 심사 중인 원본을 보존하고 편집한 학원의 기본 정보만 저장한다. */
export async function saveAcademyDetails(
  id: string,
  version: number,
  values: AcademyDetails,
  consent: boolean,
) {
  return commit((before) => {
    const academy = current(before, id, version);
    if (academy.status === "pending")
      throw new AcademyValidation({ form: "인증 심사가 진행 중이에요." });
    const details = basic(values, consent, false);
    return replace(before, {
      ...academy,
      ...details,
      label: academy.label === academy.name ? details.name : academy.label,
      basicSaved: true,
      version: version + 1,
    });
  });
}

/** 변경·보완 서류를 다음 회차로 추가하고 해당 학원만 인증 대기로 변경한다. */
export async function submitAcademyDocuments(
  id: string,
  version: number,
  application: AcademyApplication,
) {
  return commit((before) => {
    const round = submission(application);
    if (
      before.academies
        .find((a) => a.id === id)
        ?.submissions.some((s) => s.requestId === round.requestId)
    )
      return before;
    const academy = current(before, id, version);
    if (academy.status === "pending")
      throw new AcademyValidation({ form: "이미 심사 중인 신청이에요." });
    const details = basic(application.details, application.consent, false);
    return replace(before, {
      ...academy,
      ...details,
      basicSaved: true,
      status: "pending",
      version: version + 1,
      submissions: [...academy.submissions, round],
    });
  });
}

/** 구버전의 개인 로컬 공고를 재개할 때도 현재 학원의 확정 인증 상태를 조회한다. */
export async function mayResumeRecruitment(academyId: string) {
  const workspace = await ownerWorkspace();
  return (
    workspace.selectedId === academyId &&
    workspace.academies.some(
      (a) => a.id === academyId && a.status === "approved",
    )
  );
}
