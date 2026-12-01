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
export async function verifiedOwner(req: Request) {
  const owner = req.headers.get("oai-authenticated-user-id");
  if (!owner) return null;
  const expected = req.headers.get("x-number-studio-account");
  return expected && expected !== (await accountScope(owner)) ? null : owner;
}
