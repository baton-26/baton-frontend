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
  const details = {
    label,
    name,
    region,
    address,
    representative: "김하늘",
    openedOn: "2021-03-02",
    registration: "000-00-0000" + index,
    phone: "010-0000-000" + (index + 1),
  };
  return {
    ...details,
    id,
    version: 0,
    basicSaved: false,
    status: pending ? "pending" : "approved",
    submissions: [
      {
        requestId: "example-" + id,
        submittedAt: "2026-11-28T00:00:00Z",
        details,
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
    pendingAcademy,
  ],
};
