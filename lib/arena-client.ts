import { scopedFetch } from "./local-practice";

export async function arenaApi<T>(path: string, body?: object): Promise<T> {
  const r = await scopedFetch(
    "/api/arena" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (!r.ok) {
    const result = (await r.json()) as { error?: string };
    throw Error(result.error ?? "Could not load the arena.");
  }
  return (await r.json()) as T;
}
