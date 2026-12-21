import "@/components/public-job-board.css";

/** 공고를 찾을 수 없는 경우에도 회원 조회 없이 공통 게시판 스타일을 적용한다. */
export default function JobsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="jb">{children}</div>;
}
