import { useSyncExternalStore } from "react";
import { postingAcademyId } from "./owner/academy-types";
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
import { WEEKDAYS } from "./weekly-hours";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const koreaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });

/** 서비스 지역의 달력 날짜를 기준으로 모집 마감일 당일까지 공개한다. */
export function todayInKorea() {
  return koreaDate.format(new Date());
}

/** 원장 홈이 기존 방식으로 세는 모집 조건의 유효성을 확인한다. 게시판 데이터는 서버에서 따로 조회한다. */
function validOwnerPreview(job: JobConditions, today: string) {
  const days = WEEKDAYS.filter((day) => job.days.includes(day));
  return (
    Boolean(resolveWorkRegion(job.region).full) &&
    GRADES.some((grade) => job.grades.includes(grade)) &&
    SUBJECTS.some((subject) => job.subjects.includes(subject)) &&
    LESSONS.includes(job.lesson) &&
    datePattern.test(job.deadline) &&
    job.deadline >= today &&
    ["월급", "시급", "회당"].includes(job.payUnit) &&
    Number.isFinite(Number(job.payMin)) &&
    Number.isFinite(Number(job.payMax)) &&
    Number(job.payMin) > 0 &&
    Number(job.payMax) >= Number(job.payMin) &&
    days.length > 0 &&
    days.every((day) => {
      const range = job.dayTimes[day];
      return (
        range &&
        timePattern.test(range.start) &&
        timePattern.test(range.end) &&
        range.start < range.end
      );
    })
  );
}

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

/** 현재 학원의 공고만 원장 홈으로 전달한다. 이전 저장분은 기존 소속을 유지한다. */
export function useOwnerJobIds(academyId: string) {
  const seed = ["job-101", "job-102"]
    .filter((id) => postingAcademyId(id) === academyId)
    .join(",");
  const ids = useSyncExternalStore(
    subscribePreview,
    () => {
      try {
        return publishedOwnerIds()
          .filter(
            (id) =>
              postingAcademyId(
                id,
                localStorage.getItem(PUBLISHED_KEY + ":" + id),
              ) === academyId,
          )
          .join(",");
      } catch {
        return seed;
      }
    },
    () => seed,
  );
  return ids ? ids.split(",") : [];
}

/** 원장 홈 집계에는 현재 기기에서 관리하는 번호만 반환한다. */
function readOwnerSnapshot() {
  try {
    const today = todayInKorea();
    const jobs = publishedOwnerIds().flatMap((ownerId) => {
      if (localStorage.getItem("baton:job-paused:" + ownerId) === "true")
        return [];
      const raw = localStorage.getItem(PUBLISHED_KEY + ":" + ownerId);
      const job = raw ? readStoredJob(raw) : OWNER_EXAMPLES[ownerId]?.job;
      return job && validOwnerPreview(job, today)
        ? [{ id: publicNumber(ownerId) }]
        : [];
    });
    return JSON.stringify({ jobs });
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

/** 원장 홈의 기존 집계에만 쓰는 로컬 미리보기다. */
export function useOwnerPublicationPreview() {
  const raw = useSyncExternalStore(
    subscribePublic,
    readOwnerSnapshot,
    () => null,
  );
  const result: { jobs: { id: string }[] } | null = raw
    ? JSON.parse(raw)
    : null;
  return { result, failed: raw === "" };
}
