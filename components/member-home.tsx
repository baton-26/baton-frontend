import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  FileText,
  ShieldCheck,
} from "lucide-react";

/** 공개 홈에서 미리 보는 회원 역할. */
export type MemberRole = "owner" | "instructor";
/** Define role-specific destinations once so the header and landing actions stay aligned. */
export function memberLinks(role: MemberRole) {
  const owner = role === "owner";
  return {
    owner,
    name: owner ? "한길학원" : "이서연",
    greeting: owner ? "한길학원 원장님" : "이서연 강사님",
    roleName: owner ? "원장 계정" : "강사 계정",
    home: owner ? "/owner" : "/instructor",
    primary: owner ? "/owner/jobs/new" : "/proposals?role=instructor",
    primaryLabel: owner ? "새 구인 등록하기" : "받은 제안 확인하기",
    profile: owner ? "/owner/academy" : "/instructor/profile",
    profileLabel: owner ? "학원 정보" : "내 프로필",
  };
}

/** Give returning members a compact view of their next actions without revealing the other party. */
export function MemberOverview({ role }: { role: MemberRole }) {
  const member = memberLinks(role);
  return (
    <section className="member-overview" aria-label="로그인 후 내 활동 요약">
      <div className="member-overview-top">
        <span>MY BATON</span>
        <span className="member-status">
          <Check size={12} />
          {member.owner ? "학원 인증 완료" : "구직 중"}
        </span>
      </div>
      <div className="member-welcome">
        <h2>
          {member.greeting},<br />
          다시 만나 반가워요.
        </h2>
        <p>진행 중인 연결을 이어가 볼까요?</p>
      </div>
      <div className="member-metrics">
        <Link href={member.owner ? "/owner" : "/proposals?role=instructor"}>
          <span>{member.owner ? "모집 중인 구인" : "응답할 제안"}</span>
          <b>
            2<small>건</small>
          </b>
          <ArrowRight size={15} />
        </Link>
        <Link
          href={
            member.owner
              ? "/proposals?role=owner"
              : "/matches/match-101/schedule?role=instructor"
          }
        >
          <span>{member.owner ? "응답 대기 제안" : "일정 선택 필요"}</span>
          <b>
            {member.owner ? "2" : "1"}
            <small>건</small>
          </b>
          <ArrowRight size={15} />
        </Link>
      </div>
      <div className="member-next-heading">
        <span>지금 확인할 일</span>
        <Link href={`/proposals?role=${role}`}>
          모두 보기 <ArrowRight size={13} />
        </Link>
      </div>
      <Link
        className="member-next-card"
        href={`/matches/match-101${member.owner ? "/schedule" : ""}?role=${role}`}
      >
        <span className="member-next-icon">
          {member.owner ? <CalendarDays size={20} /> : <FileText size={20} />}
        </span>
        <span>
          <small>{member.owner ? "면접 일정 조율" : "제안 금액 확인"}</small>
          <b>중등 수학 정규 강사</b>
          <span>
            {member.owner
              ? "강사 1042 · 면접 후보 시간 제안"
              : "구미 인동동 학원 · 12월 4일까지 응답"}
          </span>
        </span>
        <ArrowRight size={17} />
      </Link>
      <Link className="member-dashboard-link" href={member.home}>
        {member.owner ? "내 구인과 진행 현황 보기" : "내 제안과 희망 조건 보기"}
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
