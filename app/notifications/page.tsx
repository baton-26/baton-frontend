import { PrivatePage } from "@/app/_lib/private-page";
import { NotificationInbox } from "@/components/member/notification-inbox";
import { MemberPages } from "@/components/member/member-pages";
import { previewOptions } from "@/app/_preview";

/** 알림함 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/notifications">) {
  const { role, state, tab } = await previewOptions(searchParams);
  return (
    <MemberPages path="/notifications" state={state} tab={tab} role={role} />
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/notifications">) {
  return (
    <PrivatePage
      path="/notifications"
      searchParams={props.searchParams}
      member={<NotificationInbox search={props.searchParams} />}
    >
      <Screen {...props} />
    </PrivatePage>
  );
}
