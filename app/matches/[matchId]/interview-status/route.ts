import { interviewAccess } from "../../_lib/interview-access";
import { hasDisclosure } from "../../_lib/interview-change";

/** 열린 면접 화면이 권한 변경을 확인한다. 조회에는 상대 연락처나 저장 동작이 없다. */
export async function GET(
  _request: Request,
  context: RouteContext<"/matches/[matchId]/interview-status">,
) {
  const { matchId } = await context.params;
  const access = await interviewAccess(matchId);
  const headers = { "Cache-Control": "private, no-store" };
  if (!access) return new Response(null, { status: 404, headers });
  return Response.json(
    {
      revision: access.state.revision,
      role: access.role,
      contact: hasDisclosure(access.state),
    },
    { headers },
  );
}
