import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { homeSummary, type InstructorProfile } from "./profile";

/** 저장된 프로필의 공개 가능한 조건만 표시하고 제외 목록은 전달하지 않는다. */
export function ProfileResult({
  profile,
  onBack,
}: {
  profile: InstructorProfile;
  onBack: () => void;
}) {
  const summary = homeSummary(profile, profile.otherSubjectName);
  const rows = [
    ["담당 수업", summary.teaching],
    ["희망 지역", summary.regions],
    ["희망 기간", summary.duration],
    ["최소 급여", summary.pay],
  ];
  return (
    <div className="cf-form-page ip-editor">
      <section className="cf-card ip-result">
        <CheckCircle2 size={38} aria-hidden="true" />
        <h1 tabIndex={-1} ref={focusHeading}>
          희망 조건을 저장했어요
        </h1>
        <p>새로운 희망 조건을 다음 추천에 반영해요.</p>
        <dl>
          {rows.map(([field, value]) => (
            <div key={field}>
              <dt>{field}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="ip-actions">
          <button type="button" className="cf-button outline" onClick={onBack}>
            프로필 보기
          </button>
          <Link
            className="cf-button primary"
            href="/instructor"
            onNavigate={onBack}
          >
            강사 홈으로
          </Link>
        </div>
      </section>
    </div>
  );
}

/** 상태 전환 후 키보드와 작은 화면의 읽기 위치를 결과 제목으로 옮긴다. */
export function focusHeading(element: HTMLElement | null) {
  element?.focus({ preventScroll: true });
  const result = element?.closest(".ip-result");
  if (result) result.scrollIntoView({ block: "start" });
  else element?.scrollIntoView({ block: "center" });
}
