/** 공개 본문을 가리지 않도록 요청별 로딩이 필요한 구간에서만 사용한다. */
export default function Loading() {
  return (
    <p className="route-loading" role="status">
      화면을 불러오는 중입니다.
    </p>
  );
}
