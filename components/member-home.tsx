import Link from "next/link";
import { ArrowRight, Check, FileText, ShieldCheck } from "lucide-react";

/** 공개 홈에서 미리 보는 회원 역할. */
export type MemberRole = "owner" | "instructor";
/** Define role-specific destinations once so the header and landing actions stay aligned. */
export function memberLinks(role: MemberRole, name?: string) {
  const owner = role === "owner";
  return {
    owner,
    name: name ?? (owner ? "원장" : "강사"),
    greeting: (name ? name + " " : "") + (owner ? "원장님" : "강사님"),
    roleName: owner ? "원장 계정" : "강사 계정",
    home: owner ? "/owner" : "/instructor",
    primary: owner ? "/owner/jobs/new" : "/proposals?role=instructor",
    primaryLabel: owner ? "새 구인 등록하기" : "추천 공고 확인하기",
    profile: owner ? "/owner/academy" : "/instructor/profile",
    profileLabel: owner ? "학원 정보" : "내 프로필",
  };
}

/** 메인에서 바로 열 수 있는 서버 집계와 익명 다음 행동이다. */
export type HomeActivity = {
  badge: string;
  metrics: { label: string; count: number; href: string }[];
  next?: { title: string; label: string; detail: string; href: string };
};
/** 로그인한 회원에게 공개 가능한 진행 현황만 요약한다. */
export function MemberOverview({
  role,
  name,
  activity,
}: {
  role: MemberRole;
  name?: string;
  activity?: HomeActivity;
}) {
  const member = memberLinks(role, name);
  return (
    <section className="member-overview" aria-label="로그인 후 내 활동 요약">
      <div className="member-overview-top">
        <span>MY BATON</span>
        <span className="member-status">
          <Check size={12} />
          {activity?.badge ?? "역할 미리보기"}
        </span>
      </div>
      <div className="member-welcome">
        <h2>
          {member.greeting},<br />
          다시 만나 반가워요.
        </h2>
        <p>진행 중인 연결을 이어가 볼까요?</p>
      </div>
      {activity && (
        <div className="member-metrics">
          {activity.metrics.map((metric) => (
            <Link href={metric.href} key={metric.label}>
              <span>{metric.label}</span>
              <b>
                {metric.count}
                <small>건</small>
              </b>
              <ArrowRight size={15} />
            </Link>
          ))}
        </div>
      )}
      <div className="member-next-heading">
        <span>지금 확인할 일</span>
        <Link href={"/proposals?role=" + role}>
          모두 보기 <ArrowRight size={13} />
        </Link>
      </div>
      <Link
        className="member-next-card"
        href={activity?.next?.href ?? "/proposals?role=" + role}
        prefetch={false}
      >
        <span className="member-next-icon">
          <FileText size={20} />
        </span>
        <span>
          <small>{activity?.next?.label ?? "내 추천"}</small>
          <b>
            {activity?.next?.title ??
              (member.owner ? "추천된 익명 강사 보기" : "추천 공고함 열기")}
          </b>
          <span>
            {activity?.next?.detail ??
              (activity
                ? "지금 응답할 추천이 없어요."
                : "익명 조건과 응답 기한을 확인해 주세요.")}
          </span>
        </span>
        <ArrowRight size={17} />
      </Link>
      <Link className="member-dashboard-link" href={member.home}>
        {member.owner ? "내 구인과 진행 현황 보기" : "내 추천과 희망 조건 보기"}
        <ArrowRight size={16} />
      </Link>
      <p className="member-overview-privacy">
        <ShieldCheck size={14} /> 상대의 이름·연락처는 양측 공개 동의 전 비공개
      </p>
    </section>
  );
}

/** Make the hero actions useful for the signed-in role instead of repeating signup choices. */
export function MemberHeroActions({ role }: { role: MemberRole }) {
  const member = memberLinks(role);
  return (
    <div className="hero-ctas member-hero-ctas">
      <Link className="button button-primary" href={member.primary}>
        {member.primaryLabel}
        <ArrowRight size={17} />
      </Link>
      <Link
        className="button button-secondary"
        href={member.owner ? "/owner" : "/instructor/profile"}
      >
        {member.owner ? "내 구인 관리" : "희망 조건 수정"}
        <ArrowRight size={17} />
      </Link>
    </div>
  );
}
