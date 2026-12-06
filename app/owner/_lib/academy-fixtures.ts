import "server-only";
import {
  mainAcademyId,
  pendingExampleId,
  type Academy,
  type AcademyWorkspace,
} from "@/components/owner/academy-types";

/** Figma에 표시된 학원별 예시 기본 정보와 첫 제출 내역을 만든다. */
function example(
  id: string,
  label: string,
  name: string,
  region: string,
  address: string,
  index: number,
): Academy {
  const pending = id === pendingExampleId;
  return {
    id,
    label,
    name,
    region,
    address,
    version: 0,
    basicSaved: false,
    registration: index === 0 ? "000-00-00000" : "000-00-0000" + index,
    phone: "010-0000-000" + (index + 1),
    status: pending ? "pending" : "approved",
    submissions: [
      {
        requestId: "example-" + id,
        submittedAt: "2026-11-28T00:00:00Z",
        files: [
          {
            name:
              (id === mainAcademyId ? "사업자등록증" : label + "_인증자료") +
              ".pdf",
            size: 1024,
          },
        ],
      },
    ],
  };
}

export const pendingAcademy = example(
  pendingExampleId,
  "인동별관",
  "인동별관",
  "경상북도 구미시 인동동",
  "인동 예시로 12",
  3,
);
export const initialWorkspace: AcademyWorkspace = {
  revision: 0,
  selectedId: mainAcademyId,
  academies: [
    example(
      mainAcademyId,
      "본원",
      "한길학원",
      "경상북도 구미시 인동동",
      "인동중앙로 32, 3층",
      0,
    ),
    example(
      "second",
      "2호점",
      "한길학원 2호점",
      "경상북도 구미시 형곡동",
      "형곡 예시로 2",
      1,
    ),
    example(
      "third",
      "3호점",
      "한길학원 3호점",
      "경상북도 칠곡군 석적읍",
      "석적 예시로 3",
      2,
    ),
  ],
};
