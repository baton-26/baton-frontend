import { useSyncExternalStore } from "react";
import { subscribePreview } from "./preview-storage";
import { GRADES, LESSONS, SUBJECTS } from "./condition-controls";
import {
  PUBLISHED_KEY,
  OWNER_EXAMPLES,
  readStoredJob,
  type JobConditions,
} from "./job-conditions";
import { isOwnerJobId, publicNumber } from "./job-identifiers";
import { resolveWorkRegion } from "./work-regions";
import { WEEKDAYS, type DayTimes } from "./weekly-hours";

/** 익명 목록과 상세가 읽을 수 있는 공개 항목 전체다. */
export type PublicJob = {
  id: string;
  subjects: string[];
  grades: string[];
  lesson: string;
  region: string;
  days: string[];
  dayTimes: DayTimes;
  pay: string;
  experience: string;
  starts: string;
  ends: string;
  deadline: string;
  posted: string;
};

const payUnits = new Map([
  ["월급", "월"],
  ["시급", "시급"],
  ["회당", "회당"],
]);
const verifiedSubjects = [
  "로봇 코딩",
  "코딩",
  "피아노",
  "미술",
  "음악",
  "중국어",
  "일본어",
  "영어 회화",
];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const koreaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });

/** 서비스 지역의 달력 날짜를 기준으로 모집 마감일 당일까지 공개한다. */
export function todayInKorea() {
  return koreaDate.format(new Date());
}

/** 구조화된 학년·과목·수업 형태만으로 제목을 조합한다. */
export function publicTitle(job: PublicJob) {
  const levels = new Set(job.grades.map((grade) => grade[0] + "등"));
  const lesson =
    job.lesson === "정규 강의"
      ? "정규"
      : job.lesson === "파트 강의"
        ? "파트"
        : job.lesson;
  return [
    Array.from(levels).join("·"),
    job.subjects.join("·"),
    lesson,
    "강사",
  ].join(" ");
}

/** 저장된 원장 입력에서 공개를 허용한 값만 새 객체에 복사한다. 임의 텍스트는 반환하지 않는다. */
function publicConditions(
  id: string,
  job: JobConditions,
  posted: string,
): PublicJob | null {
  const region = resolveWorkRegion(job.region).full;
  const grades = GRADES.filter((grade) => job.grades.includes(grade));
  const custom = job.otherSubjectName.trim();
  const subjects = SUBJECTS.filter((subject) =>
    job.subjects.includes(subject),
  ).map((subject) =>
    subject === "기타" && verifiedSubjects.includes(custom) ? custom : subject,
  );
  const days = WEEKDAYS.filter((day) => job.days.includes(day));
  const dayTimes: DayTimes = {};
  for (const day of days) {
    const range = job.dayTimes[day];
    if (
      !range ||
      !timePattern.test(range.start) ||
      !timePattern.test(range.end) ||
      range.start >= range.end
    )
      return null;
    dayTimes[day] = { start: range.start, end: range.end };
  }
  const min = Number(job.payMin),
    max = Number(job.payMax);
  const payUnit = payUnits.get(job.payUnit);
  if (
    !region ||
    !grades.length ||
    !subjects.length ||
    !days.length ||
    !LESSONS.includes(job.lesson) ||
    !datePattern.test(job.deadline) ||
    !payUnit ||
    !Number.isFinite(min) ||
    !Number.isFinite(max) ||
    min <= 0 ||
    max < min
  )
    return null;
  const experience = /^(경력 무관|신입 가능|[0-9]{1,2}년 이상)$/.test(
    job.experience,
  )
    ? job.experience
    : "경력 무관";
  return {
    id,
    grades,
    subjects,
    lesson: job.lesson,
    region,
    days,
    dayTimes,
    pay: `${payUnit} ${min}–${max}만 원`,
    experience,
    starts:
      !job.startFlexible && datePattern.test(job.startDate)
        ? job.startDate
        : "협의 가능",
    ends:
      job.duration === "단기 근무" && datePattern.test(job.endDate)
        ? job.endDate
        : "",
    deadline: job.deadline,
    posted,
  };
}

/** 전달본의 여섯 예시를 실제 공고와 같은 필드 및 마감 규칙으로 제공한다. */
function sample(
  id: string,
  subject: string,
  grades: string[],
  region: string,
  lesson: string,
  pay: string,
  schedule: [string, string, string][],
  deadline: string,
  posted: string,
): PublicJob {
  return {
    id,
    subjects: [subject],
    grades,
    region: "경상북도 " + region,
    lesson,
    pay,
    days: schedule.map(([day]) => day),
    dayTimes: Object.fromEntries(
      schedule.map(([day, start, end]) => [day, { start, end }]),
    ),
    starts: "협의 가능",
    ends: "",
    experience: "경력 무관",
    deadline,
    posted: new Date(posted + "T00:00:00+09:00").toISOString(),
  };
}
const examples = [
  ...Object.entries(OWNER_EXAMPLES).flatMap(
    ([ownerId, { job, publishedAt }]) => {
      const row = publicConditions(publicNumber(ownerId), job, publishedAt);
      return row ? [row] : [];
    },
  ),
  sample(
    "BT-1046",
    "과학",
    ["중3", "고1"],
    "구미시 형곡동",
    "특강",
    "회당 8–10만 원",
    [
      ["토", "10:00", "13:00"],
      ["일", "13:00", "16:00"],
    ],
    "2026-12-06",
    "2026-12-02",
  ),
  sample(
    "BT-1045",
    "국어",
    ["고1", "고2"],
    "칠곡군 왜관읍",
    "정규 강의",
    "월 250–300만 원",
    [
      ["월", "17:00", "21:00"],
      ["화", "17:00", "21:00"],
      ["목", "16:00", "20:00"],
    ],
    "2026-12-16",
    "2026-12-01",
  ),
  sample(
    "BT-1044",
    "논술",
    ["초5", "초6"],
    "구미시 인동동",
    "파트 강의",
    "시급 3–3.5만 원",
    [
      ["수", "15:00", "18:00"],
      ["토", "10:00", "13:00"],
    ],
    "2026-12-11",
    "2026-11-30",
  ),
  sample(
    "BT-1043",
    "수학",
    ["고1", "고2"],
    "칠곡군 북삼읍",
    "대체 강의",
    "회당 10–12만 원",
    [
      ["금", "18:00", "21:00"],
      ["토", "10:00", "13:00"],
    ],
    "2026-12-20",
    "2026-11-29",
  ),
];

/** 저장소에서 모집을 시작한 공고 키만 찾는다. 초안 키는 조회 대상에서 제외한다. */
function publishedOwnerIds() {
  const ids = new Set(["job-101", "job-102"]);
  const prefix = PUBLISHED_KEY + ":";
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) {
      const id = key.slice(prefix.length);
      if (isOwnerJobId(id)) ids.add(id);
    }
  }
  return [...ids];
}

/** 원장 대시보드에 기존 예시와 새로 등록한 모든 공고를 연결한다. */
export function useOwnerJobIds() {
  const ids = useSyncExternalStore(
    subscribePreview,
    () => {
      try {
        return publishedOwnerIds().join(",");
      } catch {
        return "job-101,job-102";
      }
    },
    () => "job-101,job-102",
  );
  return ids.split(",");
}

/** 실제 API 연결 전의 브라우저 조회 경계다. 익명 페이지에는 공개 응답만 넘긴다. */
function readPublicSnapshot() {
  try {
    const rows = new Map(examples.map((job) => [job.id, job]));
    for (const ownerId of publishedOwnerIds()) {
      const id = publicNumber(ownerId);
      if (localStorage.getItem("baton:job-paused:" + ownerId) === "true") {
        rows.delete(id);
        continue;
      }
      const raw = localStorage.getItem(PUBLISHED_KEY + ":" + ownerId);
      if (!raw) continue;
      const originalDate = rows.get(id)?.posted ?? "";
      rows.delete(id);
      const { publishedAt } = JSON.parse(raw);
      const posted =
        typeof publishedAt === "string" &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(publishedAt)
          ? publishedAt
          : originalDate;
      const publicJob = publicConditions(id, readStoredJob(raw), posted);
      if (publicJob) rows.set(id, publicJob);
    }
    const today = todayInKorea();
    return JSON.stringify({
      today,
      jobs: [...rows.values()].filter((job) => job.deadline >= today),
    });
  } catch {
    return "";
  }
}

/** 다른 탭의 모집 중지와 한국 시간 자정의 마감도 열려 있는 화면에 반영한다. */
function subscribePublic(onChange: () => void) {
  const unsubscribe = subscribePreview(onChange);
  let timer: ReturnType<typeof setTimeout>;
  /** 다음 한국 자정에 한 번 갱신하고 다음 만료 시각을 예약한다. */
  function scheduleMidnight() {
    const midnight =
      Date.parse(todayInKorea() + "T00:00:00+09:00") + 86_400_000;
    timer = setTimeout(
      () => {
        onChange();
        scheduleMidnight();
      },
      Math.max(1, midnight - Date.now()),
    );
  }
  scheduleMidnight();
  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}

/** 목록과 직접 열기 모두 같은 공개 가능 공고 집합을 사용한다. */
export function usePublicJobs() {
  const raw = useSyncExternalStore(
    subscribePublic,
    readPublicSnapshot,
    () => null,
  );
  const result: { today: string; jobs: PublicJob[] } | null = raw
    ? JSON.parse(raw)
    : null;
  return { result, failed: raw === "" };
}
