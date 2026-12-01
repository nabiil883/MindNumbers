import { accountScope } from "../../../lib/identity";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const owner = req.headers.get("oai-authenticated-user-id");
  return Response.json(
    { scope: owner ? await accountScope(owner) : "guest" },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
