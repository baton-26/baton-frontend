import { currentMember } from "../_lib/member-state";
import { noticeFeed } from "../_lib/notice-feed";

/** 공용 헤더에 현재 세션의 읽지 않은 건수만 제공한다. */
export async function GET() {
  const member = await currentMember();
  const count = member
    ? (await noticeFeed(member)).filter((item) => !item.read).length
    : 0;
  return Response.json(
    { count },
    { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } },
  );
}
