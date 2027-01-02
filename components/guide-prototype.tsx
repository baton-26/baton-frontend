import Link from "next/link";
import { PublicHeader } from "./public-header";
import { PublicSessionNotice, SessionView } from "./web-session";
import type { MemberRole } from "./member-home";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  FileCheck2,
  LockKeyhole,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";

const phases = [
  { title: "준비", range: "1–2단계", icon: FileCheck2 },
  { title: "추천·응답", range: "3–4단계", icon: MessageSquareText },
  { title: "면접·공개", range: "5–6단계", icon: LockKeyhole },
];

const roleSteps = {
  owner: [
    [
      "학원 확인",
      "사업자 정보와 운영 권한을 확인하고 학원을 등록해요.",
      "인증 정보 · 구인 작성",
    ],
    [
      "조건 작성",
      "과목·지역·요일·시간·급여를 모집 조건으로 정리해요.",
      "중등 수학 · 구미 인동동",
    ],
    [
      "익명 강사 추천",
      "바톤이 추천한 익명 강사의 경력과 가능 조건을 살펴봐요.",
      "경력 3년 6개월 · 월수금 가능",
    ],
    [
      "면접 의사 선택",
      "양쪽이 같은 기한 안에 면접 희망 또는 거절을 선택해요.",
      "면접 희망 · 거절",
    ],
    [
      "일정 조율",
      "원장이 제시한 시간 중 강사가 선택하면 원장이 면접 일정을 확정해요.",
      "12월 10일 · 12일 · 14일",
    ],
    [
      "양측 동의 후 공개",
      "양쪽 모두 공개에 동의하면 강사 이름과 연락처를 확인해요.",
      "강사 이름 · 연락처",
    ],
  ],
  instructor: [
    [
      "희망 조건 등록",
      "담당 과목·가능 지역·시간과 급여를 설정해요.",
      "희망 지역 · 구미시",
    ],
    [
      "익명 프로필 확인",
      "학원에는 조건과 경력만 보이고 신원은 숨겨져요.",
      "중등 수학 · 경력 3년 6개월",
    ],
    [
      "추천 공고 확인",
      "조건이 맞는 공고를 익명으로 추천받고 조정할 부분을 확인해요.",
      "월 220–250만 원 · 세전",
    ],
    [
      "면접 의사 선택",
      "원장과 강사에게 동시에 추천되며 응답 기한이 같아요. 둘 다 희망하면 일정을 조율해요.",
      "면접 희망 · 거절",
    ],
    [
      "일정 선택·조율",
      "후보 시간 중 하나를 고르거나 다른 시간을 요청해요. 원장이 일정을 확정해요.",
      "12월 후보 시간 3개",
    ],
    [
      "양측 동의 후 공개",
      "양쪽 모두 공개에 동의하면 학원명과 담당자 연락처, 면접 장소를 확인해요.",
      "학원명 · 담당자 연락처 · 면접 장소",
    ],
  ],
};

/** 역할별 이용 단계와 자주 묻는 질문을 제공한다. */
export function GuidePrototype({
  initialRole = "owner",
  memberRole,
}: {
  initialRole?: MemberRole;
  memberRole?: MemberRole;
}) {
  const role = initialRole === "instructor" ? "instructor" : "owner";
  const steps = roleSteps[role];
  const roleLabel = role === "owner" ? "학원 원장님" : "강사님";

  return (
    <div className="guide-prototype">
      <PublicHeader role={role} memberRole={memberRole} />
      <main className="svc-public-page guide-page">
        <PublicSessionNotice />
        <div className="guide-intro">
          <div>
            <span className="svc-label">바톤 이용 안내</span>
            <h1>조건을 확인하고, 서로 동의한 뒤에 연결돼요</h1>
            <p>
              동시 추천 → 양측 면접 희망 → 일정 조율 → 원장 일정 확정 → 양측
              정보 공개 동의 → 면접 → 결과
            </p>
          </div>
          <div
            className="guide-role-switch"
            role="navigation"
            aria-label="이용 역할"
          >
            <Link
              href="/guide?role=owner"
              scroll={false}
              aria-current={role === "owner" ? "page" : undefined}
              className={role === "owner" ? "selected" : ""}
            >
              학원 원장님
            </Link>
            <Link
              href="/guide?role=instructor"
              scroll={false}
              aria-current={role === "instructor" ? "page" : undefined}
              className={role === "instructor" ? "selected" : ""}
            >
              강사님
            </Link>
          </div>
        </div>
        {/* Each phase owns its two steps so the visual grouping follows the service flow. */}
        <div className="guide-journey" aria-label={roleLabel + "의 이용 절차"}>
          {phases.map(({ title, range, icon: Icon }, phaseIndex) => (
            <section className="guide-phase-group" key={title}>
              <header className="guide-phase-heading">
                <span className="guide-phase-icon">
                  <Icon size={20} />
                </span>
                <div>
                  <small>{range}</small>
                  <h2>{title}</h2>
                </div>
              </header>
              <div className="guide-phase-steps">
                {steps
                  .slice(phaseIndex * 2, phaseIndex * 2 + 2)
                  .map(([stepTitle, description, example], offset) => {
                    const stepIndex = phaseIndex * 2 + offset;
                    return (
                      <article
                        className={"guide-step guide-step-" + (stepIndex + 1)}
                        key={stepTitle}
                      >
                        <div className="guide-step-top">
                          <span className="guide-step-number">
                            {String(stepIndex + 1).padStart(2, "0")}
                          </span>
                          <Icon size={18} aria-hidden="true" />
                        </div>
                        <h3>{stepTitle}</h3>
                        <p>{description}</p>
                        <div className="guide-mini-example">
                          {stepIndex >= 4 ? (
                            <LockKeyhole size={15} />
                          ) : (
                            <Check size={15} />
                          )}
                          <span>{example}</span>
                        </div>
                      </article>
                    );
                  })}
              </div>
            </section>
          ))}
        </div>
        <div className="guide-safety-note">
          <ShieldCheck size={20} />
          <p>
            <b>신원은 기본적으로 비공개</b>
            <span>
              면접 일정이 확정되고 학원과 강사가 각각 공개에 동의하기 전에는
              상대의 이름·연락처·상세 장소가 보이지 않습니다.
            </span>
          </p>
        </div>
        <section className="guide-faq">
          <div className="guide-faq-heading">
            <span className="svc-label">자주 묻는 질문</span>
            <h2>시작하기 전에 확인하세요</h2>
          </div>
          <div className="guide-faq-list">
            {[
              [
                "언제 이름과 연락처가 공개되나요?",
                role === "owner"
                  ? "강사가 선택한 시간을 원장이 확정하고 양측이 정보 공개에 동의하면 강사 이름과 연락처가 보여요."
                  : "원장이 면접 일정을 확정하고 양측이 정보 공개에 동의하면 학원명과 담당자 연락처, 면접 장소가 보여요.",
              ],
              [
                "면접을 희망하면 채용이 확정되나요?",
                "아니요. 면접 의사를 표시하는 단계입니다. 일정 조율, 면접, 결과 기록은 그 다음에 진행돼요.",
              ],
              [
                "급여나 일정이 맞지 않으면 어떻게 하나요?",
                "추천 상세에서 조건 차이와 양쪽의 필수·협의 가능 설정을 확인해요. 한쪽이 거절하거나 기한이 지나면 양쪽 모두 ‘매칭되지 않았습니다’로 안내받아요.",
              ],
            ].map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <ArrowRight size={17} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <SessionView
          guest={
            <section className="guide-cta">
              <div>
                <BadgeCheck size={20} />
                <span>
                  <b>
                    {memberRole
                      ? "내 조건 확인하기"
                      : roleLabel + "으로 시작하기"}
                  </b>
                  <small>
                    먼저 역할과 조건을 설정하고, 필요한 정보만 공유하세요.
                  </small>
                </span>
              </div>
              <Link
                className="svc-btn primary"
                href={
                  memberRole
                    ? memberRole === "owner"
                      ? "/owner"
                      : "/instructor/profile"
                    : `/auth?mode=signup&role=${role}`
                }
              >
                {memberRole ? "내 조건 확인하기" : "가입하고 시작하기"}{" "}
                <ArrowRight size={16} />
              </Link>
            </section>
          }
        />
      </main>
    </div>
  );
}
