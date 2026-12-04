import { path, strategy, supported, submitted } from "./guide-maths";
import { solved } from "./guide";
import { z } from "zod";
import type { Entry } from "./maths";
import { lessonById } from "./curriculum";
import { placementStep } from "./progression";
const operation = z.enum(["add", "sub", "mul", "div", "pct", "sq", "root"]);
const number = z.number().finite().min(0).max(1000000);
const problem = z
  .object({ op: operation, a: number, b: number })
  .refine((q) => q.op !== "div" || q.b > 0);
export const entry = z.object({
  memory: z
    .object({
      skill: z.string().max(40),
      confidence: z.enum(["guess", "unsure", "sure"]).nullable(),
      applied: z.boolean(),
      retry: z
        .object({ q: problem, given: z.number().finite().min(-1e9).max(1e9) })
        .optional(),
    })
    .optional(),
  q: problem,
  level: z.number().int().min(1).max(6).optional(),
  given: z.number().finite().min(-1e9).max(1e9).nullable(),
  ms: z.number().int().min(0).max(31_536_000_000),
  hinted: z.boolean(),
});
export const validSession = z
  .object({
    id: z.string().uuid(),
    mode: z.enum([
      "daily",
      "custom",
      "focus",
      "tutor",
      "memory",
      "visual",
      "guided",
      "reason",
      "sprint",
      "review",
      "coach",
      "lesson",
      "placement",
      "example",
    ]),
    cfg: z.object({
      level: z.number().int().min(1).max(6),
      ops: z.array(operation).min(1).max(7),
      count: z.number().int().min(1).max(1500),
      scale: z.literal(2).optional(),
      lessonId: z.string().max(40).optional(),
      focus: problem.optional(),
      visual: z
        .object({
          demo: z.number().int().min(0).max(4),
          practice: problem,
          choice: problem,
          slot: z.number().int().min(0).max(1),
          foil: z.number().int().min(0).max(1),
          selected: z.number().int().min(0).max(1),
          given: z.number().finite().min(-1e9).max(1e9).nullable(),
          hint: z.boolean(),
          note: z.string().max(500),
        })
        .optional(),
      guided: z
        .object({
          skill: z.string().max(40),
          source: problem,
          course: z.boolean(),
          recall: z.boolean(),
          turns: z
            .array(
              z.object({
                tries: z.array(z.string().min(1).max(96)).max(8),
                help: z.number().int().min(0).max(2),
                why: z.boolean().optional(),
                shown: z.boolean(),
              }),
            )
            .max(5),
        })
        .optional(),
      reason: z
        .object({
          lesson: z.string().max(40),
          source: problem,
          wrong: z.number().int().min(0).max(2),
          picked: z.number().int().min(0).max(2),
          choice: z.number().int().min(0).max(2),
          repair: z.number().finite().min(-1e9).max(1e9).nullable(),
          helped: z.boolean(),
          reflection: z.string().max(400).optional(),
        })
        .optional(),
      duration: z.number().int().min(0).max(120),
    }),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    finished: z.number().int().positive().max(4102444800000),
    elapsed: z.number().int().nonnegative().max(31_536_000_000),
    entries: z.array(entry).min(1).max(1500),
    complete: z.boolean(),
  })
  .superRefine((round, ctx) => {
    if (round.mode === "memory" || round.entries.some((e) => e.memory)) {
      const c = round.cfg;
      if (
        round.mode !== "memory" ||
        ![3, 6, 9].includes(c.count) ||
        round.complete !== (round.entries.length === c.count) ||
        round.entries.length > c.count ||
        c.lessonId ||
        c.guided ||
        c.reason ||
        c.visual ||
        c.focus ||
        round.entries.some((e) => {
          const l = lessonById(e.memory?.skill);
          return (
            !l ||
            l.level !== e.level ||
            l.level > c.level ||
            !c.ops.includes(l.op) ||
            [e.q, ...(e.memory?.retry ? [e.memory.retry.q] : [])].some(
              (q) => q.op !== l.op || !supported(q),
            )
          );
        })
      )
        ctx.addIssue({ code: "custom", message: "Invalid mixed review." });
    }
    if (
      round.mode === "focus" &&
      (!round.cfg.focus ||
        round.cfg.count !== 5 ||
        round.entries.length > 5 ||
        (round.complete && round.entries.length !== 5) ||
        round.entries.some((e) => e.q.op !== round.cfg.focus?.op))
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Invalid match practice round.",
      });
    }
    if (
      round.mode === "tutor" &&
      (round.cfg.count !== 8 ||
        round.entries.length > 8 ||
        (round.complete && round.entries.length !== 8) ||
        round.entries.some(
          (e) => !e.level || Math.abs(e.level - round.cfg.level) > 1,
        ))
    )
      ctx.addIssue({ code: "custom", message: "Invalid adaptive round." });
    if (round.mode === "visual" || round.cfg.visual) {
      const l = lessonById(round.cfg.lessonId),
        v = round.cfg.visual,
        e = round.entries[0];
      if (
        round.mode !== "visual" ||
        !l ||
        !v ||
        !e ||
        !round.complete ||
        round.cfg.count !== 1 ||
        round.entries.length !== 1 ||
        round.cfg.level !== l.level ||
        e.level !== l.level ||
        round.cfg.ops.length !== 1 ||
        round.cfg.ops[0] !== l.op ||
        [v.practice, v.choice, e.q].some((q) => q.op !== l.op || !supported(q))
      )
        ctx.addIssue({ code: "custom", message: "Invalid visual lesson." });
    }
    if (round.mode === "guided" || round.cfg.guided) {
      const g = round.cfg.guided,
        e = round.entries[0],
        l = lessonById(g?.skill);
      const bad = () =>
        ctx.addIssue({ code: "custom", message: "Invalid coaching session." });
      if (
        round.mode !== "guided" ||
        !g ||
        !round.complete ||
        round.cfg.count !== 1 ||
        round.entries.length !== 1 ||
        !e ||
        e.level !== round.cfg.level ||
        !supported(g.source) ||
        !supported(e.q) ||
        e.q.op !== g.source.op ||
        round.cfg.ops.length !== 1 ||
        round.cfg.ops[0] !== e.q.op ||
        (g.course
          ? !l || l.level !== round.cfg.level || l.op !== e.q.op
          : g.skill !== strategy(g.source))
      ) {
        bad();
        return;
      }
      const steps = g.recall ? [] : path(g.skill, g.source);
      if (
        g.turns.length !== steps.length ||
        g.turns.some(
          (t, i) =>
            !solved(steps[i], t) ||
            t.tries.some((x) => {
              const v = submitted(x);
              return "error" in v && !v.mismatch;
            }),
        )
      )
        bad();
    }
    if (round.mode === "reason" || round.cfg.reason) {
      const r = round.cfg.reason,
        l = lessonById(r?.lesson);
      if (
        round.mode !== "reason" ||
        !r ||
        !l ||
        !round.complete ||
        round.cfg.count !== 1 ||
        round.entries.length !== 1 ||
        round.cfg.level !== l.level ||
        r.source.op !== l.op ||
        round.entries[0].q.op !== l.op ||
        round.entries[0].level !== l.level
      ) {
        ctx.addIssue({ code: "custom", message: "Invalid reasoning check." });
      }
    }
    if (round.mode !== "placement") return;
    const checked: Entry[] = [];
    for (const item of round.entries) {
      const step = placementStep(checked);
      if (step.done || item.level !== step.level || item.hinted) {
        ctx.addIssue({
          code: "custom",
          message: "Unexpected placement stage.",
        });
        return;
      }
      checked.push(item);
    }
    const step = placementStep(checked);
    if (
      round.complete !== step.done ||
      (round.complete && round.cfg.level !== step.assigned)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Placement result does not match the recorded answers.",
      });
    }
  });
