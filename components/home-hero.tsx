import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  GraduationCap,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { HomeActivity, HomeLink } from "@/app/_lib/api/home";
import type { MemberRole } from "./member-home";

/** 첫 화면의 역할 선택과 회원 업무를 같은 규격으로 제공한다. */
type Action = [label: string, href: string];

/** 세션 확인 전후에 같은 그림과 크기를 사용해 첫 화면의 자리를 유지한다. */
function HomeArtwork({ member }: { member: boolean }) {
  return (
    <Image
      className="bh-art"
      src="/brand/home-matching.png"
      alt=""
      width={1280}
      height={1024}
      sizes={
        member
          ? "(max-width: 720px) 230px, (max-width: 1120px) 45vw, 520px"
          : "(max-width: 720px) 300px, (max-width: 1200px) 47vw, 560px"
      }
      loading="eager"
      fetchPriority="high"
    />
  );
}

/** 계정 상태나 건수를 추측하지 않고 추천과 활동이 들어갈 공간만 확보한다. */
export function PendingHome({ message }: { message: string }) {
  return (
    <>
      <div className="bh-wrap bh-hero bh-member">
        <div className="bh-wait" role="status">
          {message}
        </div>
        <HomeArtwork member />
      </div>
      <div className="bh-wrap bh-activity" aria-hidden="true">
        <div className="bh-tasks bh-pending">
          <div className="bh-tasks-heading" />
          <div className="bh-task" />
          <div className="bh-task" />
          <div className="bh-task" />
        </div>
      </div>
    </>
  );
}

/** 역할과 조회 상태가 달라도 같은 비율의 원본 그림과 두 가지 행동을 유지한다. */
export function HomeHero({
  icon: Icon,
  label,
  title,
  children,
  primary,
  secondary,
  member = false,
}: {
  icon: LucideIcon;
  label: string;
  title: ReactNode;
  children: ReactNode;
  primary: Action;
  secondary: Action;
  member?: boolean;
}) {
  return (
    <section className={"bh-wrap bh-hero" + (member ? " bh-member" : "")}>
      <div className="bh-copy">
        <p className="bh-kicker">
          <Icon size={19} aria-hidden />
          {label}
        </p>
        <h1>{title}</h1>
        <p className="bh-description">{children}</p>
        <div className="bh-actions">
          {[primary, secondary].map(([text, href], index) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              className={
                "button " +
                (index === 0 ? "button-primary" : "button-secondary")
              }
            >
              {text}
              <ArrowRight size={20} aria-hidden />
            </Link>
          ))}
        </div>
      </div>
      <HomeArtwork member={member} />
    </section>
  );
}

/** 회원가입을 선택할 때까지 로그인 화면에서 처음 고른 역할을 이어간다. */
export function GuestHero() {
  return (
    <HomeHero
      icon={ShieldCheck}
      label="학원과 강사를 위한 비공개 매칭"
      title={
        <>
          좋은 만남은
          <br />
          서로의 <em>조건</em>부터.
        </>
      }
      primary={["학원으로 시작하기", "/auth?mode=login&role=owner"]}
      secondary={["강사로 시작하기", "/auth?mode=login&role=instructor"]}
    >
      과목, 근무 시간, 급여를 알려 주세요.
      <br />
      바톤이 양쪽의 조건을 비교해 익명으로 추천해요.
    </HomeHero>
  );
}

/** 계정만 확인했을 때 추천 여부나 업무 상태를 추측하지 않는다. */
export function AccountHero() {
  return (
    <HomeHero
      member
      icon={CircleCheck}
      label="로그인했어요"
      title={
        <>
          다시 만나 <em>반가워요.</em>
        </>
      }
      primary={["내 계정", "/account"]}
      secondary={["공고 둘러보기", "/jobs"]}
    >
      내 계정을 관리하거나
      <br />
      공개된 수업 조건을 둘러보세요.
    </HomeHero>
  );
}

/** 내 활동 링크는 서버가 준 대상이 있을 때에만 상세 화면을 연다. */
function ActivityLink({
  icon: Icon,
  item,
}: {
  icon: LucideIcon;
  item: HomeLink;
}) {
  return (
    <Link href={item.href} prefetch={false} className="bh-task">
      <span className="bh-symbol">
        <Icon size={24} aria-hidden />
      </span>
      <span>
        <strong>{item.title}</strong>
        <span>{item.detail}</span>
      </span>
      <ChevronRight size={19} aria-hidden />
    </Link>
  );
}

/** 응답할 추천이 없으면 등록과 조건 수정으로 다음 행동을 안내한다. */
export function RoleHome({
  role,
  activity,
  preview = false,
}: {
  role: MemberRole;
  activity: HomeActivity;
  preview?: boolean;
}) {
  const owner = role === "owner";
  const dashboard = owner ? "/owner" : "/instructor";
  const inbox = preview ? "/proposals?role=" + role : "/proposals";
  const { count, more, interview, highlight } = activity;
  const empty = count === 0 && !more;
  const noun = owner ? "추천 강사" : "추천 공고";
  const first: Action =
    empty && owner
      ? ["내 구인 관리", dashboard]
      : [empty ? "추천 공고함" : noun + " 보기", inbox];

  return (
    <>
      <HomeHero
        member
        icon={owner ? Building2 : GraduationCap}
        label={owner ? "원장님, 반가워요" : "강사님, 반가워요"}
        title={
          empty ? (
            <>
              지금은 응답할
              <br />
              <em>추천</em>이 없어요.
            </>
          ) : (
            <>
              {noun}
              {count > 0 && (
                <>
                  {" "}
                  <em>
                    {count}
                    {owner ? "명" : "건"}
                    {more && " 이상"}
                  </em>
                </>
              )}
              {count > 0 ? "을" : "를"}
              <br />
              확인해 보세요.
            </>
          )
        }
        primary={first}
        secondary={
          owner
            ? ["새 구인 등록", "/owner/jobs/new"]
            : ["희망 조건 수정", "/instructor/profile"]
        }
      >
        {empty ? (
          owner ? (
            <>
              내 구인에서 모집 현황을 확인하거나
              <br />
              새로운 구인 조건을 등록할 수 있어요.
            </>
          ) : (
            <>
              추천 공고함에서 지난 응답을 확인하거나
              <br />
              희망 조건을 수정할 수 있어요.
            </>
          )
        ) : (
          <>
            {owner
              ? "강사의 수업 경험과 가능 일정을 살펴보고"
              : "수업 내용과 근무 조건을 살펴보고"}
            <br />
            기한 안에 면접 희망 여부를 선택해 주세요.
          </>
        )}
      </HomeHero>
      <section className="bh-wrap bh-activity" aria-labelledby="activity-title">
        <div className="bh-tasks">
          <div className="bh-tasks-heading">
            <h2 id="activity-title">내 활동</h2>
            <Link href={dashboard} prefetch={false} className="bh-more">
              모두 보기
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
          <ActivityLink
            icon={CalendarDays}
            item={
              interview ?? {
                title: "내 면접",
                detail: "일정과 결과 확인",
                href: preview ? inbox : "/interviews",
              }
            }
          />
          <ActivityLink
            icon={owner ? ClipboardList : BookOpen}
            item={
              highlight ??
              (owner
                ? {
                    title: "내 구인 관리",
                    detail: "모집 현황 확인",
                    href: dashboard,
                  }
                : {
                    title: "내 프로필",
                    detail: "희망 조건 수정",
                    href: "/instructor/profile",
                  })
            }
          />
          <ActivityLink
            icon={owner ? Building2 : ClipboardList}
            item={
              owner
                ? {
                    title: "학원 정보 확인",
                    detail: "학원 등록과 인증 관리",
                    href: "/owner/academy",
                  }
                : {
                    title: "추천 공고함",
                    detail: "추천과 응답 상태 확인",
                    href: inbox,
                  }
            }
          />
        </div>
      </section>
    </>
  );
}
