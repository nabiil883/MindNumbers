"use client";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  ArrowRight,
  Trophy,
  BookOpen,
  BarChart3,
  Sparkles,
  ChevronLeft,
  Check,
  RotateCcw,
  Lightbulb,
  Play,
  ListChecks,
  Clock3,
  Flag,
  Flame,
  Layers3,
  Goal,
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
import {
  Explain,
  StepGuide,
  TutorFeedback,
  TutorInvite,
  TutorReport,
  TutorResult,
  coachFor,
  type StartTutor,
} from "../components/Tutor";
import {
  everyday,
  tutorPlan,
  tutorSize,
  tutorTurn,
  type Turn,
} from "../lib/tutor";
import {
  ReasonCard,
  ReasonGame,
  ReasonProgress,
  ReasonResult,
} from "../components/Reasoning";
import {
  GuideDesk,
  GuideRoom,
  GuideResult,
  GuideProgress,
  GuideShortcut,
  keepGuide,
  savedGuides,
  type StartGuide,
} from "../components/Guided";
import { begin, type Draft } from "../lib/guide";
import { supported } from "../lib/guide-maths";
import { VisualResult } from "../components/VisualLesson";
import { freshSet, marks as visualMarks } from "../lib/lesson-check";
import { Arena } from "../components/Arena";
import { Journey } from "../components/Journey";
import { accountFetch } from "../lib/request-account";
import type { Viewer } from "../lib/identity";
import { MemoryCard, MemoryLab, MemoryResult } from "../components/MemoryLab";
import { HelpShell, QuestionHelp } from "../components/QuestionHelp";
import { questionBrief, coachingPlan } from "../lib/coaching";
type ReturnPoint = { hash: string; label: string };
type View =
  | "memory"
  | "guide"
  | "reason"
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
  input?: string;
  parent?: Active;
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
  turn?: Pick<Turn, "level" | "reason">;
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
    : v === "memory" ||
        v === "learn" ||
        v === "reason" ||
        v === "lesson" ||
        v === "resources"
      ? "learn"
      : v === "reminders" || v === "guide"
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
type Sheet = { qs: Problem[]; back: View; resultId?: string };
function readRoute(hasRound: boolean) {
  const [page, id] = location.hash.slice(1).split("/");
  const lesson =
    page === "lesson" || page === "reason" ? lessonById(id) : undefined;
  const sheet =
    page === "worksheet" ? readLocal<Sheet | null>("worksheet", null) : null;
  const view: View = lesson
    ? page === "reason"
      ? "reason"
      : "lesson"
    : sheet
      ? "worksheet"
      : (page === "round" || !page) && hasRound
        ? "round"
        : [
              "practice",
              "learn",
              "memory",
              "guide",
              "coach",
              "arena",
              "progress",
              "resources",
              "reminders",
              "results",
              "setup",
            ].includes(page)
          ? (page as View)
          : "practice";
  return {
    view,
    lesson,
    sheet,
    guideId: page === "guide" ? id : undefined,
    resultId: page === "results" ? id : sheet?.resultId,
  };
}

// Home mounts only after the account's local storage has been selected.
function Home({ user }: { user: Viewer | null }) {
  const studioOrigin =
    typeof window === "undefined" ? "" : window.location.origin;
  const [data, setData] = useState<Session[]>(localHistory);
  const [active, setActive] = useState<Active | null>(() => {
    const a = readLocal<Active | null>("active", null);
    return a && !data.some((s) => s.id === a.id)
      ? { ...a, interrupted: !a.graded }
      : null;
  });
  const [initial] = useState(() => readRoute(!!active));
  const [now, setNow] = useState(Date.now),
    [view, setView] = useState<View>(initial.view);
  const [guide, setGuide] = useState<Draft | undefined>(() =>
    savedGuides(data).find((d) => d.id === initial.guideId),
  );
  const [selected, setSelected] = useState<Lesson>(
    initial.lesson ?? lessons[0],
  );
  const [sprintFeedback, setSprintFeedback] = useState("");
  const [resultId, setResultId] = useState(initial.resultId);
  const [storedResult, setStoredResult] = useState<Session | null>(null);
  const result =
    storedResult ??
    (resultId
      ? (data.find((s) => s.id === resultId) ?? null)
      : view === "results"
        ? (data[0] ?? null)
        : null);
  function setResult(s: Session | null) {
    setStoredResult(s);
    setResultId(s?.id);
  }
  const [setup, setSetup] = useState<"custom" | "sprint" | "review">(() =>
      readLocal("setup-mode", "custom"),
    ),
    [cfg, setCfg] = useState<Config>(() => readLocal("config", defaults)),
    [legacyLevel, setLegacyLevel] = useState<number | null>(() =>
      readLocal("level", null),
    );
  const [changes, setChanges] = useState<StageChange[]>(stageHistory);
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
  const [saved, setSaved] = useState<SavedDrill[]>(() =>
      readLocal("drills", []),
    ),
    [presetName, setPresetName] = useState(""),
    [worksheet, setWorksheet] = useState<Problem[]>(initial.sheet?.qs ?? []),
    [sheetBack, setSheetBack] = useState<View>(initial.sheet?.back ?? "setup");
  const [returnPoint, remember] = useState<ReturnPoint | null>(() =>
    readLocal("help-return", null),
  );
  const [resumeMix, setResumeMix] = useState(false);
  function rememberReturn(point: ReturnPoint | null) {
    remember(point);
    setLocal("help-return", point);
  }
  const [value, setValue] = useState(active?.input ?? ""),
    [error, setError] = useState(""),
    [sync, setSync] = useState(user ? "" : "Guest · saved on this device"),
    [endAsk, setEndAsk] = useState(false);
  const answerField = useRef<HTMLInputElement>(null),
    nextField = useRef<HTMLButtonElement>(null),
    finishing = useRef("");
  const navigate = (
    v: View,
    lesson?: Lesson,
    session = result,
    guideId?: string,
  ) => {
    setPendingStart(null);
    setResumeMix(false);
    if (lesson) setSelected(lesson);
    if (active && view === "round" && v !== "round" && !active.graded)
      setActive((a) => (a ? { ...a, interrupted: true } : a));
    const hash =
      v === "guide" && guideId
        ? "guide/" + guideId
        : v === "lesson" || v === "reason"
          ? v + "/" + (lesson ?? selected).id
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
  const resumeGuide = (d: Draft) => {
    setGuide(d);
    navigate("guide", undefined, undefined, d.id);
  };
  const startGuide: StartGuide = (request) => {
    const d = begin(request, data, level, id());
    keepGuide(d);
    resumeGuide(d);
  };
  const openReason = (l: Lesson) => navigate("reason", l);
  const openLesson = (l: Lesson) => navigate("lesson", l);
  function routeFromHash() {
    const route = readRoute(!!readLocal("active", null));
    setView(route.view);
    if (route.view === "guide")
      setGuide(savedGuides([]).find((d) => d.id === route.guideId));
    if (route.lesson) setSelected(route.lesson);
    if (route.view === "setup") setSetup(readLocal("setup-mode", "custom"));
    if (route.sheet) {
      setWorksheet(route.sheet.qs);
      setSheetBack(route.sheet.back);
    }
    if (route.view === "results" || route.sheet) {
      setStoredResult(null);
      setResultId(route.resultId);
    }
    setEndAsk(false);
    setError("");
    window.scrollTo(0, 0);
  }
  const syncVersion = useRef(0);
  const refresh = useCallback(() => {
    if (!user) return;
    const version = ++syncVersion.current;
    return Promise.allSettled([syncHistory(), syncStages()]).then(
      ([history, stages]) => {
        if (version !== syncVersion.current) return;
        if (history.status === "fulfilled")
          setData((old) => mergeHistory(old, history.value));
        if (stages.status === "fulfilled")
          setChanges((old) => [
            ...new Map(
              [...old, ...stages.value].map((c) => [c.id, c]),
            ).values(),
          ]);
        setSync(
          history.status === "fulfilled" && stages.status === "fulfilled"
            ? "History synced"
            : "History on this device",
        );
      },
    );
  }, [user]);
  useEffect(() => {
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
    setLocal("active", active ? { ...active, input: value } : null);
  }, [active, value]);
  useEffect(() => {
    const t = setInterval(
      () => setNow(Date.now()),
      active?.mode === "sprint" ? 200 : 1000,
    );
    return () => clearInterval(t);
  }, [active?.mode]);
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
    const detour =
      mode === "lesson" &&
      active &&
      active.mode !== "sprint" &&
      active.mode !== "placement";
    if (active && !replacing && !detour) {
      setPendingStart({ mode, c, qs, promotion });
      window.scrollTo(0, 0);
      return;
    }
    if (promotion) selectLevel(c.level, "promoted");
    else if (
      mode !== "placement" &&
      mode !== "lesson" &&
      mode !== "review" &&
      mode !== "focus" &&
      mode !== "tutor" &&
      c.level !== level
    )
      selectLevel(c.level);
    c = { ...c, scale: 2 };
    setSprintFeedback("");
    const t = Date.now(),
      day = utcDay(t),
      seed = mode === "daily" ? day + "-daily-v1-" + c.level : id();
    const turn =
      mode === "tutor"
        ? tutorTurn(c.level, data, [], seed, c.focus, !!qs?.length)
        : undefined;
    const questions = turn
      ? [turn.q]
      : mode === "placement"
        ? [placementQuestion(1, 0, seed)]
        : (qs ?? deck(c, mode === "sprint" ? 50 : c.count, seed));
    if (!questions.length) return;
    const start: Active = {
      parent:
        detour && active
          ? {
              ...active,
              input: value,
              interrupted: true,
              hinted: active.hinted || !active.graded,
            }
          : active?.parent,
      id: id(),
      day,
      mode,
      cfg: c,
      qs: questions,
      turn,
      entries: [],
      started: t,
      since: t,
      graded: false,
      hinted: false,
    };
    finishing.current = "";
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
          setSync(user ? "Syncing history…" : "Guest · saved on this device");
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
    [refresh, user],
  );
  const finish = useCallback(
    (a: Active, complete: boolean, returnNow = false) => {
      if (finishing.current === a.id) return;
      finishing.current = a.id;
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
      setActive(a.parent ?? null);
      setValue(a.parent?.input ?? "");
      setLocal("active", a.parent ?? null);
      if (a.parent && (returnNow || !a.entries.length)) {
        if (a.entries.length) persist(session);
        setView("round");
        window.history.replaceState(null, "", "#round");
        setEndAsk(false);
        setError("");
        window.scrollTo(0, 0);
        return;
      }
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
    if (active?.mode !== "sprint") return;
    const delay = Math.max(
      0,
      active.started + active.cfg.duration * 1000 - Date.now(),
    );
    const deadline = window.setTimeout(() => finish(active, true), delay);
    return () => window.clearTimeout(deadline);
  }, [active, finish]);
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
            : (active.turn?.level ?? active.cfg.level),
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
    if (active.mode === "tutor" && active.entries.length < tutorSize) {
      const turn = tutorTurn(
        active.cfg.level,
        data,
        active.entries,
        active.id,
        active.cfg.focus,
      );
      setValue("");
      setError("");
      setActive({
        ...active,
        turn,
        qs: [...active.qs, turn.q],
        graded: false,
        hinted: false,
        since: Date.now(),
        interrupted: false,
      });
      window.scrollTo(0, 0);
      return;
    }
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
  // Include a just-finished round immediately, even between minute ticks.
  const planTime = Math.max(
    Math.floor(now / 60000) * 60000,
    data[0]?.finished ?? 0,
  );
  const studyPlan = useMemo(
    () => recommend(data, level, planTime, timeline.length > 0),
    [data, level, planTime, timeline],
  );
  const due = useMemo(
      () => reviewQueue(historyAt(data, level), planTime),
      [data, level, planTime],
    ),
    nav = todayLabel(view);
  const idx = active ? active.entries.length - (active.graded ? 1 : 0) : 0,
    q = active?.qs[idx],
    roundLesson = lessonById(active?.cfg.lessonId),
    tip = q ? (roundLesson ? lessonMethod(roundLesson, q) : method(q)) : null,
    last = active?.entries[active.entries.length - 1];
  const capacity =
    active?.mode === "tutor" ? tutorSize : (active?.qs.length ?? 0);
  const appliedTutor = active?.mode === "tutor" && idx === tutorSize - 1;
  const practical =
    !!roundLesson && active?.mode === "lesson" && idx === active.qs.length - 1;
  const recent = active?.entries ?? [],
    currentStreak = [...recent].reverse().findIndex((e) => !right(e)),
    streak = currentStreak < 0 ? recent.length : currentStreak;
  const evidence = useMemo(
    () => coachingContext(data, level, planTime, data[0], timeline.length > 0),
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
  const personal = useMemo(
    () => tutorPlan(data, level, planTime),
    [data, level, planTime],
  );
  const tutorDone = data.some(
    (s) => s.mode === "tutor" && s.complete && s.day === utcDay(now),
  );
  const startTutor: StartTutor = (target, recall = false, stage = level) => {
    run(
      "tutor",
      {
        level: stage,
        ops: allowed(stage),
        count: tutorSize,
        duration: 0,
        focus: target,
      },
      recall && target ? [target] : undefined,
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
    const questions = freshSet(l, count, id(), data, active?.qs ?? []);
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
    if (result.mode === "tutor" && result.entries.length) {
      const target =
        result.entries.find((e) => !right(e) || e.hinted) ??
        [...result.entries].sort((a, b) => b.ms - a.ms)[0];
      return brief([result]) + "\n" + coachFor(target);
    }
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
  const memoryCard = (
    <MemoryCard
      data={data}
      level={level}
      now={now}
      open={() => navigate("memory")}
    />
  );
  const assistRound = () =>
    setActive((a) =>
      a && !a.graded ? { ...a, hinted: true, interrupted: true } : a,
    );
  function returnFromHelp() {
    const point = returnPoint;
    if (!point) return;
    rememberReturn(null);
    window.history.pushState(null, "", point.hash);
    routeFromHash();
    setResumeMix(point.hash.startsWith("#memory"));
    window.scrollTo(0, 0);
  }
  const resultPlan = studyPlan;
  const nextTechnique =
    result?.mode === "lesson" &&
    result.complete &&
    result.entries.length >= 5 &&
    result.entries.filter((e) => right(e) && !e.hinted).length >=
      result.entries.length * 0.8
      ? lessons
          .filter(
            (l) => l.id !== result.cfg.lessonId && l.level >= result.cfg.level,
          )
          .sort((a, b) => a.level - b.level)
          .find((l) => !lessonState(l, data, now).completed)
      : undefined;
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
      <HelpShell
        value={{
          go: (action, l, problem, course) => {
            const hash = window.location.hash;
            if (view === "round" && !active?.parent) rememberReturn(null);
            if (
              view !== "round" &&
              /^#(memory|lesson|guide|reason|results|arena)(\/[-a-zA-Z0-9]+)*$/.test(
                hash,
              )
            ) {
              rememberReturn({
                hash,
                label:
                  view === "results"
                    ? "Return to question review"
                    : view === "arena"
                      ? "Return to Arena"
                      : "Return to my question",
              });
            }
            if (action === "practice") practiseLesson(l);
            else if (action === "guide")
              startGuide({
                q: problem,
                lesson: course,
                level:
                  course?.level ??
                  (view === "round"
                    ? (active?.turn?.level ?? active?.cfg.level)
                    : undefined) ??
                  level,
              });
            else {
              openLesson(l);
              window.history.replaceState(
                null,
                "",
                "#lesson/" + l.id + "/quick",
              );
            }
          },
        }}
      >
        {returnPoint &&
          window.location.hash !== returnPoint.hash &&
          ["lesson", "results", "guide", "reason", "resources"].includes(
            view,
          ) && (
            <div className="resume-bar">
              <button className="btn light" onClick={returnFromHelp}>
                <ChevronLeft size={16} />
                {returnPoint.label}
              </button>
              <button className="text-btn" onClick={() => rememberReturn(null)}>
                Dismiss
              </button>
            </div>
          )}
        {view === "round" && active?.parent && (
          <div className="resume-bar">
            <span>
              Extra practice · Return at any time. Marked answers will be saved.
            </span>
            <button
              className="btn light"
              onClick={() =>
                finish(active, active.entries.length === active.qs.length, true)
              }
            >
              Return to my question
            </button>
          </div>
        )}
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
                {active.mode === "sprint"
                  ? "Your sprint timer is running."
                  : active.mode === "placement"
                    ? "Your placement check is in progress."
                    : "Resume " +
                      (active.graded ? "feedback on " : "") +
                      prompt(
                        active.qs[
                          active.graded
                            ? active.entries.length - 1
                            : active.entries.length
                        ],
                      ) +
                      (active.hinted ? " · Assisted" : "")}
              </span>
              <button className="btn dark" onClick={() => navigate("round")}>
                Resume session
              </button>
            </div>
          )}
        {view === "practice" && upcoming[0]?.due <= now && memoryCheck}
        {view === "practice" && (
          <Dashboard
            guide={
              <GuideShortcut
                data={data}
                now={now}
                open={() => navigate("coach")}
              />
            }
            data={data}
            now={now}
            level={level}
            onLevel={selectLevel}
            reasoning={
              <>
                {" "}
                {memoryCard}
                <ReasonCard
                  data={data}
                  now={now}
                  level={level}
                  open={openReason}
                />
              </>
            }
            tutor={{ plan: personal, start: startTutor, done: tutorDone }}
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
        {view === "guide" &&
          (guide && !data.some((s) => s.id === guide.id) ? (
            <GuideRoom
              key={guide.id}
              initial={guide}
              back={() => navigate("coach")}
              finish={(s) => {
                persist(s);
                openResult(s);
              }}
            />
          ) : (
            <div className="narrow panel content">
              <h1>Coaching session closed</h1>
              <p>
                Finished sessions are in Progress. Unfinished work stays on the
                device where you started.
              </p>
              <button className="btn blue" onClick={() => navigate("coach")}>
                Open Coach
              </button>{" "}
              <button
                className="btn light"
                onClick={() => navigate("progress")}
              >
                Progress
              </button>
            </div>
          ))}
        {view === "reason" && (
          <ReasonGame
            key={selected.id}
            lesson={selected}
            data={data}
            open={openReason}
            back={() => navigate("learn")}
            finish={(s) => {
              persist(s);
              openResult(s);
            }}
          />
        )}
        {view === "memory" && (
          <MemoryLab
            autoResume={resumeMix}
            guide={(lesson, e) => startGuide({ lesson, q: e.q })}
            data={data}
            level={level}
            now={now}
            learn={openLesson}
            back={() => navigate("learn")}
            open={openResult}
            save={(s) => {
              persist(s);
              openResult(s);
            }}
          />
        )}
        {view === "learn" && (
          <Academy
            reasoning={
              <>
                {" "}
                {memoryCard}
                <ReasonCard
                  data={data}
                  now={now}
                  level={level}
                  open={openReason}
                />
              </>
            }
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
            initialTab={
              window.location.hash.endsWith("/quick") ? "quick" : "visual"
            }
            finish={(s) => {
              persist(s);
              openResult(s);
            }}
            openResult={openResult}
            guide={() => startGuide({ lesson: selected })}
            reason={() => openReason(selected)}
            key={
              selected.id +
              (window.location.hash.endsWith("/quick") ? "-quick" : "")
            }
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
              <>
                {memoryCard}
                <TutorReport
                  key={level}
                  data={data}
                  level={level}
                  now={now}
                  start={startTutor}
                  learn={openLesson}
                />
                <GuideProgress data={data} now={now} start={startGuide} />
                <ReasonProgress data={data} now={now} open={openReason} />
                <StageProgress
                  history={data}
                  changes={timeline}
                  level={level}
                  place={startPlacement}
                  plan={studyPlan}
                  next={() => startPlan(studyPlan)}
                />
              </>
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
                  Missed, skipped and hinted questions appear here. Solve one
                  unaided to see it again in a day, then three days later. A
                  third unaided recall retires it.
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
                    Each correct answer without a hint earns one point. Finish
                    the timer to save a sprint record.
                  </p>
                )}
                <div className="config-form">
                  <ConfigForm cfg={cfg} change={updateConfig} mode={setup} />
                </div>
                <div className="actions">
                  <button className="btn blue" onClick={() => run(setup, cfg)}>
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
                      : (active.turn?.level ?? active.cfg.level),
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
                          active.entries.length === capacity,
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
                  : idx + 1 + " of " + capacity}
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
                        (active.started + active.cfg.duration * 1000 - now) /
                          1000,
                      ),
                    ) + "s left"
                  : "Untimed"}
              </span>
            </div>
            {active.turn && (
              <div className="tutor-reason" role="status">
                <Sparkles size={17} />
                <span>{active.turn.reason}</span>
              </div>
            )}
            <section className="panel question-card">
              <div className="progress-line">
                <i
                  style={{
                    width:
                      (active.mode === "sprint"
                        ? Math.min(
                            100,
                            (now - active.started) / 10 / active.cfg.duration,
                          )
                        : (100 * active.entries.length) /
                          (active.mode === "placement" ? 18 : capacity)) + "%",
                  }}
                />
              </div>
              <div className="question-label">
                {active.mode === "placement" ? "Placement · " : ""}
                {practical || appliedTutor
                  ? "Apply the method"
                  : q.op === "root"
                    ? "Square root · nearest whole number"
                    : operations[q.op]}
              </div>
              <h2
                className={
                  practical || appliedTutor ? "applied-question" : "equation"
                }
              >
                {appliedTutor
                  ? everyday(q)
                  : practical && roundLesson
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
                        onClick={() => setActive({ ...active, hinted: true })}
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
                      {active.mode === "tutor" && <StepGuide key={idx} q={q} />}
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
                    {active.mode === "tutor" && <TutorFeedback entry={last} />}
                    <div className="worked">
                      <b>{tip.name}</b>
                      {tip.steps.map((step, i) => (
                        <div key={i}>{step}</div>
                      ))}
                    </div>
                    {active.mode === "tutor" && (
                      <Explain key={idx} entry={last} />
                    )}
                    <button ref={nextField} className="btn blue" onClick={next}>
                      {active.entries.length === capacity &&
                      active.mode !== "sprint"
                        ? "See results"
                        : "Next question"}
                    </button>
                  </div>
                )
              )}
            </section>
            {active.mode !== "placement" && (
              <QuestionHelp
                key={active.id + ":" + idx}
                q={q}
                course={roundLesson}
                typed={value}
                attempt={active.graded ? last : undefined}
                assist={active.graded ? undefined : assistRound}
                chat={false}
                timed={active.mode === "sprint"}
              />
            )}
            {active.mode === "placement" && (
              <small className="qh-info">
                You can choose a lesson for each question in your results after
                placement.
              </small>
            )}
            {active.mode === "sprint" && sprintFeedback && (
              <p className="sprint-feedback" role="status">
                Previous answer · {sprintFeedback}
              </p>
            )}
            {active.mode !== "placement" && (
              <div className="round-coach">
                <CoachLink
                  text={questionBrief(
                    q,
                    roundLesson,
                    active.graded ? last : undefined,
                    value,
                    appliedTutor
                      ? everyday(q)
                      : practical && roundLesson
                        ? application(roundLesson, q)
                        : "",
                    studioOrigin,
                  )}
                  onOpen={active.graded ? undefined : assistRound}
                  label="Ask ChatGPT about this question"
                />
                {!active.graded && (
                  <small>
                    Opening coaching marks this question as assisted.
                  </small>
                )}
              </div>
            )}
          </div>
        )}
        {view === "results" && result?.mode === "memory" && (
          <MemoryResult
            s={result}
            data={data}
            now={now}
            home={() => navigate("memory")}
            learn={openLesson}
            guide={(lesson, e) => startGuide({ lesson, q: e.q })}
          />
        )}
        {view === "results" && !result && (
          <section className="panel content narrow">
            <h1>Round results</h1>
            <p>
              {sync
                ? "This round is unavailable in your current history."
                : "Loading your round…"}
            </p>
            <button className="btn light" onClick={() => navigate("progress")}>
              Open progress
            </button>
          </section>
        )}
        {view === "results" &&
          result?.mode === "reason" &&
          result.cfg.reason && (
            <ReasonResult
              guide={() =>
                startGuide({
                  q: result.entries[0].q,
                  lesson: lessonById(result.cfg.reason!.lesson),
                })
              }
              result={result}
              data={data}
              now={now}
              open={openReason}
              learn={openLesson}
              home={() => navigate("practice")}
            />
          )}
        {view === "results" &&
          result?.mode === "visual" &&
          result.cfg.visual &&
          (() => {
            const l = lessonById(result.cfg.lessonId)!,
              score = visualMarks(l, result);
            return (
              <VisualResult
                s={result}
                open={() => openLesson(l)}
                home={() => navigate("learn")}
                practice={() => practiseLesson(l)}
                reason={() => openReason(l)}
                guide={() =>
                  startGuide({
                    lesson: l,
                    q: score[0]
                      ? result.entries[0].q
                      : result.cfg.visual!.practice,
                  })
                }
              />
            );
          })()}
        {view === "results" &&
          result?.mode === "guided" &&
          result.cfg.guided && (
            <GuideResult
              s={result}
              data={data}
              now={now}
              start={startGuide}
              learn={openLesson}
              back={() => navigate("coach")}
            />
          )}
        {view === "results" &&
          result &&
          result.mode !== "memory" &&
          result.mode !== "visual" &&
          result.mode !== "guided" &&
          result.mode !== "reason" && (
            <div className="narrow">
              <button className="back" onClick={() => navigate("practice")}>
                <ChevronLeft size={16} />
                Practice studio
              </button>
              <div className="date-line">
                <Flag size={16} />
                {lessonById(result.cfg.lessonId)?.title ?? modes[result.mode]} ·
                Level {result.cfg.level}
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
                      {(result.mode === "coach" || result.mode === "example") &&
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
                  <CoachLink text={roundBrief} label="Coach me on this round" />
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
                    onClick={() => openLesson(lessonById(result.cfg.lessonId)!)}
                  >
                    Reopen lesson <BookOpen size={15} />
                  </button>
                  {nextTechnique && (
                    <p>
                      <button
                        className="btn blue"
                        onClick={() => openLesson(nextTechnique)}
                      >
                        Next lesson · {nextTechnique.title}{" "}
                        <ArrowRight size={16} />
                      </button>
                    </p>
                  )}
                  <button
                    className="btn light"
                    onClick={() => openReason(lessonById(result.cfg.lessonId)!)}
                  >
                    Spot the mistake
                  </button>
                </section>
              )}
              {result.mode === "tutor" && (
                <TutorResult
                  result={result}
                  start={startTutor}
                  progress={() => navigate("progress")}
                  learn={openLesson}
                />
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
                          {(result.mode === "placement" ||
                            result.mode === "tutor") &&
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
                        <QuestionHelp
                          q={e.q}
                          course={lessonById(result.cfg.lessonId)}
                          attempt={e}
                          guide={!supported(e.q)}
                        />
                        {supported(e.q) && (
                          <button
                            className="text-btn gc-review"
                            onClick={() =>
                              startGuide({
                                q: e.q,
                                level: e.level ?? result.cfg.level,
                                lesson:
                                  result.mode === "lesson"
                                    ? lessonById(result.cfg.lessonId)
                                    : undefined,
                              })
                            }
                          >
                            Work through this with my coach{" "}
                            <ArrowRight size={16} />
                          </button>
                        )}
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
            <h1>Your maths coach</h1>
            <GuideDesk
              data={data}
              now={now}
              level={level}
              start={startGuide}
              resume={resumeGuide}
            />
            <TutorInvite plan={personal} start={startTutor} done={tutorDone} />
            <details className="panel content tutor-rules">
              <summary>How the tutor adapts</summary>
              <p>
                Eight untimed questions start at your selected level. A miss or
                a hint brings another example. Two independent answers at the
                same level can unlock a harder question. A slower answer can
                bring extra practice when there are enough comparable times.
              </p>
              <p>
                Difficulty stays within one level of your starting point. The
                last question uses an everyday situation. Completed rounds count
                towards your daily streak.
              </p>
              <p>
                NumberSense chooses questions using your saved results. For a
                conversation about your reasoning, use the optional ChatGPT
                Study mode link below.
              </p>
              <button className="text-btn" onClick={() => navigate("progress")}>
                Open my technique map
              </button>
            </details>
            <section className="panel content coach-panel">
              <div className="coach-symbol">
                <Sparkles />
              </div>
              <h2>Work through it with ChatGPT</h2>
              <p>
                Open a coaching chat with your recent scores and tricky
                questions. Explain your method, get a hint, then try a similar
                calculation.
              </p>
              <div className="actions">
                <CoachLink text={coachText} />
                <Copy
                  value={coachingPlan(coachText)}
                  label="Copy for this chat"
                />
              </div>
              <p className="small">
                Choose your examples, copy your lesson and paste it into ChatGPT
                Study mode. Your tutor will wait for your answer.
              </p>
            </section>
            <div className="coach-shortcuts">
              <button className="btn light" onClick={() => navigate("learn")}>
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
              <p className="prewrap">{coachingPlan(coachText)}</p>
            </details>
          </div>
        )}
      </HelpShell>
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
