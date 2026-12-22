import "server-only";
import {
  containsIdentifyingText,
  contactError,
} from "@/app/_lib/identifying-text";
import { AUDIENCES, DUTIES, LESSONS, SUBJECTS } from "@/components/job-options";
import {
  academyMunicipalities,
  DURATIONS,
  FLEXIBILITY,
  PAY_UNITS,
  SAMPLE_PROFILE,
  type InstructorProfile,
  type ProfileErrors,
} from "@/components/instructor/profile";
import { readSubjectName } from "@/components/subject-name";
import { timeErrors, WEEKDAYS } from "@/components/weekly-hours";
import {
  readPreferredRegions,
  resolveWorkRegion,
} from "@/components/work-regions";

/** 공개되는 세 자유 입력에만 동일한 식별 정보 검사를 적용한다. */
export function profileContactErrors(
  profile: InstructorProfile,
): ProfileErrors {
  const errors: ProfileErrors = {};
  for (const key of ["scope", "scheduleNote", "otherSubjectName"] as const)
    if (containsIdentifyingText(profile[key])) errors[key] = contactError;
  return errors;
}

/** 제출한 값에서 흔들리지 않는 도메인 필드만 읽는다. 비공개 학원은 이름 조회 없이 처리한다. */
export function checkProfile(raw: InstructorProfile) {
  const value = structuredClone(SAMPLE_PROFILE);
  const errors: ProfileErrors = {};
  for (const key of [
    "scope",
    "scheduleNote",
    "years",
    "months",
    "duration",
    "startDate",
    "endDate",
    "otherSubjectName",
    "lesson",
    "payUnit",
    "payMin",
  ] as const) {
    if (typeof raw?.[key] !== "string") throw new Error("잘못된 입력");
    value[key] = raw[key].trim();
  }
  value.startFlexible = raw.startFlexible === true;
  const seen = new Set<string>();
  value.teaching = raw.teaching.map((row, i) => {
    const field = "teaching." + i;
    if (!SUBJECTS.includes(row.subject) || seen.has(row.subject))
      errors[field + ".subject"] = "중복되지 않는 과목을 선택해 주세요.";
    seen.add(row.subject);
    const grades = AUDIENCES.filter((grade) => row.grades.includes(grade));
    if (
      !grades.length ||
      row.grades.some((grade) => !AUDIENCES.includes(grade))
    )
      errors[field + ".grades"] =
        "이 과목의 담당 대상을 하나 이상 선택해 주세요.";
    return { id: "subject-" + i, subject: row.subject, grades };
  });
  if (!value.teaching.length)
    errors.teaching = "과목을 하나 이상 추가해 주세요.";
  if (!seen.has("기타")) value.otherSubjectName = "";
  else if (!value.otherSubjectName)
    errors.otherSubjectName = "기타 과목명을 입력해 주세요.";
  else if (
    readSubjectName(value.otherSubjectName).text !== value.otherSubjectName
  )
    errors.otherSubjectName = "기타 과목명은 한 줄, 20자 이내로 입력해 주세요.";
  if (
    !/^\d{1,2}$/.test(value.years) ||
    Number(value.years) > 40 ||
    !/^\d{1,2}$/.test(value.months) ||
    Number(value.months) > 11
  )
    errors.experience = "경력 연수와 개월을 확인해 주세요.";
  const { paths, legacy } = readPreferredRegions(raw.regions);
  value.regions = [...paths, ...legacy];
  if (
    !value.regions.length ||
    legacy.some((path) => !resolveWorkRegion(path).former)
  )
    errors.regions =
      "희망 근무 지역을 한 곳 이상 선택하고 이전 지역을 확인해 주세요.";
  value.days = WEEKDAYS.filter((day) => raw.days.includes(day));
  if (!value.days.length)
    errors.days = "가능한 요일을 하나 이상 선택해 주세요.";
  value.dayTimes = Object.fromEntries(
    value.days.map((day) => {
      const start = raw.dayTimes?.[day]?.start ?? "";
      const end = raw.dayTimes?.[day]?.end ?? "";
      if (
        ![start, end].every(
          (t) => typeof t === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t),
        )
      )
        errors["time-" + day] = "시작 시간과 종료 시간을 확인해 주세요.";
      return [day, { start, end }];
    }),
  );
  Object.assign(errors, timeErrors(value.days, value.dayTimes));
  if (![...LESSONS, "협의 가능"].includes(value.lesson))
    errors.lesson = "수업 형태를 선택해 주세요.";
  if (!DURATIONS.includes(value.duration))
    errors.duration = "희망 기간을 선택해 주세요.";
  if (value.duration !== "단기") value.endDate = "";
  if (!value.startFlexible && !validDate(value.startDate))
    errors.startDate = "시작 가능일을 선택하거나 협의 가능을 체크해 주세요.";
  if (value.startFlexible && !validDate(value.startDate)) value.startDate = "";
  if (
    value.endDate &&
    (!validDate(value.endDate) ||
      (!value.startFlexible && value.endDate < value.startDate))
  )
    errors.endDate = "시작 가능일과 같거나 늦은 종료 가능일을 선택해 주세요.";
  if (!PAY_UNITS.includes(value.payUnit))
    errors.payUnit = "급여 단위를 선택해 주세요.";
  if (
    !/^\d+(?:\.\d{1,2})?$/.test(value.payMin) ||
    !Number.isFinite(Number(value.payMin)) ||
    Number(value.payMin) <= 0
  )
    errors.payMin = "희망 최소 급여를 0보다 크게 입력해 주세요.";
  value.duties = DUTIES.filter((duty) => raw.duties.includes(duty));
  if (value.duties.includes("수업 외 업무 없음") && value.duties.length > 1)
    errors.duties = "수업 외 업무 없음은 단독으로 선택해 주세요.";
  for (const key of FLEXIBILITY) {
    const choice = raw.flexibility?.[key];
    if (choice !== "필수" && choice !== "협의 가능")
      errors.flexibility = "다섯 조건의 협의 여부를 확인해 주세요.";
    else value.flexibility[key] = choice;
  }
  value.excluded = checkedExclusions(raw.excluded, errors);
  return { value, errors: { ...errors, ...profileContactErrors(value) } };
}

/** 본인이 입력한 이름과 시·군만 비교하며 실제 학원이나 가입 여부는 조회하지 않는다. */
export function checkedExclusions(
  rows: InstructorProfile["excluded"],
  errors: ProfileErrors,
) {
  const seen = new Set<string>();
  return rows.map((school, i) => {
    const name = school.name.trim();
    const phone = school.phone.trim();
    const municipality = school.municipality ?? "";
    const field = "excluded." + i;
    const normalized = name
      .normalize("NFC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, "")
      .replace(/(학원|교습소)$/, "");
    if (!normalized || name.length > 120)
      errors[field + ".name"] = "학원 이름을 입력해 주세요.";
    if (!academyMunicipalities.includes(municipality)) {
      errors[field + ".municipality"] = "학원 소재 시·군·구를 선택해 주세요.";
    } else if (normalized) {
      const key = municipality + ":" + normalized;
      if (seen.has(key))
        errors[field + ".name"] =
          "같은 지역과 이름의 학원을 이미 목록에 입력했어요.";
      seen.add(key);
    }
    if (
      phone &&
      (phone.length > 30 ||
        !/^[0-9 ()-]+$/.test(phone) ||
        !/^\d{8,11}$/.test(phone.replace(/\D/g, "")))
    )
      errors[field + ".phone"] = "전화번호를 확인해 주세요.";
    return { id: "school-" + i, name, municipality, phone };
  });
}

/** 달력에 실제로 있는 연·월·일인지 확인한다. */
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(+date) && date.toISOString().startsWith(value + "T");
}
