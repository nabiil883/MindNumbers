import deepMaterial from "../../lib/deep-material.json";
import { studyLinks } from "../../lib/study-links";
import {
  stageTimeline,
  stageLabel,
  promotionEvidence,
} from "../../lib/progression";
import { getStageChanges, lastPlacement } from "../../lib/records";
import { z } from "zod";
import { books, lessons } from "../../lib/curriculum";
import { coachingContext, recommend } from "../../lib/study-plan";
import { entry, getSessions, saveSession } from "../../lib/records";
import { brief, utcDay } from "../../lib/maths";
import type { Session } from "../../lib/maths";
export const dynamic = "force-dynamic";
const tools = [
  {
    name: "get_maths_coaching_brief",
    description:
      "Read the signed-in learner’s Number Studio results, book-guided lessons and recommended drills before teaching.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "record_coached_round",
    description:
      "Save a real arithmetic round completed in chat at the learner’s request. Use the same UUID on retry. Only record the learner’s actual answers; ms=0 when response time is unknown. Percent means a percent of b; squares and nearest-integer square roots use b=0. Set hinted only for a hint before the answer.",
    inputSchema: {
      type: "object",
      required: ["id", "level", "entries"],
      properties: {
        id: { type: "string", format: "uuid" },
        level: { type: "integer", minimum: 1, maximum: 6 },
        entries: {
          type: "array",
          minItems: 1,
          maxItems: 40,
          items: {
            type: "object",
            required: ["q", "given", "hinted", "ms"],
            properties: {
              q: {
                type: "object",
                required: ["op", "a", "b"],
                properties: {
                  op: {
                    type: "string",
                    enum: ["add", "sub", "mul", "div", "pct", "sq", "root"],
                  },
                  a: { type: "number" },
                  b: { type: "number" },
                },
              },
              given: { type: ["number", "null"] },
              hinted: { type: "boolean" },
              ms: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
    },
  },
];
export async function POST(req: Request) {
  const parsedRpc = z
    .object({
      jsonrpc: z.literal("2.0"),
      id: z.union([z.string(), z.number(), z.null()]).optional(),
      method: z.string(),
      params: z
        .object({
          name: z.string().optional(),
          protocolVersion: z.string().optional(),
          arguments: z.unknown().optional(),
        })
        .optional(),
    })
    .safeParse(await req.json().catch(() => null));
  const rpc = parsedRpc.success ? parsedRpc.data : null;
  if (!rpc || rpc.jsonrpc !== "2.0")
    return Response.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid request" },
      },
      { status: 400 },
    );
  const reply = (result: unknown) =>
    Response.json({ jsonrpc: "2.0", id: rpc.id ?? null, result });
  const error = (message: string, code = -32602) =>
    Response.json({
      jsonrpc: "2.0",
      id: rpc.id ?? null,
      error: { code, message },
    });
  const content = (text: string, isError = false) =>
    reply({ content: [{ type: "text", text }], isError });
  if (rpc.method === "server/discover")
    return reply({
      supportedVersions: ["2026-07-28"],
      capabilities: { tools: {} },
    });
  if (rpc.method === "initialize")
    return reply({
      protocolVersion: rpc.params?.protocolVersion ?? "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "Number Studio", version: "2.0" },
    });
  if (rpc.method === "notifications/initialized")
    return new Response(null, { status: 202 });
  if (rpc.method === "tools/list") return reply({ tools });
  if (rpc.method !== "tools/call") return error("Unknown method", -32601);
  const owner = req.headers.get("oai-authenticated-user-id");
  if (!owner) return content("Sign in to access your practice records.", true);
  if (rpc.params?.name === "get_maths_coaching_brief") {
    const [list, changes, placements] = await Promise.all([
      getSessions(owner, 100),
      getStageChanges(owner),
      lastPlacement(owner),
    ]);
    const timeline = stageTimeline(placements, changes);
    const level =
      timeline[0]?.level ??
      list.find((s) => ["daily", "custom", "sprint"].includes(s.mode))?.cfg
        .level ??
      1;
    const plan = recommend(list, level, Date.now(), !!timeline.length);
    const lesson =
      plan.lesson ??
      lessons.find((l) => l.level === level && l.op === plan.op) ??
      lessons.find((l) => l.level === level)!;
    return content(
      JSON.stringify({
        brief:
          brief(list) +
          "\n" +
          coachingContext(
            list,
            level,
            Date.now(),
            list[0],
            timeline.length > 0,
          ),
        currentStage: stageLabel(level),
        latestLevelChange: timeline[0] ?? null,
        progression: promotionEvidence(list, level),
        recommendation: {
          title: plan.title,
          reason: plan.reason,
          action: plan.action,
        },
        suggestedLesson: {
          title: lesson.title,
          source: books[lesson.book].title,
          author: books[lesson.book].author,
          reading: books[lesson.book].url,
          use: lesson.use,
          principle: lesson.why,
          example: lesson.example,
          worked: lesson.work(lesson.example).steps,
          teachBack: lesson.explain,
          furtherStudy: studyLinks(lesson.id),
          deepDive: deepMaterial[lesson.id as keyof typeof deepMaterial],
        },
        curriculum: lessons.map((l) => ({
          id: l.id,
          resources: studyLinks(l.id),
          title: l.title,
          stage: l.stage,
          book: books[l.book].title,
          link:
            "https://kaafi-number-studio.akyar883.chatgpt.site/#lesson/" + l.id,
        })),
        recent: list.slice(0, 5).map((s) => ({
          id: s.id,
          mode: s.mode,
          level: s.cfg.level,
          day: s.day,
          complete: s.complete,
          entries: s.entries.slice(-30),
        })),
      }),
    );
  }
  if (rpc.params?.name === "record_coached_round") {
    const parsed = z
      .object({
        id: z.string().uuid(),
        level: z.number().int().min(1).max(6),
        entries: z.array(entry).min(1).max(40),
      })
      .safeParse(rpc.params.arguments);
    if (!parsed.success)
      return content("Check the format of each answer and round ID.", true);
    const { id, level, entries } = parsed.data,
      finished = Date.now();
    const round: Session = {
      id,
      mode: "coach",
      day: utcDay(finished),
      finished,
      elapsed: entries.reduce((n, e) => n + e.ms, 0),
      complete: true,
      cfg: {
        level,
        ops: [...new Set(entries.map((e) => e.q.op))],
        count: entries.length,
        duration: 0,
      },
      entries,
    };
    const saved = await saveSession(owner, round);
    return content(
      "Recorded " + saved.entries.length + " answers. Round " + saved.id + ".",
    );
  }
  return content("Unknown tool", true);
}
