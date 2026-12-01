import { accountFetch } from "./request-account";
import type { Session } from "./maths";
let scope = "";
const storagePrefix = () => "numberstudio.v5:" + scope + ":";
export function scopedFetch(path: string, options: RequestInit = {}) {
  if (!scope || scope === "guest")
    return Promise.reject(new Error("Sign in to sync."));
  const headers = new Headers(options.headers);
  headers.set("x-number-studio-account", scope);
  return accountFetch(path, { ...options, headers });
}
export async function prepareAccount(account: string) {
  scope = account;
  try {
    if (account === "guest" || readLocal("legacy-copied", false)) return;
    const keys = Object.keys(localStorage).filter((k) =>
      k.startsWith("numberstudio:"),
    );
    if (!keys.some((k) => k.startsWith("numberstudio:session:"))) return;
    const response = await scopedFetch("/api/practice?offset=0", {
      cache: "no-store",
    });
    if (!response.ok) return;
    const page: { sessions: Session[] } = await response.json();
    if (
      scope !== account ||
      !page.sessions.some((s) => keys.includes("numberstudio:session:" + s.id))
    )
      return;
    for (const k of keys) {
      const dest = storagePrefix() + k.slice("numberstudio:".length);
      if (localStorage.getItem(dest) === null)
        localStorage.setItem(dest, localStorage.getItem(k)!);
    }
    setLocal("legacy-copied", true);
  } catch {
    /* Cloud records remain available when device storage is unavailable. */
  }
}
export function readLocal<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem(storagePrefix() + key) || "null") ??
      fallback
    );
  } catch {
    return fallback;
  }
}
export function setLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(storagePrefix() + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function localHistory(): Session[] {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(storagePrefix() + "session:"))
      .map((k) => JSON.parse(localStorage.getItem(k)!))
      .sort((a, b) => b.finished - a.finished);
  } catch {
    return [];
  }
}
export function saveLocally(s: Session) {
  const stored = setLocal("session:" + s.id, s);
  return !!(stored && setLocal("pending:" + s.id, true));
}
export function mergeHistory(...lists: Session[][]) {
  const all = new Map<string, Session>();
  for (const list of lists) for (const s of list) all.set(s.id, s);
  return [...all.values()].sort((a, b) => b.finished - a.finished);
}
export async function syncHistory(): Promise<Session[]> {
  const local = localHistory();
  for (const s of local) {
    if (localStorage.getItem(storagePrefix() + "pending:" + s.id)) {
      const res = await scopedFetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(s),
      });
      if (!res.ok) throw new Error("sync unavailable");
      localStorage.removeItem(storagePrefix() + "pending:" + s.id);
    }
  }
  const remote: Session[] = [];
  let offset: number | null = 0;
  while (offset !== null) {
    const response: Response = await scopedFetch(
      "/api/practice?offset=" + offset,
      {
        cache: "no-store",
      },
    );
    if (!response.ok) throw new Error("sync unavailable");
    const page: { sessions: Session[]; next: number | null } =
      await response.json();
    remote.push(...page.sessions);
    offset = page.next;
  }
  for (const s of remote) setLocal("session:" + s.id, s);
  return mergeHistory(localHistory(), remote);
}

import type { StageChange } from "./progression";
export function stageHistory(): StageChange[] {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(storagePrefix() + "stage:"))
      .map((k) => JSON.parse(localStorage.getItem(k)!));
  } catch {
    return [];
  }
}
export function saveStageLocally(c: StageChange) {
  return (
    setLocal("stage-pending:" + c.id, true) && setLocal("stage:" + c.id, c)
  );
}
export async function syncStages(): Promise<StageChange[]> {
  for (const c of stageHistory()) {
    const pending = storagePrefix() + "stage-pending:" + c.id;
    if (!localStorage.getItem(pending)) continue;
    const r = await scopedFetch("/api/stages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(c),
    });
    if (!r.ok) throw Error("Level sync unavailable");
    localStorage.removeItem(pending);
  }
  const res = await scopedFetch("/api/stages", { cache: "no-store" });
  if (!res.ok) throw Error("Level sync unavailable");
  const remote: StageChange[] = await res.json();
  for (const c of remote) setLocal("stage:" + c.id, c);
  return [
    ...new Map([...remote, ...stageHistory()].map((c) => [c.id, c])).values(),
  ];
}
