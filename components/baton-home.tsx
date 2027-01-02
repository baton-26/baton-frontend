import {
  Building2,
  CircleCheck,
  GraduationCap,
  LockKeyhole,
} from "lucide-react";
import type { BoardSummary } from "@/app/jobs/_lib/board-types";
import type { HomeActivity } from "@/app/_lib/api/home";
import { HomeNavigation } from "./home-navigation";
import { PublicSessionNotice, SessionView } from "./web-session";
import { GuestHero, PendingHome, RoleHome } from "./home-hero";
import { HomeJobs } from "./home-jobs";
import { LiveHomeJobs, LiveMemberHome, type MemberRole } from "./member-home";

const steps = [
  {
    title: "원하는 조건을 등록해요",
    desktop: "학원은 구인 조건을, 강사는 희망 조건을 입력해요.",
    mobile: (
      <>
        학원은 구인 조건을 입력하고,
        <br />
        강사는 희망 조건을 등록해요.
      </>
    ),
  },
  {
    title: "양쪽이 동시에 추천을 받아요",
    desktop: (
      <>
        서로의 조건을 익명으로 확인하고 같은 기한 안에{" "}
        <br />
        면접을 원하는지 각자 답해요.
      </>
    ),
    mobile: (
      <>
        서로의 조건을 익명으로 확인한 뒤,
        <br />
        같은 기한 안에 면접 의사를 알려요.
      </>
    ),
  },
  {
    title: "둘 다 면접을 원하면 일정을 잡아요",
    desktop: "가능한 일정을 조율하고 원장님이 면접 일시와 장소를 확정해요.",
    mobile: (
      <>
        가능한 시간을 조율하고 원장님이
        <br />
        면접 일시와 장소를 확정해요.
      </>
    ),
  },
];

const comparison = [
  ["과목", "중등 수학", "중등 수학"],
  ["요일", "월 · 수 · 금", "월 · 수 · 금"],
  ["시간", "16:00–20:00", "15:00–21:00"],
  ["월급", "220–250만 원", "최소 240만 원"],
];

/** 추천 절차를 설명하는 고정 예시를 실제 공고 및 개인 추천과 분리한다. */
function ConditionExample() {
  return (
    <div className="bh-example">
      <div>
        <div className="bh-comparison-title">
          <h3 id="home-example">조건 비교 예시</h3>
          <span>
            <CircleCheck size={15} aria-hidden />
            조건 일치
          </span>
        </div>
        <table aria-labelledby="home-example">
          <thead>
            <tr>
              <td />
              <th scope="col">
                <Building2 size={18} aria-hidden />
                학원
              </th>
              <th scope="col">
                <GraduationCap size={18} aria-hidden />
                강사
              </th>
            </tr>
          </thead>
          <tbody>
            {comparison.map(([label, academy, teacher]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{academy}</td>
                <td>{teacher}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** 화면 폭에 맞는 안내 문구와 정보 공개 범위를 모든 역할에 동일하게 제공한다. */
function HowItWorks() {
  return (
    <section
      className="bh-wrap bh-guide"
      id="how"
      aria-labelledby="home-guide"
      tabIndex={-1}
    >
      <div className="bh-guide-grid">
        <div>
          <p className="bh-kicker">바톤 이용 방법</p>
          <h2 id="home-guide">추천부터 면접까지</h2>
          <ol>
            {steps.map(({ title, desktop, mobile }, index) => (
              <li key={title}>
                <span aria-hidden>{index + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p className="bh-wide">{desktop}</p>
                  <p className="bh-small">{mobile}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <ConditionExample />
      </div>
      <aside className="bh-privacy">
        <span className="bh-symbol">
          <LockKeyhole size={24} aria-hidden />
        </span>
        <div>
          <h3>내 정보는 언제 공개되나요?</h3>
          <p>
            <span className="bh-wide">
              면접 일정을 확정한 뒤 양쪽 모두 동의할 때만 공개돼요.
            </span>
            <span className="bh-small">
              일정 확정 후 두 분 모두 동의하면 공개돼요.
            </span>
            <br />
            강사에게는 학원명·담당자 연락처·면접 장소를,{" "}
            <br className="bh-small" />
            원장에게는 강사 이름과 연락처를 알려드려요.
          </p>
        </div>
      </aside>
    </section>
  );
}

/** 공개 안내는 서버에서 렌더링하고 개발용 회원과 실제 웹 세션의 데이터 출처를 나눈다. */
export function BatonHome({
  initialMemberRole,
  activity,
  previewJobs,
}: {
  initialMemberRole?: MemberRole;
  activity?: HomeActivity;
  previewJobs?: BoardSummary[];
}) {
  return (
    <div className="baton-home" id="top">
      <HomeNavigation memberRole={initialMemberRole} />
      <main>
        {initialMemberRole && activity ? (
          <>
            <RoleHome role={initialMemberRole} activity={activity} preview />
            <HomeJobs jobs={previewJobs ?? []} />
          </>
        ) : (
          <SessionView
            checking={
              <PublicSessionNotice>
                <PendingHome message="로그인 상태를 확인하고 있어요." />
                <HomeJobs />
              </PublicSessionNotice>
            }
            guest={
              <>
                <GuestHero />
                <LiveHomeJobs />
              </>
            }
          >
            <LiveMemberHome />
          </SessionView>
        )}
        <HowItWorks />
      </main>
    </div>
  );
}
