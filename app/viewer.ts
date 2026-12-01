import { headers } from "next/headers";
import { accountScope, type Viewer } from "../lib/identity";
export async function viewer(): Promise<Viewer | null> {
  const h = await headers();
  const owner = h.get("oai-authenticated-user-id");
  if (!owner) return null;
  let name = h.get("oai-authenticated-user-full-name") ?? "";
  if (
    h.get("oai-authenticated-user-full-name-encoding") ===
    "percent-encoded-utf8"
  ) {
    try {
      name = decodeURIComponent(name);
    } catch {
      name = "";
    }
  }
  return {
    scope: await accountScope(owner),
    name: name.trim().split(/\s+/)[0]?.slice(0, 30) || "Learner",
  };
}
