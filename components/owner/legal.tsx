import Link from "next/link";
import { support } from "@/app/_lib/business";
import { BackButton } from "../page-recovery";
import { PublicHeader } from "../public-header";
import { Status, PageHeading } from "./layout";

/** 넓은 화면의 열 제목과 좁은 화면의 항목 이름을 같은 순서로 사용한다. */
const collectionFields = ["구분", "수집 항목 예시", "이용 목적", "보유 시점"];
const collectionRows = [
  [
    "계정",
    "이메일, 비밀번호 해시, 역할",
    "가입·로그인·계정 관리",
    "회원 탈퇴 시까지",
  ],
  [
    "학원",
    "학원명, 주소, 담당자 연락처, 사업자등록번호, 대표자 이름, 개업일자",
    "학원 운영 권한 검수 및 구인 등록",
    "인증 및 분쟁 처리 기간",
  ],
  [
    "강사",
    "경력, 과목, 희망 지역·일정·급여",
    "익명 조건 매칭 및 제안 처리",
    "회원 탈퇴 또는 삭제 요청까지",
  ],
];

const tabs = [
  { id: "terms", label: "서비스 이용약관" },
  { id: "privacy", label: "개인정보 처리방침" },
  { id: "contact", label: "문의" },
];

/** 공유 링크, 새로고침, 뒤로 가기 모두 주소에 지정한 문서를 연다. */
export function LegalPage({ tab }: { tab?: string }) {
  const current = tab === "terms" || tab === "contact" ? tab : "privacy";
  return (
    <>
      <PublicHeader />
      <main className="svc-legal-page">
        <PageHeading
          eyebrow="바톤 정책 안내 · 검토용 예시"
          title="약관과 개인정보 안내"
          description="아래 문구와 정책은 프로토타입 검토를 위한 예시이며, 실제 시행 전 법률 검토와 확정이 필요합니다."
        />
        <nav className="svc-legal-tabs" aria-label="약관과 고객센터">
          {tabs.map(({ id, label }) => (
            <Link
              href={"/legal/privacy?tab=" + id}
              key={id}
              scroll={false}
              aria-current={current === id ? "page" : undefined}
              className={current === id ? "active" : ""}
            >
              {label}
            </Link>
          ))}
        </nav>
        {current === "privacy" ? (
          <div className="svc-legal-layout">
            <nav>
              <b>이 문서의 내용</b>
              {[
                "수집 항목 및 목적",
                "정보 공개 대상과 시점",
                "보유 및 파기",
                "이용자 권리",
                "문의처",
              ].map((x, i) => (
                <a href={`#legal-${i}`} key={x}>
                  {x}
                </a>
              ))}
            </nav>
            <article className="svc-panel svc-legal-body">
              <div className="svc-policy-meta">
                <Status tone="amber">검토용 예시</Status>
                <span>버전 0.1</span>
                <span>예시 시행일 2026.12.01</span>
              </div>
              <h2>개인정보 처리방침</h2>
              <p>
                바톤은 학원과 강사가 필요한 조건을 확인하고, 상호 동의에 따라
                면접과 채용을 진행할 수 있도록 돕는 비공개 매칭 서비스입니다. 본
                문서는 화면 디자인을 위한 예시이며 정식 정책이 아닙니다.
              </p>
              <h3 id="legal-0">수집 항목 및 목적</h3>
              <div
                className="svc-table-wrap"
                role="region"
                aria-labelledby="legal-0"
                tabIndex={0}
              >
                <table aria-labelledby="legal-0">
                  <thead>
                    <tr>
                      {collectionFields.map((field) => (
                        <th key={field} scope="col">
                          {field}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {collectionRows.map((row) => (
                      <tr key={row[0]}>
                        {row.map((value, index) => (
                          <td key={collectionFields[index]}>
                            <span
                              className="svc-collection-label"
                              aria-hidden="true"
                            >
                              {collectionFields[index]}
                            </span>
                            {value}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 id="legal-1">정보 공개 대상과 시점</h3>
              <p>
                강사가 선택한 면접 일정을 원장이 확정하고 학원과 강사가 각각
                공개에 동의한 이후에만, 상대방에게 이름·연락처·상세 장소 등
                필요한 정보를 공개하는 것을 원칙으로 합니다. 동의 전 화면에는
                강사 이름, 실제 학원명, 상세 주소, 전화번호가 표시되지 않습니다.
              </p>
              <h3 id="legal-2">보유 및 파기</h3>
              <p>
                목적 달성 또는 탈퇴 요청 시 관련 법령의 보관 의무를 확인한 뒤
                지체 없이 파기하는 것을 기준으로 합니다. 실제 보유 기간은 법률
                검토 후 확정해야 합니다.
              </p>
              <h3 id="legal-3">이용자 권리</h3>
              <p>
                이용자는 개인정보 열람, 정정, 삭제, 처리 정지를 요청할 수
                있습니다. 서비스 운영자는 본인 확인 후 관련 절차를 안내합니다.
              </p>
              <h3 id="legal-4">문의처</h3>
              <p>
                개인정보 관련 문의는{" "}
                <a href={support.emailHref}>{support.email}</a>로 보내 주세요.
              </p>
            </article>
          </div>
        ) : (
          <section className="svc-panel svc-legal-body">
            {current === "terms" ? (
              <>
                <h2>서비스 이용약관</h2>
                <p>서비스 이용약관은 준비 중입니다.</p>
              </>
            ) : (
              <>
                <h2>고객센터 문의</h2>
                <p>궁금한 점을 전화나 이메일로 문의해 주세요.</p>
                <div className="svc-legal-contact">
                  <a href={support.phoneHref}>전화 {support.phone}</a>
                  <a href={support.emailHref}>이메일 {support.email}</a>
                </div>
              </>
            )}
            <BackButton />
          </section>
        )}
      </main>
    </>
  );
}
