"use client";
import { use, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { applyJob, previewJob } from "@/app/_lib/api/condition-impact";
import { ImpactList, Differences } from "../member/condition-review";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getAcademy,
  listAcademies,
  type Academy,
} from "@/app/_lib/api/academies";
import { statusLabels } from "@/app/_lib/api/academy-data";
import {
  listJobs,
  getJob,
  draftReviewErrors,
  saveDraft,
  manageJob,
  jobStates,
  jobFields,
  flexibility,
  jobSummary,
  instant,
  koreanTime,
  label,
  freshJob,
  type Job,
  type JobCommand,
} from "@/app/_lib/api/jobs";
import { timeError } from "@/app/_lib/api/profile-input";
import { appendPage } from "@/app/_lib/api/member-data";
import type { WebMember } from "@/app/_lib/api/session";
import {
  MemberWorkspace,
  useMemberAction,
  ActionMessage,
} from "../member/workspace";
import { MemberOverview } from "../member/home-overview";
import { countLabel } from "@/app/_lib/api/home";
import { Entry, Facts } from "../member/work-controls";
import { ConfirmationDialog } from "../member/confirmation-dialog";
import { resolveRegions } from "../member/region-names";
import type { SelectedRegion } from "../member/region-selection";
import { boardNotice, JobFields } from "./job-fields";

/** 공고마다 학원을 구별할 수 있도록 본인 소유 학원 요약만 읽는다. */
async function schools(user: WebMember, signal: AbortSignal) {
  let page = await listAcademies(user, signal);
  while (page.nextCursor)
    page = appendPage(page, await listAcademies(user, signal, page.nextCursor));
  return page.items;
}
/** 원장 홈에서 목록과 학원 이름을 함께 준비한다. */
async function home(user: WebMember, signal: AbortSignal) {
  const [page, academies] = await Promise.all([
    listJobs(user, signal),
    schools(user, signal),
  ]);
  return { page, academies };
}
/** 실제 회원에게는 서버가 반환한 공고만 표시한다. */
export function JobList() {
  return (
    <MemberWorkspace
      title="내 구인 공고"
      description="초안을 이어 쓰거나 공고별 모집 상태를 관리하세요."
      load={home}
    >
      {(user, initial) => <Jobs user={user} initial={initial} />}
    </MemberWorkspace>
  );
}
/** 필터와 커서를 함께 적용해 서로 다른 상태의 결과가 섞이지 않도록 한다. */
function Jobs({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof home>>;
}) {
  const action = useMemberAction();
  const [view, setView] = useState<{
    source: typeof initial.page;
    page: typeof initial.page;
    status: string;
  }>();
  // 홈을 다시 조회하면 이전 목록에 적용한 필터·더보기 결과도 함께 만료한다.
  const { page, status } =
    view?.source === initial.page ? view : { page: initial.page, status: "" };
  /** 실패한 조회로 목록이나 현재 필터를 교체하지 않는다. */
  function load(next: string, cursor?: string) {
    action.run(
      (signal) => listJobs(user, signal, next, cursor),
      (result) => {
        setView({
          source: initial.page,
          page: cursor ? appendPage(page, result) : result,
          status: next,
        });
      },
    );
  }
  return (
    <>
      <MemberOverview user={user} />
      <nav className="member-actions">
        <Link className="svc-btn primary" href="/owner/jobs/new">
          구인 공고 작성
        </Link>
        <Link className="svc-btn outline" href="/owner/academy">
          학원 정보와 인증
        </Link>
        <Link className="svc-btn outline" href="/proposals">
          추천된 강사
        </Link>
        <Link className="svc-btn outline" href="/jobs">
          공고 둘러보기
        </Link>
      </nav>
      <fieldset disabled={action.busy} className="member-stack">
        <div className="member-actions">
          {Object.entries({ "": "전체", ...jobStates }).map(([s, name]) => (
            <button
              key={s}
              className="member-chip"
              aria-pressed={s === status}
              onClick={() => load(s)}
            >
              {name}
              {(s === "DRAFT" || s === "OPEN") &&
                " · " +
                  countLabel(
                    !status || status === s ? page : initial.page,
                    (row) => row.status === s,
                  )}
            </button>
          ))}
        </div>
        <ActionMessage action={action} />
        {!page.items.length && (
          <p className="cf-card">
            {status
              ? label(jobStates, status) + " 공고가 없어요."
              : "아직 작성한 공고가 없어요."}
          </p>
        )}
        {page.items.map((item) => {
          const school = initial.academies.find((x) => x.id === item.academyId);
          return (
            <article className="cf-card member-stack" key={item.id}>
              <div className="member-row">
                <strong>
                  BT-{item.publicNo} ·{" "}
                  {school?.alias || school?.name || "내 학원"}
                </strong>
                <span className="member-badge">{jobStates[item.status]}</span>
              </div>
              <h2>
                <Link href={"/owner/jobs/" + item.id} prefetch={false}>
                  {item.title || "제목 없는 초안"}
                </Link>
              </h2>
              <div className="member-row">
                <span>
                  {item.closesAt
                    ? koreanTime(item.closesAt).replace("T", " ") + " 마감"
                    : "마감 미지정"}{" "}
                  · 게시판 공개 설정 {item.boardVisible ? "켜짐" : "꺼짐"}
                </span>
                <Link
                  className="svc-btn outline"
                  href={"/owner/jobs/" + item.id}
                  prefetch={false}
                >
                  {item.status === "DRAFT" ? "이어서 작성" : "상세 보기"}
                </Link>
              </div>
            </article>
          );
        })}
        {page.nextCursor && (
          <button
            className="svc-btn outline"
            onClick={() => load(status, page.nextCursor!)}
          >
            공고 더 보기
          </button>
        )}
      </fieldset>
    </>
  );
}
/** 새 공고에만 학원에 등록한 지역을 복사한다. */
async function defaults(user: WebMember, id: string, signal: AbortSignal) {
  const school = await getAcademy(user, id, signal),
    code = school.details.regionId;
  return {
    school,
    places: await resolveRegions(user, code ? [code] : [], signal),
  };
}
/** 여러 학원이면 소속을 먼저 확인한다. */
async function newData(user: WebMember, signal: AbortSignal) {
  const options = await schools(user, signal);
  return {
    options,
    selected:
      options.length === 1 ? await defaults(user, options[0].id, signal) : null,
  };
}
/** 새 작성 링크로 들어올 때마다 이전 학원 선택과 입력 상태를 분리한다. */
export function NewJob() {
  const { bfcacheId } = useRouter();
  return (
    <MemberWorkspace
      key={bfcacheId}
      title="구인 조건 작성"
      description="인증 전에도 임시 저장할 수 있어요. 모집은 학원 승인 후에 시작할 수 있어요."
      load={newData}
    >
      {(user, initial) => <SelectSchool user={user} initial={initial} />}
    </MemberWorkspace>
  );
}
/** 소속 선택 후 새 양식을 열고 변경 시 기존 입력을 실수로 잃지 않도록 한다. */
function SelectSchool({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof newData>>;
}) {
  const [selected, setSelected] = useState(initial.selected),
    action = useMemberAction();
  if (!initial.options.length)
    return (
      <Link className="svc-btn primary" href="/owner/academy">
        먼저 학원을 등록해 주세요
      </Link>
    );
  if (selected)
    return (
      <JobPanel
        user={user}
        {...selected}
        job={null}
        reset={initial.options.length > 1 ? () => setSelected(null) : undefined}
      />
    );
  return (
    <section className="cf-card member-stack">
      <h2>공고를 등록할 학원</h2>
      {initial.options.map((a) => (
        <button
          key={a.id}
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() =>
            action.run((s) => defaults(user, a.id, s), setSelected)
          }
        >
          {a.alias || a.name || "학원명 미입력"} · {statusLabels[a.status]}
        </button>
      ))}
      <ActionMessage action={action} />
    </section>
  );
}
/** 저장된 근무지는 비어 있어도 기본 주소로 덮어쓰지 않는다. */
export function SavedJob({
  params,
  searchParams,
}: PageProps<"/owner/jobs/[jobId]">) {
  const { jobId } = use(params);
  const reviewRequested = use(searchParams).review === "1";
  const load = useCallback(
    async (user: WebMember, signal: AbortSignal) => {
      const job = await getJob(user, jobId, signal),
        code = job.details.conditions.workRegionId;
      const [school, places] = await Promise.all([
        getAcademy(user, job.academyId, signal),
        resolveRegions(user, code ? [code] : [], signal),
      ]);
      return { school, places, job };
    },
    [jobId],
  );
  return (
    <MemberWorkspace
      title="구인 상세"
      description="선택한 학원의 모집 조건과 게시판 공개 설정을 확인하세요."
      load={load}
      key={jobId}
    >
      {(user, initial) => (
        <JobPanel user={user} {...initial} reviewRequested={reviewRequested} />
      )}
    </MemberWorkspace>
  );
}
const commands = {
  open: "모집 시작",
  pause: "모집 중지",
  resume: "모집 재개",
  close: "모집 종료",
  visibility: "게시판 공개 설정",
  deadline: "마감 연장",
  delete: "초안 삭제",
};
/** 입력 중 검토 항목과 서버의 누락 경로를 같은 이름으로 표시한다. */
function missingLabel(path: string) {
  const key = path.split(".").at(-1)!;
  return path.includes(".adjustments.")
    ? label(flexibility, key) + " 협의 여부"
    : label(jobFields, key) || "필수 조건";
}
/** 모집 상태와 저장 버전은 서버 성공 응답으로만 교체한다. */
function JobPanel({
  user,
  school,
  places: initial,
  job: original,
  reviewRequested = false,
  reset,
}: {
  user: WebMember;
  school: Academy;
  places: SelectedRegion[];
  job: Job | null;
  reviewRequested?: boolean;
  reset?: () => void;
}) {
  const router = useRouter(),
    action = useMemberAction();
  const [openingDraft, startOpeningDraft] = useTransition();
  const [job, setJob] = useState(original),
    [places, setPlaces] = useState(initial);
  const [details, setDetails] = useState(
    original?.details ?? freshJob(initial[0]?.id ?? null),
  );
  const [editing, setEditing] = useState(false);
  const [savedPlaces, setSavedPlaces] = useState(initial);
  const [review, setReview] =
    useState<Awaited<ReturnType<typeof previewJob>>>();
  const [command, setCommand] = useState<JobCommand>(),
    [deadline, setDeadline] = useState("");
  const [errors, setErrors] = useState(() =>
    draftReviewErrors(original, reviewRequested),
  );
  const form = useRef<HTMLFieldSetElement>(null);
  // 저장 중 비활성화된 입력란이 다시 열린 뒤, 응답 순서와 무관하게 화면의 첫 오류로 이동한다.
  useEffect(() => {
    if (action.busy || openingDraft) return;
    if (!action.error?.errors.length && !Object.keys(errors).length) return;
    const field = form.current?.querySelector<HTMLElement>(
      '.cf-invalid :is(input, textarea, select, button):enabled, [aria-invalid="true"]:enabled',
    );
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [action.busy, action.error, errors, openingDraft]);
  const draft = !job || job.status === "DRAFT",
    c = details.conditions,
    active = job?.status === "OPEN" || job?.status === "PAUSED";
  const visibilityAction = details.boardVisible ? "설정 끄기" : "설정 켜기";
  /** 요청 오류가 있어도 작성 중인 값을 지우지 않는다. */
  function error(k: string) {
    return errors[k] || action.field(k);
  }
  /** 시간 오류는 해당 요일에 표시한다. 모집 전 누락 여부는 서버 응답으로 확인한다. */
  function save(review: boolean) {
    const issues: Record<string, string> = {};
    for (let i = 1; i <= 7; i++) {
      const issue = timeError(c.slots, i);
      if (issue) issues["day" + i] = issue;
    }
    if (review && c.subjects.includes("OTHER") && !c.otherSubjectName?.trim())
      issues.otherSubjectName = "기타 과목명을 입력해 주세요.";
    if (review && !c.workRegionId)
      issues.workRegionId = "근무할 읍·면·동을 선택해 주세요.";
    setErrors(issues);
    if (Object.keys(issues).length) return;
    if (editing && job) {
      action.run((s) => previewJob(user, job, details, s), setReview);
      return;
    }
    action.run(
      (s) => saveDraft(user, school.id, details, job, s),
      (result) => {
        // 새 작성 경로에 저장된 공고를 남기면 다음 작성이 그 초안을 덮어쓴다.
        if (result.created) {
          // 주소에는 검토 여부만 넘긴다. 상세 조회 결과로 안내를 복원하고 저장은 반복하지 않는다.
          const query = review ? "?review=1" : "";
          startOpeningDraft(() => router.replace("/owner/jobs/" + result.id + query));
          return;
        }
        const next = result.job;
        setJob(next);
        setDetails(next.details);
        setErrors(draftReviewErrors(next, review));
        if (!review && reviewRequested) router.replace("/owner/jobs/" + next.id, { scroll: false });
      },
      "초안을 저장했어요.",
    );
  }
  /** 확인 창에서 누른 상태 변경만 실행한다. */
  function apply() {
    if (!job || !command) return;
    const selected = command;
    setCommand(undefined);
    action.run(
      (s) => manageJob(user, job, selected, s, instant(deadline) ?? undefined),
      (next) => {
        if (!next) {
          router.replace("/owner");
          return;
        }
        setJob(next);
        setDetails(next.details);
        setDeadline("");
      },
      selected === "visibility"
        ? "게시판 공개 설정을 저장했어요."
        : commands[selected] + " 처리가 완료됐어요.",
    );
  }
  const dirty = details !== job?.details;
  return (
    <fieldset ref={form} className="member-stack" disabled={action.busy || openingDraft}>
      <div className="cf-card member-row">
        <h2>
          {school.details.alias || school.details.name || "내 학원"}{" "}
          {job && "· BT-" + job.publicNo}
        </h2>
        <span className="member-badge">
          {job ? jobStates[job.status] : statusLabels[school.status]}
        </span>
        {reset && !job && (
          <button
            className="svc-btn outline"
            onClick={() => {
              if (
                window.confirm(
                  "입력 중인 내용을 지우고 학원을 다시 선택할까요?",
                )
              )
                reset();
            }}
          >
            학원 다시 선택
          </button>
        )}
      </div>
      {(draft || editing) && (
        <JobFields
          key={school.id}
          draft={draft}
          user={user}
          details={details}
          places={places}
          error={error}
          change={(next, regions) => {
            setDetails(next);
            if (regions) setPlaces(regions);
            action.clear();
            setErrors({});
          }}
        />
      )}
      <section className="cf-card member-stack">
        <h2>{draft ? "입력 내용 미리보기" : "모집 조건"}</h2>
        <Facts rows={jobSummary(details, places[0]?.label)} />
        {!draft && <p className="cf-hint">{boardNotice}</p>}
        {draft && (
          <div className="member-actions">
            <button className="svc-btn outline" onClick={() => save(false)}>
              임시 저장
            </button>
            <button className="svc-btn primary" onClick={() => save(true)}>
              저장하고 입력 내용 검토
            </button>
          </div>
        )}
        {Object.keys(errors).length > 0 && (
          <p role="alert" className="cf-error">
            표시된 입력란을 확인해 주세요.
          </p>
        )}
        {job && !dirty && job.missingFields.length > 0 && (
          <p className="cf-hint">
            모집 전 입력할 항목 ·{" "}
            {job.missingFields.map(missingLabel).join(", ")}
          </p>
        )}
      </section>
      {job && active && (
        <div className="member-actions">
          {!editing ? (
            <button
              className="svc-btn primary"
              onClick={() => {
                action.clear();
                setEditing(true);
              }}
            >
              구인 조건 수정
            </button>
          ) : (
            <>
              <button
                className="svc-btn outline"
                onClick={() => {
                  setEditing(false);
                  setDetails(job.details);
                  setPlaces(savedPlaces);
                  setErrors({});
                  action.clear();
                }}
              >
                수정 취소
              </button>
              <button
                className="svc-btn primary"
                disabled={!dirty}
                onClick={() => save(true)}
              >
                변경 영향 확인
              </button>
            </>
          )}
        </div>
      )}
      {job && review && (
        <ConfirmationDialog
          title="구인 조건을 변경할까요?"
          confirmLabel="변경 사항 저장"
          onClose={() => setReview(undefined)}
          onConfirm={() => {
            setReview(undefined);
            action.run(
              (s) => applyJob(user, job, review, s),
              (next) => {
                setJob(next);
                setDetails(next.details);
                setSavedPlaces(places);
                setEditing(false);
              },
              "구인 조건을 변경했어요.",
            );
          }}
        >
          <Differences
            before={jobSummary(job.details, savedPlaces[0]?.label)}
            after={jobSummary(details, places[0]?.label)}
          />
          <ImpactList impact={review.impact} />
        </ConfirmationDialog>
      )}
      {job && !editing && job.status !== "CLOSED" && (
        <section className="cf-card member-stack">
          <h2>모집 관리</h2>
          {school.status !== "APPROVED" && (
            <p>학원 인증 승인 후 모집을 시작하거나 재개할 수 있어요.</p>
          )}
          {dirty && <p>변경한 조건을 먼저 저장해 주세요.</p>}
          <div className="member-actions">
            {(draft
              ? (["open", "delete"] as const)
              : job.status === "OPEN"
                ? (["pause", "close", "visibility"] as const)
                : (["resume", "close", "visibility"] as const)
            ).map((k) => (
              <button
                key={k}
                className={
                  "svc-btn " +
                  (k === "delete" || k === "close" ? "danger" : "outline")
                }
                disabled={
                  k !== "delete" &&
                  (dirty ||
                    ((k === "open" || k === "resume") &&
                      (school.status !== "APPROVED" ||
                        !!job.missingFields.length)))
                }
                onClick={() => setCommand(k)}
              >
                {k === "visibility"
                  ? "게시판 공개 " + visibilityAction
                  : commands[k]}
              </button>
            ))}
          </div>
          {active && (
            <div className="member-actions">
              <Entry
                type="datetime-local"
                name="새 마감 (한국 시각)"
                value={deadline}
                change={setDeadline}
                error={error("closesAt")}
              />
              <button
                className="svc-btn outline"
                disabled={!deadline}
                onClick={() => setCommand("deadline")}
              >
                마감 연장
              </button>
            </div>
          )}
        </section>
      )}
      <ActionMessage action={action} />
      {action.error?.status === 409 && (
        <button
          className="svc-btn outline"
          onClick={() => {
            if (
              !dirty ||
              window.confirm("현재 입력 대신 서버의 최신 내용을 불러올까요?")
            )
              window.location.reload();
          }}
        >
          최신 정보 다시 불러오기
        </button>
      )}
      {command && (
        <ConfirmationDialog
          title={
            command === "visibility"
              ? commands.visibility
              : commands[command] + " · 계속할까요?"
          }
          confirmLabel={
            command === "visibility" ? visibilityAction : commands[command]
          }
          onClose={() => setCommand(undefined)}
          onConfirm={apply}
        >
          <p>
            {
              {
                open: "조건에 맞는 강사와 서로 추천돼요.",
                pause: "기존 추천은 응답 기한까지 유지돼요.",
                resume: "새로운 추천을 다시 시작해요.",
                close: "종료한 공고는 다시 열 수 없어요.",
                delete: "삭제한 초안은 복구할 수 없어요.",
                visibility: boardNotice,
                deadline: "마감을 연장해도 중지된 모집은 별도로 재개해야 해요.",
              }[command]
            }
          </p>
        </ConfirmationDialog>
      )}
    </fieldset>
  );
}
