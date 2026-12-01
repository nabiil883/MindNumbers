export type Viewer = { scope: string; name: string };
export async function accountScope(owner: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("number-studio/" + owner),
  );
  return Array.from(new Uint8Array(bytes), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
export async function requestOwner(req: Request) {
  const bearer = req.headers.get("authorization");
  if (!bearer) return req.headers.get("oai-authenticated-user-id");
  if (!/^Bearer [A-Za-z0-9_.-]{12,8192}$/.test(bearer)) return null;
  const { env } = await import("cloudflare:workers");
  const settings = env as { NUMBERSENSE_NETLIFY_SITE_ID?: string; NUMBERSENSE_NETLIFY_HOST?: string };
  const siteId = settings.NUMBERSENSE_NETLIFY_SITE_ID;
  const host = settings.NUMBERSENSE_NETLIFY_HOST;
  if (!host || !/^[a-z0-9-]+\.netlify\.app$/.test(host)) return null;
  if (!siteId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(siteId)) return null;
  const result = await fetch("https://" + host + "/.netlify/identity/user", {
    headers: { Authorization: bearer }, redirect: "error",
  });
  if (!result.ok) return null;
  const user = await result.json() as { id?: string };
  return user.id && /^[a-z0-9-]{1,128}$/i.test(user.id) ? "netlify/" + siteId + "/" + user.id : null;
}
export async function verifiedOwner(req: Request) {
  const owner = await requestOwner(req);
  if (!owner) return null;
  const expected = req.headers.get("x-number-studio-account");
  return expected && expected !== (await accountScope(owner)) ? null : owner;
}
