import { PrivatePage } from "../_lib/private-page";
import { MemberInterviews } from "@/components/member/member-interviews";
/** 개인 면접의 주소는 식별에만 쓰고 권한은 실제 세션과 서버에서 확인한다. */
export default function Page(props: PageProps<"/interviews">) {
  return (
    <PrivatePage
      path="/interviews"
      searchParams={props.searchParams}
      member={<MemberInterviews search={props.searchParams} />}
    >
      <p>실제 회원으로 로그인한 뒤 이용해 주세요.</p>
    </PrivatePage>
  );
}
