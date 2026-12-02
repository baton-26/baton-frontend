/** 페이지 상태를 읽는 동안 보조기기에 진행 상태를 알린다. */
export default function Loading() {
  return (
    <p className="route-loading" role="status">
      화면을 불러오는 중입니다.
    </p>
  );
}
