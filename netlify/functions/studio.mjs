import { createHash } from "node:crypto";
import postgres from "postgres";
import { getConnectionString } from "@netlify/database";
import { accountApi, guestApi, result } from "../../standalone/account-api.mjs";

let database;
export default async function handler(request, context) {
  const path = new URL(request.url).pathname;
  if (!["GET","POST"].includes(request.method)) return result({error:"Method unavailable."},405);
  if(path==="/api/arena" && request.method==="POST" && request.headers.has("x-family-seat")) {
    database ??= postgres(getConnectionString(), {max:2, idle_timeout:15, prepare:false});
    return guestApi(request,database);
  }
  const bearer = request.headers.get("authorization");
  if (!bearer && path === "/api/account") return result({scope:"guest"});
  if (!bearer || !/^Bearer [a-zA-Z0-9_.-]{12,8192}$/.test(bearer)) return result({error:"Sign in to continue."},401);
  // Netlify supplies this project's URL in the server-side invocation context.
  const identityUrl = new URL("/.netlify/identity/user", context.site.url);
  const verification = await fetch(identityUrl,{headers:{Authorization:bearer},redirect:"error"});
  if (!verification.ok) return result({error:"Please sign in again."},401);
  const identity = await verification.json();
  if (typeof identity.id !== "string" || !/^[a-f0-9-]{36}$/i.test(identity.id)) return result({error:"Account unavailable."},401);
  const scope=createHash("sha256").update("NumberSense/"+context.site.id+"/"+identity.id).digest("hex");
  if (path === "/api/account") return result({scope});
  if (request.headers.get("x-number-studio-account") !== scope) return result({error:"Reload to use the current account."},401);
  database ??= postgres(getConnectionString(), {max:2, idle_timeout:15, prepare:false});
  return accountApi(request, database, scope);
}
export const config = { path: "/api/*" };
