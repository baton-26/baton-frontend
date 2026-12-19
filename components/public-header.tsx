import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { NotificationBell } from "./member/notification-bell";
import type { MemberRole } from "./member-home";
import { BatonBrand } from "./site-footer";
import { SessionView } from "./web-session";

/** 이용 안내와 정책 화면에서 공개 공고와 역할별 로그인·가입으로 연결한다. */
export function PublicHeader({
  role,
  memberRole,
}: {
  role?: MemberRole;
  memberRole?: MemberRole;
}) {
  return (
    <header className="svc-public-head">
      <div>
        <BatonBrand href="/" service />
        <nav aria-label="주요 메뉴">
          <Link className="svc-public-jobs-link" href="/jobs">
            공고 둘러보기
          </Link>
          <Link href={"/guide?role=" + (memberRole ?? role ?? "owner")}>
            이용 안내
          </Link>
          <Link href="/legal/privacy">개인정보 안내</Link>
        </nav>
        <div>
          {memberRole ? (
            <>
              <NotificationBell role={memberRole} />
              <Link
                className="svc-btn primary"
                href={memberRole === "owner" ? "/owner" : "/instructor"}
              >
                내 홈 <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </>
          ) : (
            <SessionView
              guest={
                <>
                  <Link href={role ? `/auth?role=${role}` : "/auth"}>
                    로그인
                  </Link>
                  <Link
                    className="svc-btn primary"
                    href={`/auth?mode=signup&role=${role ?? "owner"}`}
                  >
                    바톤 시작하기 <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </>
              }
            >
              <Link
                className="svc-btn primary"
                href="/account"
                prefetch={false}
              >
                내 계정 <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </SessionView>
          )}
        </div>
      </div>
    </header>
  );
}
