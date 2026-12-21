import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  FileQuestionMark,
  LockKeyhole,
  MapPin,
} from "lucide-react";
import { BatonBrand } from "./site-footer";
import { SessionView } from "./web-session";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import {
  positionName,
  remainingLabel,
  type BoardJob,
  type BoardRole,
} from "@/app/jobs/_lib/board-types";

/** 게시판의 탐색 링크와 서버가 확인한 역할의 홈을 제공한다. */
export function BoardHeader({ role, path }: { role: BoardRole; path: string }) {
  const guest = role === "guest";
  return (
    <header className="jb-header">
      <div>
        <BatonBrand href="/" service />
        <nav aria-label="주요 메뉴">
          <Link href="/jobs" aria-current="page" prefetch={false}>
            공고 둘러보기
          </Link>
          <Link
            href={"/guide?role=" + (role === "owner" ? "owner" : "instructor")}
          >
            이용 안내
          </Link>
        </nav>
        <SessionView
          guest={
            <Link
              className="jb-account"
              prefetch={false}
              href={
                guest
                  ? "/auth?role=instructor&returnTo=" + encodeURIComponent(path)
                  : "/" + role
              }
            >
              {guest ? "로그인" : "내 홈"} <ArrowRight size={15} />
            </Link>
          }
        >
          <Link className="jb-account" href="/account" prefetch={false}>
            내 계정 <ArrowRight size={15} />
          </Link>
        </SessionView>
      </div>
    </header>
  );
}

/** 시연 중인 목록과 상세에서만 마감 시각을 갱신하고 비회원에게도 종료 링크를 제공한다. */
export function PreviewBoardHeader({
  role,
  path,
  validUntil,
}: {
  role: BoardRole;
  path: string;
  validUntil?: number;
}) {
  return (
    <>
      <BoardSessionRefresh validUntil={validUntil} />
      {role === "guest" && (
        <aside className="board-demo-logins justify-center">
          <strong>개발용 미리보기 · 예시 공고</strong>
          <Link className="svc-btn outline" href="/jobs" prefetch={false}>
            미리보기 종료
          </Link>
        </aside>
      )}
      <BoardHeader role={role} path={path} />
    </>
  );
}

/** 공고의 존재 여부를 드러내지 않고 첫 HTML에서 바로 목록으로 연결한다. */
export function JobNotFound() {
  return (
    <main className="jb-inner jb-missing">
      <div className="jb-empty">
        <FileQuestionMark size={32} aria-hidden="true" />
        <h1 className="text-balance">공고를 찾을 수 없어요</h1>
        <p>목록으로 돌아가 다른 공고를 확인해 주세요.</p>
        <Link className="svc-btn primary mt-6" href="/jobs" prefetch={false}>
          공고 목록으로
        </Link>
      </div>
    </main>
  );
}

/** 동일한 번호의 공고도 서버에서 전달받은 범위 안에서만 렌더링한다. */
export function PublicJobDetail({
  job,
  role,
  back,
}: {
  job: BoardJob;
  role: BoardRole;
  back: string;
}) {
  const details = job.teaching;
  const region = details
    ? "경상북도 " + job.city + " " + details.locality
    : job.city;
  const rows = [
    ["과목", job.subjects.join(" · ")],
    ["수업 형태", job.lesson],
    ["근무 지역", region],
    ["급여", job.pay + " · 세전"],
  ];
  if (details)
    rows.push(
      ["수강 대상", details.grades.join(" · ")],
      ["필요 경력", details.experience],
      ["근무 시작 예정일", details.starts],
    );
  const returnPath = encodeURIComponent(
    "/jobs/" + job.id + back.slice("/jobs".length),
  );
  return (
    <main className="jb-inner jb-detail">
      <Link className="jb-back" href={back} prefetch={false}>
        <ArrowLeft size={16} /> 공고 목록
      </Link>
      <p className="jb-id">
        <LockKeyhole size={14} /> 익명 공고 · {job.id}
      </p>
      <h1>{positionName(job)}</h1>
      <div className="jb-meta">
        <span>
          <MapPin />
          {details ? job.city + " " + details.locality : job.city}
        </span>
        <span>
          <CalendarDays />
          {remainingLabel(job.daysLeft)}
        </span>
      </div>
      <div className="jb-detail-grid">
        <section className="jb-panel">
          <h2>모집 조건</h2>
          <dl>
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        {details ? (
          <section className="jb-panel">
            <h2>요일별 근무 시간</h2>
            <dl>
              {details.schedule.map(({ day, start, end }) => (
                <div key={day}>
                  <dt>{day}요일</dt>
                  <dd>
                    {start}–{end}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : (
          <section className="jb-panel jb-locked">
            <LockKeyhole size={25} aria-hidden="true" />
            <SessionView
              guest={
                <>
                  <h2>
                    {role === "owner"
                      ? "강사 회원에게 공개되는 조건이에요"
                      : "로그인하면 자세한 조건을 볼 수 있어요"}
                  </h2>
                  <p>
                    동네, 수강 대상, 요일별 시간, 경력과 근무 시작 예정일을
                    확인할 수 있어요.
                  </p>
                  {role === "guest" && (
                    <div className="jb-auth-actions">
                      <Link
                        className="svc-btn primary"
                        href={"/auth?role=instructor&returnTo=" + returnPath}
                      >
                        로그인
                      </Link>
                      <Link
                        className="svc-btn outline"
                        href={
                          "/auth?mode=signup&role=instructor&returnTo=" +
                          returnPath
                        }
                      >
                        회원가입
                      </Link>
                    </div>
                  )}
                </>
              }
            >
              <h2>공개 모집 조건을 보고 있어요</h2>
              <p>이 예시 공고에서는 공개된 조건만 확인할 수 있어요.</p>
            </SessionView>
          </section>
        )}
      </div>
    </main>
  );
}
