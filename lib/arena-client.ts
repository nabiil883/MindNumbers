import { scopedFetch } from "./local-practice";
import type { RaceMode } from "./arena-model";

export class ArenaError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function arenaApi<T>(path: string, body?: object): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await scopedFetch("/api/arena" + path, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      cache: "no-store",
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
      throw new ArenaError(
        typeof result === "object" && result && "error" in result && typeof result.error === "string"
          ? result.error
          : "The Arena lost its connection. Please try again.",
        response.status,
      );
    }
    return result as T;
  } catch (error) {
    if (error instanceof ArenaError) throw error;
    throw new ArenaError("The Arena lost its connection. Please try again.", 0);
  } finally {
    clearTimeout(timeout);
  }
}

export function startRace(
  code: string,
  mode: RaceMode,
  seconds: number,
  level: number,
) {
  return arenaApi<{ id: string }>("", {
    action: "createRace",
    code,
    mode,
    seconds,
    level,
    id: crypto.randomUUID(),
  });
}
