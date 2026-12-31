"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { grades, subjects } from "@/app/_lib/api/instructor-profile";
import { boardDistrict } from "@/app/_lib/api/public-jobs";
import type { Region } from "@/app/_lib/api/regions";
import type { Page } from "@/app/_lib/api/member-data";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Clock3,
  LockKeyhole,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { ChoicePopover, SUBJECTS } from "./condition-controls";
import { WEEKDAYS } from "./weekly-hours";

import {
  positionName,
  remainingLabel,
  type BoardJob,
  type BoardRole,
} from "@/app/jobs/_lib/board-types";

/** 지역 선택지에는 강사에게 전달한 경우에만 읍·면·동이 있다. */
type BoardCity = { name: string; localities?: string[] };

const filterChange = "baton-job-filters-change";

/** 체크·입력 직후와 브라우저 뒤로 가기에서 모두 현재 URL을 동기적으로 읽는다. */
function subscribeFilters(onChange: () => void) {
  window.addEventListener(filterChange, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(filterChange, onChange);
    window.removeEventListener("popstate", onChange);
  };
}

/** 주소에 보존할 검색 조건과 정렬 값이다. */
type Filters = {
  q: string;
  city: string;
  locality: string;
  subjects: string[];
  days: string[];
  grade?: string;
  sort: string;
};
const initial: Filters = {
  q: "",
  city: "",
  locality: "",
  subjects: [],
  days: [],
  sort: "latest",
};

/** 공백·대소문자·한글 조합 표현을 통일해 과목·동네·수업 형태를 검색한다. */
function searchable(value: string) {
  return value.normalize("NFC").toLowerCase().replace(/\s+/g, "");
}

/** 주소를 통해 들어온 필터도 현재 서비스 지역과 선택지에 맞춰 복원한다. */
function readFilters(
  params: URLSearchParams,
  cities: BoardCity[],
  full: boolean,
): Filters {
  const city = cities.find((item) => item.name === params.get("city"));
  const locality = params.get("locality") ?? "";
  return {
    q: full ? (params.get("q") ?? "") : "",
    city: city?.name ?? "",
    locality: city?.localities?.includes(locality) ? locality : "",
    subjects: SUBJECTS.filter((subject) =>
      params.getAll("subject").includes(subject),
    ),
    days: full
      ? WEEKDAYS.filter((day) => params.getAll("day").includes(day))
      : [],
    sort: params.get("sort") === "deadline" ? "deadline" : "latest",
  };
}

/** 선택한 조건과 비회원 시연 여부를 상세 이동·필터 변경 후에도 유지한다. */
function queryString(filters: Filters, guestPreview = false) {
  const params = new URLSearchParams();
  if (guestPreview) params.set("mode", "preview");
  for (const key of ["q", "city", "locality"] as const)
    if (filters[key]) params.set(key, filters[key]);
  for (const subject of filters.subjects) params.append("subject", subject);
  for (const day of filters.days) params.append("day", day);
  if (filters.sort !== "latest") params.set("sort", filters.sort);
  return params.size ? "?" + params.toString() : "";
}

/** 그룹 안에서는 선택한 값 중 하나를, 서로 다른 필터 사이에서는 모든 조건을 적용한다. */
function matchingJobs(jobs: BoardJob[], filters: Filters) {
  const term = searchable(filters.q);
  const matches = jobs.filter((job) => {
    const details = job.teaching;
    return (
      (!filters.city || job.city === filters.city) &&
      (!filters.locality || details?.locality === filters.locality) &&
      (!filters.subjects.length ||
        job.subjects.some((subject) =>
          filters.subjects.includes(
            SUBJECTS.includes(subject) ? subject : "기타",
          ),
        )) &&
      (!filters.days.length ||
        details?.schedule.some(({ day }) => filters.days.includes(day))) &&
      (!term ||
        searchable(
          [positionName(job), job.city, details?.locality, job.lesson].join(" "),
        ).includes(term))
    );
  });
  // 서버가 준 최신순을 유지하고, 마감순의 동률도 같은 순서로 표시한다.
  return filters.sort === "deadline"
    ? matches.sort((a, b) => a.daysLeft - b.daysLeft)
    : matches;
}

/** 전달된 공개 범위에 맞춰 공고 한 행을 그린다. */
function JobRow({ job, suffix }: { job: BoardJob; suffix: string }) {
  const details = job.teaching;
  const title = positionName(job);
  return (
    <Link
      className="jb-row"
      href={`/jobs/${job.id}${suffix}`}
      prefetch={false}
      aria-label={title + " " + job.id + " 공고 상세"}
    >
      <div className="jb-row-content">
        <div className="jb-row-top">
          <span>
            {job.city}
            {details && " " + details.locality}
          </span>
          <small>익명 공고 · {job.id}</small>
        </div>
        <h3>{title}</h3>
        <div className="jb-meta">
          <span>
            <BookOpen />
            {job.lesson}
          </span>
          {details && (
            <span>
              <Clock3 />
              {details.schedule
                .map(({ day, start, end }) => day + " " + start + "–" + end)
                .join(" · ")}
            </span>
          )}
        </div>
        {details && (
          <small className="jb-teaching">
            {details.grades.join(" · ")} · {details.experience} · 시작{" "}
            {details.starts}
          </small>
        )}
      </div>
      <div className="jb-row-end">
        <strong>{job.pay}</strong>
        <small className={job.daysLeft <= 3 ? "soon" : undefined}>
          {remainingLabel(job.daysLeft)}
        </small>
      </div>
      <ArrowRight size={17} className="jb-row-arrow" />
    </Link>
  );
}

/** 필터 패널만 열고 닫을 때는 목록과 상세 복귀 주소가 그대로다. */
const JobRows = memo(function JobRows({
  matches,
  suffix,
}: {
  matches: BoardJob[];
  suffix: string;
}) {
  return (
    <div className="jb-list">
      {matches.map((job) => (
        <JobRow key={job.id} job={job} suffix={suffix} />
      ))}
    </div>
  );
});

/** 시·군과 동네, 과목, 요일 필터를 데스크톱 사이드바와 모바일 접이식 패널에서 공유한다. */
function JobFilters({
  filters,
  change,
  expanded,
  close,
  count,
  cities,
  full,
  live,
}: {
  filters: Filters;
  change: (values: Partial<Filters>) => void;
  expanded: boolean;
  close: () => void;
  count?: number;
  live?: LiveOptions;
  cities: BoardCity[];
  full: boolean;
}) {
  const localities =
    cities.find((item) => item.name === filters.city)?.localities ?? [];
  const allCities = useRef<HTMLButtonElement>(null);
  return (
    <aside
      className={"jb-panel jb-filters" + (expanded ? " expanded" : "")}
      id="job-filters"
      aria-label="공고 필터"
      onKeyDown={(event) => {
        // 안쪽 선택기가 먼저 Escape를 처리하면 필터는 열린 채로 둔다.
        if (
          expanded &&
          event.key === "Escape" &&
          !event.defaultPrevented &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault();
          close();
        }
      }}
    >
      <div className="jb-filter-title">
        <h2>
          <SlidersHorizontal size={17} />
          상세 필터
        </h2>
        <button
          type="button"
          disabled={!queryString(filters) && !filters.grade}
          onClick={() => {
            // 초기화 직후 비활성화되는 버튼 대신 첫 선택지에 초점을 둔다.
            allCities.current?.focus();
            change({ ...initial, grade: "" });
          }}
        >
          <RotateCcw size={13} /> 초기화
        </button>
      </div>
      <fieldset>
        <legend>근무 지역</legend>
        <div className="jb-city">
          {["", ...cities.map((city) => city.name)].map((city) => (
            <button
              type="button"
              ref={city ? undefined : allCities}
              aria-pressed={filters.city === city}
              onClick={() => change({ city, locality: "" })}
              key={city}
            >
              {city || "전체"}
            </button>
          ))}
        </div>
        {full && (
          <select
            aria-label="공고 읍·면·동"
            value={filters.locality}
            disabled={!filters.city || (!!live && !live.regions)}
            onChange={(event) => change({ locality: event.target.value })}
          >
            <option value="">
              {!filters.city
                ? "시·군을 먼저 선택"
                : live && !live.regions
                  ? live.regionRetry
                    ? "지역 조회 실패"
                    : "지역 조회 중…"
                  : "모든 읍·면·동"}
            </option>
            {live
              ? live.regions?.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))
              : localities.map((name) => <option key={name}>{name}</option>)}
          </select>
        )}
        {live?.regionRetry && filters.city && (
          <button
            className="jb-region-retry"
            type="button"
            onClick={live.regionRetry}
          >
            지역 다시 불러오기
          </button>
        )}
      </fieldset>
      {live ? (
        <>
          <SingleFilter
            label="과목"
            names={subjects}
            value={filters.subjects[0]}
            change={(subject) => change({ subjects: [subject] })}
          />
          {full && (
            <>
              <SingleFilter
                label="수강 대상"
                names={grades}
                value={filters.grade}
                change={(grade) => change({ grade })}
              />
              <SingleFilter
                label="근무 요일"
                names={Object.fromEntries(
                  WEEKDAYS.map((day, index) => [index + 1, day + "요일"]),
                )}
                value={filters.days[0]}
                change={(day) => change({ days: [day] })}
              />
            </>
          )}
        </>
      ) : (
        <>
          <fieldset>
            <legend>과목</legend>
            <ChoicePopover
              label="공고 과목"
              options={SUBJECTS}
              values={filters.subjects}
              onChange={(subjects) => change({ subjects })}
            />
          </fieldset>
          {full && (
            <fieldset>
              <legend>근무 요일</legend>
              <ChoicePopover
                label="공고 근무 요일"
                options={WEEKDAYS}
                values={filters.days}
                onChange={(days) => change({ days })}
              />
            </fieldset>
          )}
        </>
      )}
      <button className="jb-apply" type="button" onClick={close}>
        {count === undefined ? "공고 보기" : "공고 " + count + "건 보기"}
      </button>
    </aside>
  );
}

/** 서버가 허용한 데이터 안에서 목록을 검색하고 현재 필터를 URL에 보존한다. */
export function PublicJobBoard({
  role,
  cities,
  jobs,
}: {
  role: BoardRole;
  cities: BoardCity[];
  jobs: BoardJob[];
}) {
  const routeParams = useSearchParams();
  const address = useSyncExternalStore(
    subscribeFilters,
    () => window.location.search,
    () => routeParams.toString(),
  );
  const full = role === "instructor";
  const filters = readFilters(new URLSearchParams(address), cities, full);
  const guestPreview =
    role === "guest" && routeParams.get("mode") === "preview";
  const suffix = queryString(filters, guestPreview);

  /** URL 공유와 뒤로 가기에서 같은 목록을 복원한다. */
  function change(values: Partial<Filters>) {
    window.history.replaceState(
      null,
      "",
      "/jobs" + queryString({ ...filters, ...values }, guestPreview),
    );
    window.dispatchEvent(new Event(filterChange));
  }
  return (
    <BoardView
      full={full}
      cities={cities}
      filters={filters}
      change={change}
      suffix={suffix}
      matches={matchingJobs(jobs, filters)}
    />
  );
}

/** 실제 검색 조건은 각 분류에 한 항목만 적용한다. */
function SingleFilter({
  label,
  names,
  value,
  change,
}: {
  label: string;
  names: Record<string, string>;
  value?: string;
  change: (next: string) => void;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <select
        aria-label={"공고 " + label}
        value={value ?? ""}
        onChange={(event) => change(event.target.value)}
      >
        <option value="">전체</option>
        {Object.entries(names).map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </fieldset>
  );
}

/** 실제 조회에서만 사용하는 지역 조회 상태와 페이지 정보다. */
type LiveOptions = {
  regions?: Region[];
  regionRetry?: () => void;
  page?: Page<BoardJob>;
  params: URLSearchParams;
  pending: ReactNode;
};

/** 서버 필터와 커서를 URL에 보존한다. 조건을 변경할 때 이전 검색의 커서는 폐기한다. */
export function LiveJobList({
  full,
  ...live
}: LiveOptions & { full: boolean }) {
  const { params, page } = live;
  const filters: Filters = {
    city: params.has("districtId") ? boardDistrict.name : "",
    locality: params.get("workRegionId") ?? "",
    subjects: params.getAll("subject"),
    days: params.getAll("weekday"),
    grade: params.get("grade") ?? "",
    q: params.get("q") ?? "",
    sort: params.get("sort") ?? "latest",
  };
  const { q, sort } = filters;
  const matches = useMemo(() => {
    if (!page) return undefined;
    // 서버에서 필터링한 기본 순서라면 같은 목록을 다시 순회하지 않는다.
    if (!q && sort === "latest") return page.items;
    return matchingJobs(page.items, { ...initial, q, sort });
  }, [page, q, sort]);
  /** 검색어와 정렬은 현재 페이지 안에서만 동작하므로 커서를 바꾸지 않는다. */
  function change(values: Partial<Filters>) {
    const next = { ...filters, ...values };
    const result = new URLSearchParams();
    if (next.city) result.set("districtId", boardDistrict.id);
    if (next.locality) result.set("workRegionId", next.locality);
    if (next.subjects[0]) result.set("subject", next.subjects[0]);
    if (next.days[0]) result.set("weekday", next.days[0]);
    if (next.grade) result.set("grade", next.grade);
    if (next.q) result.set("q", next.q);
    if (next.sort === "deadline") result.set("sort", next.sort);
    if (
      Object.keys(values).every((key) => key === "q" || key === "sort") &&
      params.has("cursor")
    )
      result.set("cursor", params.get("cursor")!);
    const href = "/jobs" + (result.size ? "?" + result : "");
    if (href !== window.location.pathname + window.location.search)
      window.history.replaceState(null, "", href);
  }
  return (
    <BoardView
      full={full}
      cities={[{ name: boardDistrict.name }]}
      live={live}
      filters={filters}
      change={change}
      suffix={params.size ? "?" + params : ""}
      matches={matches}
    />
  );
}

/** 이전 페이지에서 받은 커서만 사용하며 조건을 유지한 채 처음으로 돌아갈 수 있다. */
function BoardPager({
  params,
  cursor,
}: {
  params: URLSearchParams;
  cursor?: string | null;
}) {
  if (!params.has("cursor") && !cursor) return null;
  const first = new URLSearchParams(params);
  first.delete("cursor");
  const next = new URLSearchParams(first);
  if (cursor) next.set("cursor", cursor);
  return (
    <nav className="jb-pager" aria-label="공고 목록 이동">
      {params.has("cursor") && (
        <Link
          className="svc-btn outline"
          prefetch={false}
          href={"/jobs" + (first.size ? "?" + first : "")}
        >
          처음으로
        </Link>
      )}
      {cursor && (
        <Link
          className="svc-btn primary"
          href={"/jobs?" + next}
          prefetch={false}
        >
          다음 공고 보기
        </Link>
      )}
    </nav>
  );
}

/** 실제 목록과 개발용 미리보기가 같은 카드와 반응형 필터 배치를 사용한다. */
function BoardView({
  full,
  cities,
  filters,
  change,
  suffix,
  matches,
  live,
}: {
  full: boolean;
  cities: BoardCity[];
  filters: Filters;
  change: (values: Partial<Filters>) => void;
  suffix: string;
  matches?: BoardJob[];
  live?: LiveOptions;
}) {
  const [expanded, setExpanded] = useState(false);
  const filterButton = useRef<HTMLButtonElement>(null);
  const resultsTitle = useRef<HTMLHeadingElement>(null);

  /** 적용 버튼이 사라질 때 초점을 잃지 않고 다음 Tab으로 결과에 접근한다. */
  function closeFilters() {
    setExpanded(false);
    filterButton.current?.focus();
  }

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 760px)");
    /** 데스크톱에서는 항상 노출하고, 좁아질 때 사용 중인 필터를 숨기지 않는다. */
    function resize() {
      setExpanded(
        mobile.matches && !!document.activeElement?.closest("#job-filters"),
      );
    }
    mobile.addEventListener("change", resize);
    return () => mobile.removeEventListener("change", resize);
  }, []);
  const paginated =
    live && (live.page?.nextCursor || live.params.has("cursor"));
  const count =
    Number(Boolean(filters.city)) +
    Number(Boolean(filters.locality)) +
    Number(Boolean(filters.grade)) +
    filters.subjects.length +
    filters.days.length;
  const firstEmpty = live && !paginated && count === 0 && !filters.q;
  return (
    <main>
      <section className="jb-hero">
        <div className="jb-inner">
          <div className="jb-hero-copy">
            <p>
              <span />
              {cities
                .map((city) => city.name.replace(/[시군]$/, ""))
                .join(" · ")}
            </p>
            <h1>강사 채용공고</h1>
            <div>학원이 공개한 공고를 지역과 과목별로 살펴보세요.</div>
          </div>
          {full && (
            <div className="jb-search">
              <Search size={20} />
              <input
                type="search"
                aria-label="공고 검색"
                placeholder="과목·동네·수업 형태 검색"
                maxLength={live ? 60 : undefined}
                value={filters.q}
                onChange={(e) => change({ q: e.target.value })}
              />
            </div>
          )}
        </div>
      </section>
      <div className="jb-inner jb-layout">
        <button
          ref={filterButton}
          type="button"
          className="jb-mobile-filter"
          aria-expanded={expanded}
          aria-controls="job-filters"
          onClick={() => setExpanded(!expanded)}
          onKeyDown={(event) => {
            if (expanded && event.key === "Escape") closeFilters();
          }}
        >
          <SlidersHorizontal size={16} /> 상세 필터
          {count ? " · " + count : ""}
          <ChevronDown size={15} />
        </button>
        <JobFilters
          cities={cities}
          full={full}
          filters={filters}
          change={change}
          expanded={expanded}
          close={closeFilters}
          count={matches?.length}
          live={live}
        />
        <section className="jb-results" aria-label="공고 목록">
          <div className="jb-result-title">
            <h2
              ref={resultsTitle}
              tabIndex={-1}
              aria-live="polite"
              aria-atomic="true"
            >
              모집 중인 공고 {matches && <strong>{matches.length}</strong>}
            </h2>
            <select
              aria-label="공고 정렬"
              value={filters.sort}
              onChange={(e) => change({ sort: e.target.value })}
            >
              <option value="latest">최신순</option>
              <option value="deadline">마감 임박순</option>
            </select>
          </div>
          <p className="jb-notice">
            <LockKeyhole size={15} />
            {paginated
              ? full
                ? "표시 건수, 검색어와 정렬은 현재 페이지 기준이에요."
                : "표시 건수와 정렬은 현재 페이지 기준이에요."
              : "익명으로 공개된 공고를 둘러볼 수 있어요."}
          </p>
          {!matches ? (
            live?.pending
          ) : matches.length ? (
            <JobRows matches={matches} suffix={suffix} />
          ) : firstEmpty ? (
            <div className="jb-empty" role="status">
              <Search size={27} />
              <h3>아직 등록된 공고가 없어요</h3>
              <p>
                학원이 게시판에 공개한 공고가 생기면 이곳에서 확인할 수 있어요.
              </p>
            </div>
          ) : (
            <div className="jb-empty" role="status">
              <Search size={27} />
              <h3>
                {paginated
                  ? "이 페이지에 조건에 맞는 공고가 없어요"
                  : "조건에 맞는 공고가 없어요"}
              </h3>
              <p>지역이나 과목을 바꿔 다시 찾아보세요.</p>
              <button
                type="button"
                onClick={() => {
                  resultsTitle.current?.focus();
                  change({ ...initial, grade: "" });
                }}
              >
                검색 조건 초기화
              </button>
            </div>
          )}
          {live?.page && (
            <BoardPager params={live.params} cursor={live.page.nextCursor} />
          )}
        </section>
      </div>
    </main>
  );
}
