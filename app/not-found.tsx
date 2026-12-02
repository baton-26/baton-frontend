import Link from "next/link";
/** 제공하는 예시가 없는 주소에서 홈으로 돌아갈 수 있게 한다. */
export default function NotFound() {
  return (
    <main className="missing-page">
      <h1>페이지를 찾을 수 없어요</h1>
      <Link href="/">바톤 홈으로 이동</Link>
    </main>
  );
}
