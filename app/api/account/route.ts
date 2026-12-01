import { accountScope, requestOwner } from "../../../lib/identity";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const owner = await requestOwner(req);
  return Response.json(
    { scope: owner ? await accountScope(owner) : "guest" },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
