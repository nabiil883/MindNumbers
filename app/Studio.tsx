"use client";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  Trophy,
  BookOpen,
  BarChart3,
  Sparkles,
  ChevronLeft,
  Check,
  CalendarDays,
  SlidersHorizontal,
  Timer,
  RotateCcw,
  Lightbulb,
  Play,
  ListChecks,
  Clock3,
  Flag,
  X,
  Flame,
  Layers3,
  Goal,
  Pencil,
  CheckCircle2,
  Settings2,
  GraduationCap,
  Bell,
} from "lucide-react";
import {
  Dashboard,
  Progress,
  Worksheet,
  ConfigForm,
  CoachLink,
  Copy,
  timeLabel,
  longDate,
} from "../components/Widgets";
import {
  levels,
  allowed,
  operations,
  signs,
  modes,
  utcDay,
  deck,
  method,
  prompt,
  answer,
  right,
  reviewQueue,
  brief,
  dailyConfig,
  correctCount,
  parseAnswer,
} from "../lib/maths";
import type { Config, Session, Mode, Problem, Entry } from "../lib/maths";
import {
  localHistory,
  mergeHistory,
  readLocal,
  saveLocally,
  setLocal,
  syncHistory,
  stageHistory,
  saveStageLocally,
  syncStages,
  prepareAccount,
  scopedFetch,
} from "../lib/local-practice";

import {
  Academy,
  LessonPage,
  Recommendation,
  Reminders,
  Resources,
} from "../components/Academy";
import {
  lessons,
  lessonById,
  readingBrief,
  lessonDeck,
  lessonMethod,
  application,
  type Lesson,
} from "../lib/curriculum";
import {
  recommend,
  pace,
  seconds,
  lessonState,
  coachingContext,
  type Plan,
} from "../lib/study-plan";
import {
  historyAt,
  placementQuestion,
  placementStep,
  stageLabel,
  stageTimeline,
  type StageChange,
} from "../lib/progression";
import { StageProgress } from "../components/StageProgress";
import { SprintComparison } from "../components/Sprints";
import {
  FocusResult,
  RecallCard,
  type PracticeActions,
} from "../components/MatchPractice";
import {
  focusDeck,
  focusId,
  focusSchedule,
  relatedLesson,
} from "../lib/match-practice";
import { Arena } from "../components/Arena";
import { Journey } from "../components/Journey";
import { accountFetch } from "../lib/request-account";
import type { Viewer } from "../lib/identity";
type View =
  | "arena"
  | "learn"
  | "lesson"
  | "resources"
  | "reminders"
  | "practice"
  | "progress"
  | "coach"
  | "setup"
  | "round"
  | "results"
  | "worksheet";
type Active = {
  id: string;
  mode: Mode;
  cfg: Config;
  day: string;
  started: number;
  since: number;
  qs: Problem[];
  entries: Entry[];
  graded: boolean;
  hinted: boolean;
  interrupted?: boolean;
};
type SavedDrill = { name: string; cfg: Config };
const defaults: Config = {
  level: 3,
  ops: ["add", "sub", "mul", "div"],
  count: 10,
  duration: 60,
};
const id = () => crypto.randomUUID();
const todayLabel = (v: View) =>
  v === "arena" || v === "progress" || v === "coach"
    ? v
    : v === "learn" || v === "lesson" || v === "resources"
      ? "learn"
      : v === "reminders"
        ? "coach"
        : "practice";

export default function Studio({ user }: { user: Viewer | null }) {
  const [prepared, setPrepared] = useState("");
  const scope = user?.scope ?? "guest";
  useEffect(() => {
    let live = true;
    prepareAccount(scope).then(() => {
      if (live) setPrepared(scope);
    });
    return () => {
      live = false;
    };
  }, [scope]);
  useEffect(() => {
    async function recheck() {
      try {
        const r = await accountFetch("/api/account", { cache: "no-store" });
        if (r.ok && ((await r.json()) as { scope: string }).scope !== scope)
          window.location.reload();
      } catch {
        /* Continue offline in the last verified account. */
      }
    }
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    return () => {
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
    };
  }, [scope]);
  return prepared === scope ? (
    <Home key={scope} user={user} />
  ) : (
    <main className="shell" aria-busy="true">
      <h1>Opening your studio…</h1>
    </main>
  );
}
function Home({ user }: { user: Viewer | null }) {
  const studioOrigin =
    typeof window === "undefined" ? "" : window.location.origin;
  const [ready, setReady] = useState(false),
    [now, setNow] = useState(0),
    [view, setView] = useState<View>("practice");
  const [selected, setSelected] = useState<Lesson>(lessons[0]);
  const [sprintFeedback, setSprintFeedback] = useState("");
  const [data, setData] = useState<Session[]>([]),
    [active, setActive] = useState<Active | null>(null),
    [result, setResult] = useState<Session | null>(null);
  const [setup, setSetup] = useState<"custom" | "sprint" | "review">("custom"),
    [cfg, setCfg] = useState<Config>(defaults),
    [legacyLevel, setLegacyLevel] = useState<number | null>(null);
  const [changes, setChanges] = useState<StageChange[]>([]);
  const timeline = useMemo(() => stageTimeline(data, changes), [data, changes]);
  const level =
    timeline[0]?.level ??
    legacyLevel ??
    data.find((s) => ["daily", "custom", "sprint"].includes(s.mode))?.cfg
      .level ??
    1;
  const [pendingStart, setPendingStart] = useState<{
    mode: Mode;
    c: Config;
    qs?: Problem[];
    promotion?: boolean;
  } | null>(null);
  const [saved, setSaved] = useState<SavedDrill[]>([]),
    [presetName, setPresetName] = useState(""),
    [worksheet, setWorksheet] = useState<Problem[]>([]),
    [sheetBack, setSheetBack] = useState<View>("setup");
  const [value, setValue] = useState(""),
    [error, setError] = useState(""),
    [sync, setSync] = useState(""),
    [endAsk, setEndAsk] = useState(false);
  const answerField = useRef<HTMLInputElement>(null),
    nextField = useRef<HTMLButtonElement>(null),
    finishing = useRef(false);
  const navigate = (v: View, lesson?: Lesson, session = result) => {
    setPendingStart(null);
    if (lesson) setSelected(lesson);
    if (active && view === "round" && v !== "round" && !active.graded)
      setActive((a) => (a ? { ...a, interrupted: true } : a));
    const hash =
      v === "lesson"
        ? "lesson/" + (lesson ?? selected).id
        : v === "results" && session
          ? "results/" + session.id
          : v;
    if (window.location.hash !== "#" + hash)
      window.history.pushState(null, "", "#" + hash);
    setView(v);
    setError("");
    setEndAsk(false);
    window.scrollTo(0, 0);
  };
  const openLesson = (l: Lesson) => navigate("lesson", l);
  function routeFromHash() {
    const [v, id] = window.location.hash.slice(1).split("/");
    if (v === "lesson" && lessonById(id)) {
      setSelected(lessonById(id)!);
      setView("lesson");
    } else if (v === "results") {
      setResult(
        id
          ? readLocal<Session | null>("session:" + id, null)
          : (localHistory()[0] ?? null),
      );
      setView("results");
    } else if (
      [
        "practice",
        "learn",
        "coach",
        "arena",
        "progress",
        "resources",
        "reminders",
      ].includes(v)
    )
      setView(v as View);
    else if (v === "setup") {
      setSetup(readLocal("setup-mode", "custom"));
      setView("setup");
    } else if (v === "worksheet") {
      const sheet = readLocal<{
        qs: Problem[];
        back: View;
        resultId?: string;
      } | null>("worksheet", null);
      if (sheet) {
        setWorksheet(sheet.qs);
        setSheetBack(sheet.back);
        if (sheet.resultId)
          setResult(readLocal("session:" + sheet.resultId, null));
        setView("worksheet");
      } else setView("practice");
    } else if (v === "round" && readLocal("active", null)) setView("round");
    else setView("practice");
    setEndAsk(false);
    setError("");
    window.scrollTo(0, 0);
  }
  const refresh = useCallback(async () => {
    if (!user) {
      setSync("Guest · saved on this device");
      return;
    }
    const [history, stages] = await Promise.allSettled([
      syncHistory(),
      syncStages(),
    ]);
    if (history.status === "fulfilled")
      setData((old) => mergeHistory(old, history.value));
    if (stages.status === "fulfilled")
      setChanges((old) => [
        ...new Map([...old, ...stages.value].map((c) => [c.id, c])).values(),
      ]);
    setSync(
      history.status === "fulfilled" && stages.status === "fulfilled"
        ? "History synced"
        : "History on this device",
    );
  }, [user]);
  useEffect(() => {
    setNow(Date.now());
    setData(localHistory());
    setSaved(readLocal("drills", []));
    setCfg(readLocal("config", defaults));
    setLegacyLevel(readLocal<number | null>("level", null));
    setChanges(stageHistory());
    const a = readLocal<Active | null>("active", null);
    if (a && !localHistory().some((s) => s.id === a.id)) {
      setActive({ ...a, interrupted: !a.graded });
      if (!location.hash || location.hash === "#round") setView("round");
      else routeFromHash();
    } else routeFromHash();
    function interruptTiming() {
      if (document.hidden)
        setActive((a) => (a && !a.graded ? { ...a, interrupted: true } : a));
    }
    function revisit() {
      setActive((a) => (a && !a.graded ? { ...a, interrupted: true } : a));
      routeFromHash();
    }
    document.addEventListener("visibilitychange", interruptTiming);
    window.addEventListener("popstate", revisit);
    setReady(true);
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", interruptTiming);
      window.removeEventListener("popstate", revisit);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [refresh]);
  useEffect(() => {
    if (view !== "results" || result) return;
    const roundId = window.location.hash.split("/")[1];
    const match = roundId ? data.find((s) => s.id === roundId) : data[0];
    if (match) setResult(match);
  }, [view, result, data]);
  useEffect(() => {
    if (ready) setLocal("active", active);
  }, [active, ready]);
  useEffect(() => {
    if (!ready) return;
    const t = setInterval(
      () => setNow(Date.now()),
      active?.mode === "sprint" ? 200 : 1000,
    );
    return () => clearInterval(t);
  }, [ready, active?.mode]);
  useEffect(() => {
    if (view === "round") {
      if (active?.graded) nextField.current?.focus();
      else answerField.current?.focus();
    }
  }, [view, active?.graded, active?.entries.length]);
  function selectLevel(
    n: number,
    reason: "selected" | "promoted" = "selected",
  ) {
    const change: StageChange = { id: id(), level: n, at: Date.now(), reason };
    setChanges((old) => [change, ...old]);
    setLegacyLevel(n);
    setLocal("level", n);
    if (saveStageLocally(change)) void refresh();
    else
      scopedFetch("/api/stages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      })
        .then((r) =>
          setSync(r.ok ? "Level synced" : "Level available in this tab only"),
        )
        .catch(() => setSync("Level available in this tab only"));
    const updated = { ...cfg, level: n, ops: allowed(n) };
    setCfg(updated);
    setLocal("config", updated);
  }
  const updateConfig = (c: Config) => {
    if (c.level !== level) selectLevel(c.level);
    setCfg(c);
    setLocal("config", c);
  };
  function run(
    mode: Mode,
    c: Config,
    qs?: Problem[],
    replacing = false,
    promotion = false,
  ) {
    if (active && !replacing) {
      setPendingStart({ mode, c, qs, promotion });
      window.scrollTo(0, 0);
      return;
    }
    if (promotion) selectLevel(c.level, "promoted");
    else if (
      mode !== "placement" &&
      mode !== "review" &&
      mode !== "focus" &&
      c.level !== level
    )
      selectLevel(c.level);
    c = { ...c, scale: 2 };
    setSprintFeedback("");
    const t = Date.now(),
      day = utcDay(t),
      seed = mode === "daily" ? day + "-daily-v1-" + c.level : id();
    const questions =
      mode === "placement"
        ? [placementQuestion(1, 0, seed)]
        : (qs ?? deck(c, mode === "sprint" ? 50 : c.count, seed));
    if (!questions.length) return;
    const start: Active = {
      id: id(),
      day,
      mode,
      cfg: c,
      qs: questions,
      entries: [],
      started: t,
      since: t,
      graded: false,
      hinted: false,
    };
    finishing.current = false;
    setValue("");
    setNow(t);
    setResult(null);
    setActive(start);
    navigate("round");
  }
  const persist = useCallback(
    (session: Session) => {
      if (session.entries.length) {
        setData((old) => mergeHistory(old, [session]));
        const stored = saveLocally(session);
        if (stored) {
          setSync("Syncing history…");
          refresh();
        } else {
          scopedFetch("/api/practice", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(session),
          })
            .then((r) =>
              setSync(
                r.ok ? "History synced" : "History available in this tab only",
              ),
            )
            .catch(() => setSync("History available in this tab only"));
        }
      }
    },
    [refresh],
  );
  const finish = useCallback(
    (a: Active, complete: boolean) => {
      if (finishing.current) return;
      finishing.current = true;
      const finished = Date.now(),
        elapsed =
          a.mode === "sprint"
            ? Math.min(finished - a.started, a.cfg.duration * 1000)
            : a.entries.reduce((s, e) => s + e.ms, 0);
      const session: Session = {
        id: a.id,
        day: a.day,
        finished,
        mode: a.mode,
        cfg:
          a.mode === "placement" && a.entries.length
            ? {
                ...a.cfg,
                level: complete
                  ? placementStep(a.entries).assigned
                  : (a.entries[a.entries.length - 1].level ?? 1),
                count: a.entries.length,
                ops: [...new Set(a.entries.map((e) => e.q.op))],
              }
            : a.cfg,
        elapsed,
        entries: a.entries,
        complete,
      };
      if (a.mode === "placement" && complete) {
        setLegacyLevel(session.cfg.level);
        setLocal("level", session.cfg.level);
        setCfg((old) => {
          const c = {
            ...old,
            level: session.cfg.level,
            ops: allowed(session.cfg.level),
          };
          setLocal("config", c);
          return c;
        });
      }
      setActive(null);
      setLocal("active", null);
      setResult(session);
      setView("results");
      window.history.replaceState(null, "", "#results/" + session.id);
      setEndAsk(false);
      window.scrollTo(0, 0);
      persist(session);
    },
    [persist],
  );
  useEffect(() => {
    if (
      active?.mode === "sprint" &&
      now >= active.started + active.cfg.duration * 1000
    )
      finish(active, true);
  }, [active, now, finish]);
  function grade(skip = false) {
    if (!active || active.graded) return;
    if (
      active.mode === "sprint" &&
      Date.now() >= active.started + active.cfg.duration * 1000
    ) {
      finish(active, true);
      return;
    }
    const given = skip ? null : parseAnswer(value);
    if (!skip && given === null) {
      setError("Enter a number, or choose Skip question.");
      answerField.current?.focus();
      return;
    }
    const t = Date.now(),
      entry: Entry = {
        q: active.qs[active.entries.length],
        level:
          active.mode === "placement"
            ? placementStep(active.entries).level
            : active.cfg.level,
        given,
        ms: active.interrupted ? 0 : Math.max(1, t - active.since),
        hinted: active.hinted,
      };
    setError("");
    if (active.mode === "placement") {
      const entries = [...active.entries, entry],
        step = placementStep(entries);
      const updated = {
        ...active,
        entries,
        hinted: false,
        graded: false,
        interrupted: false,
        since: t,
      };
      if (step.done) {
        finish(updated, true);
        return;
      }
      setActive({
        ...updated,
        qs: [
          ...active.qs,
          placementQuestion(step.level, step.index, active.id),
        ],
      });
      setValue("");
      return;
    }
    if (active.mode === "sprint") {
      const entries = [...active.entries, entry];
      const questions =
        entries.length === active.qs.length
          ? [...active.qs, ...deck(active.cfg, 50, id())]
          : active.qs;
      setSprintFeedback(
        prompt(entry.q) +
          " = " +
          answer(entry.q) +
          " · " +
          (right(entry)
            ? "Correct"
            : skip
              ? "Skipped"
              : "Your answer " + entry.given) +
          (entry.ms ? " · " + seconds(entry.ms) : ""),
      );
      setValue("");
      setActive({
        ...active,
        qs: questions,
        entries,
        graded: false,
        hinted: false,
        interrupted: false,
        since: t,
      });
    } else
      setActive({
        ...active,
        entries: [...active.entries, entry],
        graded: true,
      });
  }
  function next() {
    if (!active) return;
    if (active.entries.length >= active.qs.length && active.mode !== "sprint") {
      finish(active, true);
      return;
    }
    const more =
      active.entries.length >= active.qs.length
        ? [...active.qs, ...deck(active.cfg, 50, id())]
        : active.qs;
    setValue("");
    setError("");
    setActive({
      ...active,
      qs: more,
      graded: false,
      hinted: false,
      since: Date.now(),
      interrupted: false,
    });
  }
  const goSetup = (m: typeof setup) => {
    if (m !== "review" && cfg.level !== level) {
      const c = { ...cfg, level, ops: allowed(level) };
      setCfg(c);
      setLocal("config", c);
    }
    setLocal("setup-mode", m);
    setSetup(m);
    setPresetName("");
    navigate("setup");
  };
  function showSheet(qs: Problem[], back: View) {
    setLocal("worksheet", {
      qs,
      back,
      resultId: back === "results" ? result?.id : undefined,
    });
    setWorksheet(qs);
    setSheetBack(back);
    navigate("worksheet");
  }
  function storePreset() {
    const name = presetName.trim();
    if (!name) return;
    const next = [{ name, cfg }, ...saved.filter((p) => p.name !== name)];
    setSaved(next);
    setLocal("drills", next);
    setPresetName("");
  }
  const planTime = Math.floor(now / 60000) * 60000;
  const studyPlan = useMemo(
    () => recommend(data, level, Date.now(), timeline.length > 0),
    [data, level, planTime, timeline],
  );
  const due = useMemo(
      () => reviewQueue(historyAt(data, level), Date.now()),
      [data, level, planTime],
    ),
    nav = todayLabel(view);
  const idx = active ? active.entries.length - (active.graded ? 1 : 0) : 0,
    q = active?.qs[idx],
    roundLesson = lessonById(active?.cfg.lessonId),
    tip = q ? (roundLesson ? lessonMethod(roundLesson, q) : method(q)) : null,
    last = active?.entries[active.entries.length - 1];
  const practical =
    !!roundLesson && active?.mode === "lesson" && idx === active.qs.length - 1;
  const recent = active?.entries ?? [],
    currentStreak = [...recent].reverse().findIndex((e) => !right(e)),
    streak = currentStreak < 0 ? recent.length : currentStreak;
  const evidence = useMemo(
    () =>
      coachingContext(data, level, Date.now(), data[0], timeline.length > 0),
    [data, level, planTime, timeline],
  );
  const readingLesson =
    studyPlan.lesson ??
    lessons.find((l) => l.level === level && l.op === studyPlan.op) ??
    lessons.find((l) => l.level === level)!;
  const coachText =
    brief(result && view === "results" ? [result] : data) +
    "\n" +
    evidence +
    "\n" +
    readingBrief(readingLesson);
  const openResult = (s: Session) => {
    setResult(s);
    navigate("results", undefined, s);
  };
  const reviewStart = () => {
    const qs = due.slice(0, 20);
    run(
      "review",
      {
        ...cfg,
        level,
        count: qs.length,
        ops: [...new Set(qs.map((q) => q.op))],
      },
      qs,
    );
  };
  const checks = useMemo(() => focusSchedule(data), [data]);
  const upcoming = [...checks.values()]
    .filter((c) => Number.isFinite(c.due))
    .sort((a, b) => a.due - b.due);
  const practice: PracticeActions = {
    learn: openLesson,
    practise: (stage, focus, exclude = []) => {
      const recent = data
        .filter(
          (s) =>
            s.cfg.level === stage && (s.mode === "focus" || s.mode === "duel"),
        )
        .slice(0, 6)
        .flatMap((s) => s.entries.map((e) => e.q));
      const qs = focusDeck(stage, focus, exclude, recent, id());
      run(
        "focus",
        { level: stage, ops: [focus.op], count: 5, duration: 0, focus },
        qs,
      );
    },
  };
  const memoryCheck = upcoming.length > 0 && (
    <RecallCard
      check={upcoming[0]}
      now={now}
      actions={practice}
      waiting={upcoming.filter((c) => c.due <= now).length}
    />
  );
  function practiseLesson(l: Lesson, count = 5) {
    const questions = lessonDeck(l, count, id());
    run(
      "lesson",
      {
        level: l.level,
        ops: [l.op],
        count: questions.length,
        duration: 0,
        lessonId: l.id,
      },
      questions,
    );
  }
  function startPlan(p: Plan) {
    if (p.kind === "baseline") {
      startPlacement();
      return;
    }
    if (p.kind === "promote") {
      run(
        "custom",
        { ...dailyConfig(p.level), count: 6 },
        undefined,
        false,
        true,
      );
      return;
    }
    if (p.kind === "review") {
      reviewStart();
      return;
    }
    if (p.kind === "lesson" && p.lesson) {
      openLesson(p.lesson);
      return;
    }
    if (p.kind === "recall" && p.lesson) {
      practiseLesson(p.lesson);
      return;
    }
    if (p.kind === "speed" && p.op) {
      run("sprint", { level: p.level, ops: [p.op], count: 5, duration: 30 });
      return;
    }
    const c = { ...dailyConfig(p.level), count: 6 };
    run("custom", p.op ? { ...c, ops: [p.op] } : c);
  }
  function startPlacement() {
    run("placement", { level: 1, ops: allowed(1), count: 18, duration: 0 });
  }
  const roundBrief = useMemo(() => {
    if (!result) return "";
    if (result.mode === "focus" && result.cfg.focus) {
      const target = result.cfg.focus;
      const lesson = lessonById(relatedLesson(target));
      return [
        brief([result]),
        "This private drill followed a maths match. Focus on " +
          method(target).name +
          " for questions like " +
          prompt(target) +
          ". Ask me how I would solve a new example before showing the method. Then check that I can explain why it works.",
        lesson
          ? readingBrief(lesson)
          : "Suggest one relevant learning resource with a verified link if available.",
      ].join("\n");
    }
    return (
      brief([result]) +
      "\n" +
      coachingContext(data, level, planTime, result, timeline.length > 0) +
      "\n" +
      readingBrief(lessonById(result.cfg.lessonId) ?? readingLesson)
    );
  }, [result, data, level, planTime, timeline, readingLesson]);
  const resultPlan = studyPlan;
  function resultMethod(q: Problem) {
    const l = lessonById(result?.cfg.lessonId);
    return l ? lessonMethod(l, q) : method(q);
  }
  return (
    <>
      <header className="header">
        <div className="header-inner">
          <button className="brand" onClick={() => navigate("practice")}>
            <img alt="" src="/favicon.svg" width="36" height="36" />
            NumberSense
          </button>
          <nav aria-label="Main navigation">
            {(
              [
                ["practice", BookOpen, "Practice"],
                ["learn", GraduationCap, "Learn"],
                ["progress", BarChart3, "Progress"],
                ["coach", Sparkles, "Coach"],
                ["arena", Trophy, "Arena"],
              ] as const
            ).map(([v, Icon, name]) => (
              <button
                key={v}
                onClick={() => navigate(v)}
                className={nav === v ? "selected" : ""}
                aria-current={nav === v ? "page" : undefined}
              >
                <Icon size={17} />
                {name}
              </button>
            ))}
          </nav>
          <a
            className="profile"
            href="/login"
            aria-label={user ? "Account for " + user.name : "Sign in"}
          >
            <span>{(user?.name ?? "G").slice(0, 1).toUpperCase()}</span>
            {user?.name ?? "Sign in"}
          </a>
        </div>
      </header>
      <main className="shell">
        {!ready ? (
          <div className="title-row">
            <h1>Practice studio</h1>
          </div>
        ) : (
          <>
            {pendingStart && (
              <section className="notice swap-round" role="alert">
                <h2>Switch rounds?</h2>
                <p>
                  Your {active ? modes[active.mode].toLowerCase() : "round"} is
                  open. Keep the answers you have marked and start{" "}
                  {modes[pendingStart.mode].toLowerCase()}, or carry on with the
                  open round.
                </p>
                <div className="actions">
                  <button
                    className="btn blue"
                    onClick={() => {
                      if (active) finish(active, false);
                      const p = pendingStart;
                      setPendingStart(null);
                      run(p.mode, p.c, p.qs, true, p.promotion);
                    }}
                  >
                    Save and switch
                  </button>
                  <button
                    className="btn light"
                    onClick={() => {
                      setPendingStart(null);
                      if (active) navigate("round");
                    }}
                  >
                    Keep current round
                  </button>
                </div>
              </section>
            )}
            {active &&
              view !== "round" &&
              (view !== "practice" || active.cfg.level !== level) && (
                <div className="resume-bar">
                  <span>
                    Your {modes[active.mode].toLowerCase()} is in progress.
                  </span>
                  <button
                    className="btn dark"
                    onClick={() => navigate("round")}
                  >
                    Resume session
                  </button>
                </div>
              )}
            {view === "practice" && upcoming[0]?.due <= now && memoryCheck}
            {view === "practice" && (
              <Dashboard
                data={data}
                now={now}
                level={level}
                onLevel={selectLevel}
                placement={startPlacement}
                start={() => run("daily", dailyConfig(level))}
                setup={goSetup}
                coach={() => navigate("coach")}
                learn={openLesson}
                remind={() => navigate("reminders")}
                plan={studyPlan}
                startPlan={() => startPlan(studyPlan)}
                openResult={openResult}
                activeRound={
                  active &&
                  (active.cfg.level === level || active.mode === "placement")
                    ? {
                        title:
                          lessonById(active.cfg.lessonId)?.title ??
                          modes[active.mode],
                        count: active.entries.length,
                        level: active.cfg.level,
                      }
                    : null
                }
                resume={() => navigate("round")}
              />
            )}
            {view === "practice" && upcoming[0]?.due > now && memoryCheck}
            {view === "practice" && (
              <Journey
                data={data}
                now={now}
                openArena={() => navigate("arena")}
                openLearn={() => navigate("learn")}
              />
            )}
            {view === "arena" && (
              <Arena
                user={user}
                level={level}
                onFinish={refresh}
                practice={practice}
              />
            )}
            {view === "learn" && (
              <Academy
                level={level}
                changeLevel={selectLevel}
                data={data}
                now={now}
                open={openLesson}
                resources={() => navigate("resources")}
              />
            )}
            {view === "resources" && (
              <>
                <button className="back" onClick={() => navigate("learn")}>
                  <ChevronLeft size={16} />
                  Learning studio
                </button>
                <Resources open={openLesson} />
              </>
            )}
            {view === "lesson" && (
              <LessonPage
                key={selected.id}
                guest={!user}
                l={selected}
                record={(entry) => {
                  const t = Date.now();
                  persist({
                    id: id(),
                    mode: "example",
                    cfg: {
                      level: selected.level,
                      lessonId: selected.id,
                      scale: 2,
                      count: 1,
                      ops: [selected.op],
                      duration: 0,
                    },
                    day: utcDay(t),
                    finished: t,
                    elapsed: entry.ms,
                    entries: [{ ...entry, level: selected.level }],
                    complete: true,
                  });
                }}
                data={data}
                now={now}
                origin={studioOrigin}
                evidence={
                  (data.length ? brief(data.slice(0, 1)) + "\n" : "") + evidence
                }
                back={() => navigate("learn")}
                resources={() => navigate("resources")}
                start={(count) => practiseLesson(selected, count)}
                recall={() => practiseLesson(selected)}
              />
            )}
            {view === "reminders" && (
              <div className="narrow">
                <button className="back" onClick={() => navigate("practice")}>
                  <ChevronLeft size={16} />
                  Practice studio
                </button>
                <h1>Practice reminders</h1>
                <Reminders origin={studioOrigin} />
              </div>
            )}
            {view === "progress" && (
              <Progress
                journey={
                  <StageProgress
                    history={data}
                    changes={timeline}
                    level={level}
                    place={startPlacement}
                    plan={studyPlan}
                    next={() => startPlan(studyPlan)}
                  />
                }
                data={data}
                now={now}
                open={openResult}
                repeat={(c) => run("sprint", c)}
                setup={() => goSetup("sprint")}
              />
            )}
            {view === "setup" && (
              <div className="narrow">
                <button className="back" onClick={() => navigate("practice")}>
                  <ChevronLeft size={16} />
                  Practice studio
                </button>
                <h1>{modes[setup]}</h1>
                {setup === "review" ? (
                  <section className="panel content">
                    <div className="accent-icon">
                      <RotateCcw />
                    </div>
                    <h2>
                      {due.length
                        ? due.length + " ready to review"
                        : "Your review queue is clear"}
                    </h2>
                    <p>
                      Missed, skipped and hinted questions appear here. Solve
                      one unaided to see it again in a day, then three days
                      later. A third unaided recall retires it.
                    </p>
                    {due.length ? (
                      <button className="btn blue" onClick={reviewStart}>
                        <Play size={16} />
                        Review {Math.min(20, due.length)} questions
                      </button>
                    ) : (
                      <button
                        className="btn blue"
                        onClick={() => run("daily", dailyConfig(level))}
                      >
                        Start daily workout
                      </button>
                    )}
                  </section>
                ) : (
                  <section className="panel content">
                    <h2>Session settings</h2>
                    {setup === "sprint" && (
                      <p>
                        Each correct answer without a hint earns one point.
                        Finish the timer to save a sprint record.
                      </p>
                    )}
                    <div className="config-form">
                      <ConfigForm
                        cfg={cfg}
                        change={updateConfig}
                        mode={setup}
                      />
                    </div>
                    <div className="actions">
                      <button
                        className="btn blue"
                        onClick={() => run(setup, cfg)}
                      >
                        <Play size={16} fill="currentColor" />
                        Start {setup === "sprint" ? "sprint" : "drill"}
                      </button>
                      <button
                        className="btn light"
                        onClick={() =>
                          showSheet(deck(cfg, cfg.count, id()), "setup")
                        }
                      >
                        <ListChecks size={16} />
                        Worksheet
                      </button>
                    </div>
                    <details className="saved">
                      <summary>
                        Saved drill settings
                        {saved.length ? " (" + saved.length + ")" : ""}
                      </summary>
                      <label className="field-title" htmlFor="preset">
                        Save these settings on this device
                      </label>
                      <div className="inline-form">
                        <input
                          id="preset"
                          placeholder="e.g. Multiplication warm-up"
                          maxLength={50}
                          value={presetName}
                          onChange={(e) => setPresetName(e.target.value)}
                        />
                        <button
                          disabled={!presetName.trim()}
                          className="btn light"
                          onClick={storePreset}
                        >
                          Save
                        </button>
                      </div>
                      {saved.map((p) => (
                        <button
                          className="history-row"
                          key={p.name}
                          onClick={() => updateConfig(p.cfg)}
                        >
                          <strong>{p.name}</strong>
                          <small>Use settings</small>
                        </button>
                      ))}
                    </details>
                  </section>
                )}
              </div>
            )}
            {view === "round" && active && q && tip && (
              <div className="narrow">
                <div className="round-heading">
                  <div>
                    <div className="date-line">
                      <Layers3 size={15} />
                      {stageLabel(
                        active.mode === "placement"
                          ? placementStep(active.entries).level
                          : active.cfg.level,
                      )}
                    </div>
                    <h1>{roundLesson?.title ?? modes[active.mode]}</h1>
                  </div>
                  <button
                    className="btn light"
                    onClick={() => {
                      setEndAsk(!endAsk);
                      if (!active.graded)
                        setActive({ ...active, interrupted: true });
                    }}
                  >
                    End round
                  </button>
                </div>
                {endAsk && (
                  <div role="alert" className="notice">
                    <p>
                      Finish here? Your marked answers will count towards your
                      progress.
                    </p>
                    <div className="actions">
                      <button
                        className="btn dark"
                        onClick={() =>
                          finish(
                            active,
                            active.mode !== "sprint" &&
                              active.mode !== "placement" &&
                              active.entries.length === active.qs.length,
                          )
                        }
                      >
                        Finish now
                      </button>
                      <button
                        className="btn light"
                        onClick={() => setEndAsk(false)}
                      >
                        Keep practising
                      </button>
                    </div>
                  </div>
                )}
                <div className="live-strip">
                  <span>
                    <ListChecks size={16} />
                    {active.mode === "sprint" || active.mode === "placement"
                      ? "Question " + (idx + 1)
                      : idx + 1 + " of " + active.qs.length}
                  </span>
                  <span>
                    <Flame size={16} />
                    {streak} in a row
                  </span>
                  <span>
                    <Goal size={16} />
                    {recent.length
                      ? Math.round(
                          (100 * recent.filter(right).length) / recent.length,
                        ) + "%"
                      : "—"}
                  </span>
                  <span>
                    <Clock3 size={16} />
                    {active.mode === "sprint"
                      ? Math.max(
                          0,
                          Math.ceil(
                            (active.started +
                              active.cfg.duration * 1000 -
                              now) /
                              1000,
                          ),
                        ) + "s left"
                      : "Untimed"}
                  </span>
                </div>
                <section className="panel question-card">
                  <div className="progress-line">
                    <i
                      style={{
                        width:
                          (active.mode === "sprint"
                            ? Math.min(
                                100,
                                (now - active.started) /
                                  10 /
                                  active.cfg.duration,
                              )
                            : (100 * active.entries.length) /
                              (active.mode === "placement"
                                ? 18
                                : active.qs.length)) + "%",
                      }}
                    />
                  </div>
                  <div className="question-label">
                    {active.mode === "placement" ? "Placement · " : ""}
                    {practical
                      ? "Apply the method"
                      : q.op === "root"
                        ? "Square root · nearest whole number"
                        : operations[q.op]}
                  </div>
                  <h2 className={practical ? "applied-question" : "equation"}>
                    {practical && roundLesson
                      ? application(roundLesson, q)
                      : prompt(q)}
                  </h2>
                  {!active.graded ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        grade();
                      }}
                    >
                      <label className="sr" htmlFor="answer">
                        Your answer
                      </label>
                      <input
                        autoComplete="off"
                        id="answer"
                        inputMode="decimal"
                        ref={answerField}
                        placeholder="Your answer"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                      />
                      <button className="btn blue" type="submit">
                        {active.mode === "placement"
                          ? "Submit answer"
                          : "Check answer"}
                      </button>
                      <div className="form-error" role="alert">
                        {error}
                      </div>
                      <div className="question-actions">
                        {active.mode !== "placement" && (
                          <button
                            type="button"
                            className="text-btn"
                            onClick={() =>
                              setActive({ ...active, hinted: true })
                            }
                          >
                            <Lightbulb size={16} />
                            Get a hint
                          </button>
                        )}
                        <button
                          type="button"
                          className="text-btn muted"
                          onClick={() => grade(true)}
                        >
                          Skip question
                        </button>
                      </div>
                      {active.hinted && (
                        <aside className="hint">
                          <b>{tip.name}</b>
                          <p>{tip.hint}</p>
                        </aside>
                      )}
                    </form>
                  ) : (
                    last && (
                      <div className="feedback" aria-live="polite">
                        <strong className={right(last) ? "good" : "miss"}>
                          {right(last)
                            ? "Correct"
                            : last.given === null
                              ? "Skipped"
                              : "Your answer was " + last.given}{" "}
                          · {answer(q)}
                        </strong>
                        <div className="worked">
                          <b>{tip.name}</b>
                          {tip.steps.map((step, i) => (
                            <div key={i}>{step}</div>
                          ))}
                        </div>
                        <button
                          ref={nextField}
                          className="btn blue"
                          onClick={next}
                        >
                          {active.entries.length === active.qs.length &&
                          active.mode !== "sprint"
                            ? "See results"
                            : "Next question"}
                        </button>
                      </div>
                    )
                  )}
                </section>
                {active.mode === "sprint" && sprintFeedback && (
                  <p className="sprint-feedback" role="status">
                    Previous answer · {sprintFeedback}
                  </p>
                )}
                {active.mode !== "placement" && (
                  <div className="round-coach">
                    <CoachLink
                      text={brief([], q)}
                      onOpen={() => {
                        if (!active.graded)
                          setActive({ ...active, hinted: true });
                      }}
                      label="Ask ChatGPT about this question"
                    />
                  </div>
                )}
              </div>
            )}
            {view === "results" && !result && (
              <section className="panel content narrow">
                <h1>Round results</h1>
                <p>
                  {sync
                    ? "This round is unavailable in your current history."
                    : "Loading your round…"}
                </p>
                <button
                  className="btn light"
                  onClick={() => navigate("progress")}
                >
                  Open progress
                </button>
              </section>
            )}
            {view === "results" && result && (
              <div className="narrow">
                <button className="back" onClick={() => navigate("practice")}>
                  <ChevronLeft size={16} />
                  Practice studio
                </button>
                <div className="date-line">
                  <Flag size={16} />
                  {lessonById(result.cfg.lessonId)?.title ??
                    modes[result.mode]}{" "}
                  · Level {result.cfg.level}
                </div>
                <h1>
                  {result.mode === "placement" && result.complete
                    ? "Your starting level"
                    : result.complete
                      ? "Round complete"
                      : "Round summary"}
                </h1>
                {result.mode === "placement" && (
                  <div className="placement-result panel content">
                    <h2>
                      {result.complete
                        ? stageLabel(result.cfg.level)
                        : "Placement unfinished"}
                    </h2>
                    <p>
                      {result.complete
                        ? "This was set automatically from your unaided answers. Your next practice and lessons use this stage."
                        : "Your marked answers are saved. Finish a new placement check to receive a level."}
                    </p>
                    <ul className="placement-bands">
                      {levels.map((name, i) => {
                        const tested = result.entries.filter(
                          (e) => e.level === i + 1,
                        );
                        return tested.length ? (
                          <li key={name}>
                            <span>{stageLabel(i + 1)}</span>
                            <b>
                              {tested.filter(right).length}/{tested.length}{" "}
                              correct
                            </b>
                          </li>
                        ) : null;
                      })}
                    </ul>
                  </div>
                )}
                <section className="panel content">
                  <h2>
                    {result.entries.length
                      ? "Your results"
                      : "No answers recorded"}
                  </h2>
                  <div className="result-stats">
                    <div>
                      <b>
                        {correctCount(result)}/{result.entries.length}
                      </b>
                      <small>Correct</small>
                    </div>
                    <div>
                      <b>
                        {result.entries.length
                          ? Math.round(
                              (100 * correctCount(result)) /
                                result.entries.length,
                            ) + "%"
                          : "—"}
                      </b>
                      <small>Accuracy</small>
                    </div>
                    <div>
                      <b>{seconds(pace(result.entries))}</b>
                      <small>Median unaided solve</small>
                    </div>
                    <div>
                      <b>
                        {(result.mode === "coach" ||
                          result.mode === "example") &&
                        !result.elapsed
                          ? "—"
                          : timeLabel(result.elapsed)}
                      </b>
                      <small>
                        {result.mode === "sprint"
                          ? "Sprint time"
                          : "Answering time"}
                      </small>
                    </div>
                  </div>
                  <div className="actions">
                    <CoachLink
                      text={roundBrief}
                      label="Coach me on this round"
                    />
                    <Copy value={roundBrief} label="Copy for this chat" />
                  </div>
                </section>
                {result.mode === "sprint" && (
                  <SprintComparison
                    round={result}
                    history={data}
                    repeat={(c) => run("sprint", c)}
                  />
                )}
                {result.cfg.lessonId && lessonById(result.cfg.lessonId) && (
                  <section className="panel content">
                    <h2>Explain your method</h2>
                    <p>{lessonById(result.cfg.lessonId)!.explain}</p>
                    <p className="small">
                      {(() => {
                        const status = lessonState(
                          lessonById(result.cfg.lessonId)!,
                          data,
                          now,
                        );
                        return status.ready
                          ? "Have another go when you are ready."
                          : status.due
                            ? "Next recall: " + longDate(status.due) + "."
                            : "Finish a five-question set to schedule a recall check.";
                      })()}
                    </p>
                    <button
                      className="text-btn"
                      onClick={() =>
                        openLesson(lessonById(result.cfg.lessonId)!)
                      }
                    >
                      Reopen lesson <BookOpen size={15} />
                    </button>
                  </section>
                )}
                {result.mode === "focus" && result.cfg.focus ? (
                  <FocusResult
                    result={result}
                    check={checks.get(
                      focusId(result.cfg.level, result.cfg.focus),
                    )}
                    now={now}
                    actions={practice}
                    arena={() => navigate("arena")}
                  />
                ) : (
                  <Recommendation
                    plan={resultPlan}
                    start={() => startPlan(resultPlan)}
                    secondary={openLesson}
                  />
                )}
                {!!result.entries.length && (
                  <section className="panel content">
                    <h2>Question review</h2>
                    {result.entries.map((e, i) => (
                      <details className="answer-row" key={i}>
                        <summary>
                          <span className={right(e) ? "good" : "miss"}>
                            {right(e) ? (
                              <Check size={17} />
                            ) : (
                              <RotateCcw size={16} />
                            )}
                          </span>
                          <b>{prompt(e.q)}</b>
                          <span>
                            {result.mode === "placement" &&
                              "L" + e.level + " · "}
                            {e.given ?? "Skipped"}
                            {e.hinted ? " · hint" : ""} ·{" "}
                            {e.ms > 0 ? seconds(e.ms) : "time unavailable"}
                          </span>
                        </summary>
                        <div>
                          <strong>
                            Answer {answer(e.q)} · {resultMethod(e.q).name}
                          </strong>
                          {resultMethod(e.q).steps.map((x, j) => (
                            <p key={j}>{x}</p>
                          ))}
                        </div>
                      </details>
                    ))}
                    <div className="actions">
                      <button
                        className="btn light"
                        onClick={() =>
                          showSheet(
                            result.entries.map((e) => e.q),
                            "results",
                          )
                        }
                      >
                        <ListChecks size={16} />
                        Worksheet
                      </button>
                      {due.length > 0 && (
                        <button
                          className="btn light"
                          onClick={() => goSetup("review")}
                        >
                          Review mistakes
                        </button>
                      )}
                    </div>
                  </section>
                )}
              </div>
            )}
            {view === "worksheet" && (
              <div className="narrow">
                <Worksheet qs={worksheet} close={() => navigate(sheetBack)} />
              </div>
            )}
            {view === "coach" && (
              <div className="narrow">
                <div className="date-line">
                  <Sparkles size={16} />
                  Guided practice
                </div>
                <h1>ChatGPT coach</h1>
                <section className="panel content coach-panel">
                  <div className="coach-symbol">
                    <Sparkles />
                  </div>
                  <h2>Work through it together</h2>
                  <p>
                    Open a coaching chat with your recent scores and tricky
                    questions. Explain your method, get a hint, then try a
                    similar calculation.
                  </p>
                  <div className="actions">
                    <CoachLink text={coachText} />
                    <Copy value={coachText} label="Copy for this chat" />
                  </div>
                  <p className="small">
                    Choose your examples, copy your lesson and paste it into
                    ChatGPT Study mode. Your tutor will wait for your answer.
                  </p>
                </section>
                <div className="coach-shortcuts">
                  <button
                    className="btn light"
                    onClick={() => navigate("learn")}
                  >
                    <GraduationCap size={17} />
                    Book-guided lessons
                  </button>
                  <button
                    className="btn light"
                    onClick={() => navigate("reminders")}
                  >
                    <Bell size={17} />
                    Practice reminders
                  </button>
                </div>
                <details className="panel content">
                  <summary>Preview the coaching notes</summary>
                  <p className="prewrap">{coachText}</p>
                </details>
              </div>
            )}
          </>
        )}
      </main>
      <footer className="footer">
        <span>
          <span className="footer-brand">NumberSense</span> · Mental maths
          practice
        </span>
        {sync && <span>{sync}</span>}
      </footer>
    </>
  );
}
