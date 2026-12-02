import Link from "next/link";
import { HomeNavigation } from "./home-navigation";
import {
  MemberHeroActions,
  MemberOverview,
  memberLinks,
  type MemberRole,
} from "./member-home";
import Image from "next/image";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  LockKeyhole,
  ShieldCheck,
  Users,
} from "lucide-react";

const steps = [
  {
    number: "01",
    title: "조건을 등록해요",
    description:
      "과목, 지역, 시간과 희망 조건을 적어요. 필요한 정보만 간편하게.",
  },
  {
    number: "02",
    title: "익명으로 제안해요",
    description:
      "학원은 조건에 맞는 강사에게, 강사는 제안을 확인하고 선택해요.",
  },
  {
    number: "03",
    title: "서로 동의하면 연결돼요",
    description:
      "양쪽 모두 공개에 동의한 뒤에만 이름과 연락처를 확인할 수 있어요.",
  },
];

/** 학원과 강사의 예시 근무 조건을 나란히 표시한다. */
function SampleProfile() {
  return (
    <div
      className="condition-bridge"
      aria-label="가상 학원 구인 조건과 익명 강사 조건이 연결되는 예시"
    >
      <article className="condition-card condition-academy">
        <div className="condition-card-heading">
          <span className="condition-side-icon">
            <Building2 size={18} />
          </span>
          <span>
            <small>학원 구인 · 가상 예시</small>
            <strong>구미 인동동 학원</strong>
          </span>
          <span className="condition-private">
            <LockKeyhole size={13} /> 비공개
          </span>
        </div>
        <div className="condition-card-data">
          <span>
            <small>과목</small>
            <b>중등 수학</b>
          </span>
          <span>
            <small>시간</small>
            <b>월·수·금 16:00–20:00</b>
          </span>
          <span>
            <small>급여</small>
            <b>월 220–250만 원 · 세전</b>
          </span>
        </div>
      </article>
      <div className="condition-connector" aria-hidden="true">
        <span className="condition-line" />
        <span className="condition-logo">
          <Image
            src="/brand/baton-approved-icon.jpeg"
            alt=""
            width={34}
            height={34}
          />
        </span>
        <span className="condition-connector-copy">
          조건으로
          <br />
          <b>비공개 제안</b>
        </span>
        <span className="condition-line" />
      </div>
      <article className="condition-card condition-teacher">
        <div className="condition-card-heading">
          <span className="condition-side-icon">
            <Users size={18} />
          </span>
          <span>
            <small>강사 가능 조건 · 가상 예시</small>
            <strong>중등 수학 · 경력 3년 6개월</strong>
          </span>
          <span className="condition-private">
            <ShieldCheck size={13} /> 익명
          </span>
        </div>
        <div className="condition-card-data">
          <span>
            <small>가능 지역</small>
            <b>구미시</b>
          </span>
          <span>
            <small>가능 시간</small>
            <b>월·수·금 16:00–20:00</b>
          </span>
          <span>
            <small>희망 급여</small>
            <b>월 최소 240만 원</b>
          </span>
        </div>
        <div className="condition-overlap">
          <Check size={14} /> 희망 최소 금액이 학원 범위 안에 있어 제안 금액을
          확인해요
        </div>
      </article>
    </div>
  );
}

/** Retain the brand introduction and adapt the next action to the returning member. */
function Hero({ memberRole }: { memberRole?: MemberRole }) {
  return (
    <section className="hero" id="top">
      <div className="hero-grid">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-dot" /> 학원과 강사를 위한 비공개 매칭
          </div>
          <h1>
            좋은 만남은
            <br />
            서로의 <span className="hero-keyword">조건</span>을 아는{" "}
            <span className="keep-together">것부터.</span>
          </h1>
          <p className="hero-description">
            학원은 꼭 맞는 강사를, 강사는 원하는 학원을.
            <br className="desktop-break" /> 서로 동의하기 전까지 정보는
            안전하게 비공개예요.
          </p>
          {memberRole ? (
            <MemberHeroActions role={memberRole} />
          ) : (
            <div className="hero-ctas">
              <Link
                className="button button-primary"
                href="/auth?mode=signup&role=owner"
              >
                학원으로 시작하기 <ArrowRight size={17} />
              </Link>
              <Link
                className="button button-secondary"
                href="/auth?mode=signup&role=instructor"
              >
                강사로 시작하기 <ArrowRight size={17} />
              </Link>
            </div>
          )}
          <div className="hero-assurance">
            <span>
              <ShieldCheck size={15} /> 인증된 학원만 제안
            </span>
            <span>
              <LockKeyhole size={14} /> 동의 후 정보 공개
            </span>
          </div>
        </div>
        <div className="hero-visual">
          {memberRole ? (
            <MemberOverview role={memberRole} />
          ) : (
            <SampleProfile />
          )}
          <div className="visual-caption" hidden aria-hidden="true">
            <span className="caption-line" /> 서로의 조건을 확인하는 비공개 제안{" "}
            <span>가상 예시</span>
          </div>
        </div>
      </div>
      <div className="hero-bottom">
        <span>
          {memberRole ? (
            <span className="member-home-chip">
              <span />
              {memberLinks(memberRole).greeting}으로 이용 중
            </span>
          ) : (
            "학원도, 강사도 먼저 둘러볼 수 있어요"
          )}
        </span>
        <Link href={memberRole ? memberLinks(memberRole).home : "#start"}>
          {memberRole ? "내 활동 이어가기" : "내게 맞는 시작 방법 찾기"}{" "}
          {memberRole ? <ArrowRight size={14} /> : <ArrowDown size={14} />}
        </Link>
      </div>
    </section>
  );
}

/** 원장과 강사가 연결되는 세 단계를 설명한다. */
function HowItWorks() {
  return (
    <section className="how-section section-wrap" id="how">
      <div className="section-heading">
        <span className="section-kicker">HOW BATON WORKS</span>
        <h2>
          복잡한 연락은 줄이고,
          <br className="mobile-break" /> 필요한 만남에 집중해요.
        </h2>
        <p>바톤은 조건 확인부터 정보 공개까지, 양쪽의 동의로 이어져요.</p>
      </div>
      <div className="steps">
        {steps.map((step, index) => (
          <article className="step" key={step.number}>
            <div className="step-head">
              <span className="step-number">{step.number}</span>
              {index < steps.length - 1 && (
                <span className="step-connector" aria-hidden="true" />
              )}
            </div>
            <h3>{step.title}</h3>
            <p>{step.description}</p>
          </article>
        ))}
      </div>
      <div className="consent-flow">
        <div className="flow-person">
          <span className="flow-icon">
            <span className="flow-dot" />
          </span>
          <span>학원</span>
          <Check size={14} />
        </div>
        <div className="flow-track">
          <span>서로 공개 동의</span>
        </div>
        <div className="flow-person">
          <span className="flow-icon teacher-icon">
            <span className="flow-dot" />
          </span>
          <span>강사</span>
          <Check size={14} />
        </div>
        <span className="flow-result">연락처 확인</span>
      </div>
    </section>
  );
}

/** Offer onboarding to guests and the relevant role guide to existing members. */
/** 회원 역할에 따라 이용 방법과 시작 링크를 표시한다. */
function AudienceCard({
  kind,
  signedIn = false,
}: {
  kind: "academy" | "teacher";
  signedIn?: boolean;
}) {
  const isAcademy = kind === "academy";
  return (
    <article
      className={`audience-card ${isAcademy ? "academy-card" : "teacher-card"}`}
      id={kind}
    >
      <div className="audience-card-top">
        <span className="audience-icon">{isAcademy ? "학" : "강"}</span>
        <span className="audience-label">
          {isAcademy ? "학원 원장님" : "강사님"}을 위한 바톤
        </span>
      </div>
      <h3>
        {isAcademy ? (
          <>
            필요한 선생님을
            <br />
            먼저 만나보세요.
          </>
        ) : (
          <>
            원하는 조건의 학원을
            <br />
            편하게 찾아보세요.
          </>
        )}
      </h3>
      <p>
        {isAcademy
          ? "과목, 지역, 근무 시간 등 구인 조건을 등록하고 인증을 완료하면, 조건에 맞는 익명 강사에게 비공개 제안을 보낼 수 있어요."
          : "희망 과목과 지역, 일정을 등록해두면 학원의 제안을 받아볼 수 있어요. 마음에 드는 제안만 선택하면 돼요."}
      </p>
      <div className="audience-divider" />
      <div className="audience-points">
        <span>
          <Check size={15} />
          {isAcademy
            ? "조건에 맞는 익명 프로필 확인"
            : "내 정보는 동의 전까지 비공개"}
        </span>
        <span>
          <Check size={15} />
          {isAcademy ? "인증 학원만 제안 가능" : "받은 제안은 수락 또는 거절"}
        </span>
        <span>
          <Check size={15} />
          서로 동의하면 직접 연락
        </span>
      </div>
      <Link
        className="audience-link"
        href={
          signedIn
            ? `/guide?role=${isAcademy ? "owner" : "instructor"}`
            : "#start"
        }
      >
        {signedIn
          ? isAcademy
            ? "원장님 이용 안내"
            : "강사님 이용 안내"
          : isAcademy
            ? "학원으로 시작하기"
            : "강사로 시작하기"}{" "}
        <ArrowUpRight size={16} />
      </Link>
    </article>
  );
}

/** Share service information while keeping the membership call to action consistent. */
/** 원장 및 강사에게 각 역할의 이용 절차를 안내한다. */
function AudienceSection({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <section className="audience-section section-wrap">
      <div className="section-heading audience-heading">
        <span className="section-kicker">MADE FOR BOTH SIDES</span>
        <h2>바톤에서, 각자의 방식으로.</h2>
        <p>
          {signedIn
            ? "역할에 맞는 이용 방법을 살펴보세요."
            : "어떤 역할로 시작하든 첫 단계는 간단해요."}
        </p>
      </div>
      <div className="audience-grid">
        <AudienceCard kind="academy" signedIn={signedIn} />
        <AudienceCard kind="teacher" signedIn={signedIn} />
      </div>
    </section>
  );
}

/** 정보 보호와 공개 동의 절차를 설명한다. */
function TrustSection() {
  return (
    <section className="trust-section" id="trust">
      <div className="trust-inner">
        <div className="trust-lock">
          <LockKeyhole size={22} />
        </div>
        <div className="trust-copy">
          <span className="section-kicker">YOUR PRIVACY, FIRST</span>
          <h2>내 정보는 내가 공개할 때만.</h2>
          <p>
            제안 확인 → 면접 의사 → 일정 조율 → 양측 확정·공개 동의 → 면접 →
            결과.
            <br />
            면접 일정 확정과 양측 동의 후에만 상대에게 정보가 공개돼요.
          </p>
        </div>
        <a className="trust-link" href="#how">
          안전한 연결 방식 <ArrowRight size={16} />
        </a>
      </div>
    </section>
  );
}

/** Send members back to their work instead of offering them another signup path. */
/** 현재 회원 역할에 맞는 다음 화면으로 연결한다. */
function StartSection({ memberRole }: { memberRole?: MemberRole }) {
  return (
    <section className="start-section" id="start">
      <div className="start-inner">
        <div>
          <span className="section-kicker">YOUR NEXT STEP</span>
          <h2>
            {memberRole
              ? "다음 연결을 이어가 볼까요?"
              : "다음 만남, 바톤에서 시작해요."}
          </h2>
          <p>
            {memberRole
              ? memberRole === "owner"
                ? "내 구인과 제안을 확인하고, 필요한 선생님을 만나보세요."
                : "새로운 제안을 확인하고, 나에게 맞는 만남을 찾아보세요."
              : "원장님도 강사님도, 나에게 맞는 방식으로."}
          </p>
        </div>
        <div className="start-actions">
          <Link
            href={
              memberRole
                ? memberLinks(memberRole).home
                : "/auth?mode=signup&role=owner"
            }
            className="button button-white"
          >
            {memberRole ? "내 홈으로 이동" : "학원으로 시작하기"}{" "}
            <ArrowRight size={16} />
          </Link>
          <Link
            href={
              memberRole
                ? memberLinks(memberRole).profile
                : "/auth?mode=signup&role=instructor"
            }
            className="button button-outline"
          >
            {memberRole
              ? memberRole === "owner"
                ? "학원 정보 확인"
                : "희망 조건 수정"
              : "강사로 시작하기"}{" "}
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Show an explicit signed-in preview and retain that preview state when returning from member pages. */
export function BatonHome({
  initialMemberRole,
}: {
  initialMemberRole?: MemberRole;
}) {
  const memberRole = initialMemberRole;
  return (
    <div className={`baton-home${memberRole ? " is-member" : ""}`}>
      <HomeNavigation memberRole={memberRole} />
      <main>
        <Hero memberRole={memberRole} />
        <HowItWorks />
        <AudienceSection signedIn={Boolean(memberRole)} />
        <TrustSection />
        <StartSection memberRole={memberRole} />
      </main>
    </div>
  );
}
