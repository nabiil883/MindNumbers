const routes = new Set(["/api/account", "/api/arena", "/api/practice", "/api/stages", "/api/learning"]);
export default async function handler(request) {
  const url = new URL(request.url);
  const origin = process.env.NUMBERSENSE_API_ORIGIN;
  if (!origin) {
    if (url.pathname === "/api/account" && !request.headers.has("authorization"))
      return Response.json({scope:"guest"}, {headers:{"Cache-Control":"private, no-store"}});
    return Response.json({error:"Account service unavailable"}, {status:503});
  }
  const base = new URL(origin);
  if (base.protocol !== "https:") return new Response(null, {status:503});
  if (url.pathname === "/account/chatgpt") {
    const target = new URL("/login", base);
    if (url.searchParams.get("next") === "arena") target.searchParams.set("next","arena");
    return Response.redirect(target, 302);
  }
  if (!routes.has(url.pathname)) return new Response(null,{status:404});
  if (!["GET","POST"].includes(request.method)) return new Response(null,{status:405});
  const headers = new Headers();
  for (const key of ["authorization", "content-type", "x-number-studio-account"]) {
    const value = request.headers.get(key);
    if (value) headers.set(key,value);
  }
  const result = await fetch(new URL(url.pathname + url.search, base), {
    method: request.method, headers, body: request.method === "POST" ? await request.text() : undefined,
    redirect:"error",
  });
  return new Response(result.body, {status: result.status, headers: {
    "Content-Type":"application/json", "Cache-Control":"private, no-store",
  }});
}
export const config = {path:["/api/*","/account/chatgpt"]};
