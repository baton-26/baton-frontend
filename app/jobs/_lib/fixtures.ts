import "server-only";
import type { BoardSummary, TeachingConditions } from "./board-types";

/** 게시 선택·모집 상태·게시 시각을 서버에서 확인하기 위한 예시 레코드다. */
type Listing = Omit<BoardSummary, "daysLeft"> & {
  listed: boolean;
  state: "draft" | "open" | "paused" | "closed";
  closesIn: number;
  postedAgo: number;
};

/** 시안의 기준일을 서버 기동일로 옮긴다. 같은 실행 중 새로고침해도 마감이 연장되지 않는다. */
const dayMs = 86_400_000;
const seoulOffset = 9 * 3_600_000;

/** 모집일과 게시일을 한국 날짜 경계로 비교한다. */
function seoulDay(time: number) {
  return Math.floor((time + seoulOffset) / dayMs);
}

/** 비회원용 예시 원본에는 시·군보다 상세한 조건이 들어가지 않는다. */
function listed(
  id: string,
  city: string,
  subject: string,
  lesson: string,
  pay: string,
  closesIn: number,
  postedAgo: number,
): Listing {
  return {
    id,
    city,
    subjects: [subject],
    lesson,
    pay,
    closesIn,
    postedAgo,
    listed: true,
    state: "open",
  };
}

const rows: Listing[] = [
  listed("BT-1048", "구미시", "수학", "정규 강의", "월 220–250만 원", 9, 0),
  listed("BT-1047", "칠곡군", "영어", "파트 강의", "시급 2.5–3만 원", 4, 1),
  listed("BT-1046", "구미시", "과학", "특강", "회당 8–10만 원", 2, 2),
  listed("BT-1045", "칠곡군", "국어", "정규 강의", "월 250–300만 원", 12, 3),
  listed("BT-1044", "구미시", "논술", "파트 강의", "시급 3–3.5만 원", 7, 4),
  listed("BT-1043", "칠곡군", "수학", "대체 강의", "회당 10–12만 원", 16, 5),
];
const closedExamples: Listing[] = [
  { ...rows[0], id: "BT-1042", listed: false },
  { ...rows[1], id: "BT-1041", state: "draft" },
  { ...rows[2], id: "BT-1040", state: "paused" },
  { ...rows[3], id: "BT-1039", state: "closed" },
  { ...rows[4], id: "BT-1038", closesIn: -1 },
];

/** 번호·남은 날짜·시군·과목·형태·급여만 명시적으로 반환한다. */
export function publishedSummaries(
  now: number,
  paused: ReadonlySet<string>,
): BoardSummary[] {
  const startDay = seoulDay(now - process.uptime() * 1000);
  return [...rows, ...closedExamples]
    .filter((row) => row.listed && row.state === "open" && !paused.has(row.id))
    .sort((a, b) => a.postedAgo - b.postedAgo)
    .flatMap(({ id, city, subjects, lesson, pay, closesIn }) => {
      const closeDay = startDay + closesIn;
      const closingTime = closeDay * dayMs - seoulOffset + 18 * 3_600_000;
      if (now >= closingTime) return [];
      return [
        { id, city, subjects, lesson, pay, daysLeft: closeDay - seoulDay(now) },
      ];
    });
}

/** 강사용 예시만 담당 대상과 요일별 근무 시간을 가진다. */
function teaching(
  locality: string,
  grades: string[],
  ranges: [string, string, string][],
): TeachingConditions {
  return {
    locality,
    grades,
    schedule: ranges.map(([day, start, end]) => ({ day, start, end })),
    experience: "경력 무관",
    starts: "협의 가능",
  };
}

export const instructorConditions: Readonly<
  Record<string, TeachingConditions | undefined>
> = {
  "BT-1048": teaching(
    "인동동",
    ["중1", "중2", "중3"],
    [
      ["월", "16:00", "20:00"],
      ["수", "14:00", "18:00"],
      ["금", "16:00", "20:00"],
    ],
  ),
  "BT-1047": teaching(
    "석적읍",
    ["초등 고학년(4~6)"],
    [
      ["화", "15:00", "18:00"],
      ["목", "16:00", "19:00"],
    ],
  ),
  "BT-1046": teaching(
    "형곡동",
    ["중3", "고1"],
    [
      ["토", "10:00", "13:00"],
      ["일", "13:00", "16:00"],
    ],
  ),
  "BT-1045": teaching(
    "왜관읍",
    ["고1", "고2"],
    [
      ["월", "17:00", "21:00"],
      ["화", "17:00", "21:00"],
      ["목", "16:00", "20:00"],
    ],
  ),
  "BT-1044": teaching(
    "인동동",
    ["초등 고학년(4~6)"],
    [
      ["수", "15:00", "18:00"],
      ["토", "10:00", "13:00"],
    ],
  ),
  "BT-1043": teaching(
    "북삼읍",
    ["고1", "고2"],
    [
      ["금", "18:00", "21:00"],
      ["토", "10:00", "13:00"],
    ],
  ),
};
