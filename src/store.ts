import { LIBRARY, MUSCLES, type Clip, type Exercise } from "./exercises";

export type Item = { id: string; ex: string; sets: number; reps: string; weight: string; rest: number };
export type Routine = { id: string; name: string; items: Item[]; u: number };
export type DoneSet = { w: string; r: string; done: boolean };
export type Session = {
  id: string;
  rid: string;
  name: string;
  at: number;
  mins: number;
  unit: string;
  ex: { ex: string; name: string; sets: DoneSet[] }[];
  u: number;
};
export type Active = {
  rid: string;
  name: string;
  at: number;
  i: number;
  ex: { ex: string; reps: string; rest: number; sets: DoneSet[] }[];
};
/** Everything that follows the person between devices. */
export type Data = {
  routines: Routine[];
  custom: Exercise[];
  clips: Record<string, Clip & { u: number }>;
  log: Session[];
  gone: Record<string, number>;
  unit: { v: "kg" | "lb"; u: number };
};
export type Local = { data: Data; active: Active | null };

export const emptyData = (): Data => ({
  routines: [],
  custom: [],
  clips: {},
  log: [],
  gone: {},
  unit: { v: "kg", u: 0 },
});

const STORE = "gym-routine-v1";

export function uid(): string {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(b, (x) => x.toString(36).padStart(2, "0")).join("");
}
export function loadLocal(): Local {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) {
      const j = JSON.parse(raw) as Local;
      return { active: j.active ?? null, data: { ...emptyData(), ...j.data } };
    }
  } catch {
    /* storage blocked: start fresh, still usable for this visit */
  }
  return { data: emptyData(), active: null };
}
export function saveLocal(l: Local): boolean {
  try {
    localStorage.setItem(STORE, JSON.stringify(l));
    return true;
  } catch {
    return false;
  }
}

/** Newest copy of each thing wins; a deletion wins over any older edit. */
export function merge(a: Data, b: Data): Data {
  const gone: Record<string, number> = { ...a.gone };
  for (const [k, t] of Object.entries(b.gone)) gone[k] = Math.max(gone[k] ?? 0, t);
  const list = <X extends { id: string; u?: number }>(x: X[], y: X[]): X[] => {
    const m = new Map<string, X>();
    for (const i of [...x, ...y]) {
      const old = m.get(i.id);
      if (!old || (i.u ?? 0) > (old.u ?? 0)) m.set(i.id, i);
    }
    return [...m.values()].filter((i) => !((gone[i.id] ?? 0) >= (i.u ?? 0) && gone[i.id]));
  };
  const clips = { ...a.clips };
  for (const [k, c] of Object.entries(b.clips)) if (!clips[k] || c.u > clips[k].u) clips[k] = c;
  return {
    routines: list(a.routines, b.routines),
    custom: list(a.custom, b.custom),
    log: list(a.log, b.log).sort((x, y) => y.at - x.at),
    clips,
    gone,
    unit: b.unit.u > a.unit.u ? b.unit : a.unit,
  };
}

/* ---------- backup files and copy links ---------- */
const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
const int = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const arr = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]).filter((x) => x && typeof x === "object") : []);
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,40}$/.test(v);
const clipOf = (v: unknown): Clip | null => {
  const c = obj(v);
  return typeof c.yt === "string" && /^[\w-]{11}$/.test(c.yt) && typeof c.s === "number" && typeof c.e === "number"
    ? { yt: c.yt, s: c.s, e: c.e, ...(typeof c.by === "string" ? { by: c.by.slice(0, 60) } : {}) }
    : null;
};

/** Reads a backup made by this site. Returns null if it is something else. */
export function readBackup(text: string): Data | null {
  let j: Record<string, unknown>;
  try {
    j = obj(JSON.parse(text));
  } catch {
    return null;
  }
  if (j.app !== "gym-routine") return null;
  const d = obj(j.data);
  const u = (v: unknown) => int(v, 0, Date.now(), 0);
  const clips: Data["clips"] = {};
  for (const [k, v] of Object.entries(obj(d.clips))) {
    const c = clipOf(v);
    if (c && isId(k)) clips[k] = { ...c, u: u(obj(v).u) };
  }
  const unit = obj(d.unit);
  return {
    routines: arr(d.routines).filter((r) => isId(r.id)).map((r) => ({
      id: r.id as string,
      name: str(r.name, 60) || "Routine",
      u: u(r.u),
      items: arr(r.items).filter((i) => isId(i.ex)).map((i) => ({
        id: isId(i.id) ? i.id : uid(),
        ex: i.ex as string,
        sets: Math.round(int(i.sets, 1, 20, 3)),
        reps: str(i.reps, 10),
        weight: str(i.weight, 7),
        rest: int(i.rest, 0, 600, 90),
      })),
    })),
    custom: arr(d.custom).filter((x) => isId(x.id)).map((x) => ({
      id: x.id as string,
      name: str(x.name, 60) || "Exercise",
      muscle: MUSCLES.find((m) => m === x.muscle) ?? "Core",
      gear: str(x.gear, 20) || "Other",
      cues: [],
      aka: [],
      clip: clipOf(x.clip),
      custom: true,
      u: u(x.u),
    })),
    clips,
    log: arr(d.log).filter((s) => isId(s.id)).map((s) => ({
      id: s.id as string,
      rid: str(s.rid, 40),
      name: str(s.name, 60),
      at: u(s.at),
      mins: int(s.mins, 0, 1e5, 1),
      unit: s.unit === "lb" ? "lb" : "kg",
      u: u(s.u),
      ex: arr(s.ex).map((e) => ({
        ex: str(e.ex, 40),
        name: str(e.name, 60),
        sets: arr(e.sets).map((k) => ({ w: str(k.w, 7), r: str(k.r, 5), done: k.done === true })),
      })),
    })),
    gone: {},
    unit: { v: unit.v === "lb" ? "lb" : "kg", u: u(unit.u) },
  };
}
export const writeBackup = (d: Data) => JSON.stringify({ app: "gym-routine", v: 1, data: { ...d, gone: {} } });

/** Packs text small enough to travel in a link's # part, which is never sent to a server. */
export async function pack(text: string): Promise<string> {
  const z = new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const b = new Uint8Array(await new Response(z).arrayBuffer());
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export async function unpack(code: string): Promise<string> {
  const b = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
}

export function allExercises(d: Data): Exercise[] {
  return [...d.custom, ...LIBRARY].map((x) => (d.clips[x.id] ? { ...x, clip: d.clips[x.id] } : x));
}

/** Accepts watch, share, shorts and embed links, or a bare video id. */
export function parseYouTube(text: string): { yt: string; t: number } | null {
  const s = text.trim();
  if (/^[\w-]{11}$/.test(s)) return { yt: s, t: 0 };
  try {
    const u = new URL(/^https?:/.test(s) ? s : "https://" + s);
    const h = u.hostname.replace(/^(www|m|music)\./, "");
    let id = "";
    if (h === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (h === "youtube.com" || h === "youtube-nocookie.com")
      id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? "";
    if (!/^[\w-]{11}$/.test(id)) return null;
    const raw = u.searchParams.get("t") ?? u.searchParams.get("start") ?? "";
    const m = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    return { yt: id, t: m ? +(m[1] ?? 0) * 3600 + +(m[2] ?? 0) * 60 + +(m[3] ?? 0) : 0 };
  } catch {
    return null;
  }
}
export const fmt = (s: number) => {
  const v = Math.max(0, Math.round(s * 10) / 10);
  const sec = v % 60;
  return Math.floor(v / 60) + ":" + (sec < 10 ? "0" : "") + (Number.isInteger(sec) ? sec : sec.toFixed(1));
};
export const toSec = (t: string): number => {
  const p = t.trim().replace(",", ".").split(":").map(Number);
  return p.some((n) => !isFinite(n) || n < 0) ? NaN : p.reduce((a, n) => a * 60 + n, 0);
};

/* ---------- reading a pasted routine ---------- */
const SWAP: Record<string, string> = { db: "dumbbell", bb: "barbell", kb: "kettlebell", tricep: "triceps", biceps: "bicep" };
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9°\s-]/g, " ")
    .replace(/-/g, " ")
    .split(/\s+/)
    .filter((w) => w && !["the", "a", "with", "on"].includes(w))
    .map((w) => SWAP[w] ?? (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") && w !== "triceps" ? w.slice(0, -1) : w));

export function findExercise(name: string, all: Exercise[]): { ex: Exercise; score: number } | null {
  const q = words(name);
  if (!q.length) return null;
  const key = [...q].sort().join(" ");
  let best: { ex: Exercise; score: number } | null = null;
  for (const ex of all)
    for (const n of [ex.name, ...ex.aka]) {
      const w = words(n);
      const same = [...w].sort().join(" ") === key;
      const hit = q.filter((x) => w.includes(x)).length;
      const score = same ? 1 : ((2 * hit) / (q.length + w.length)) * 0.98;
      if (!best || score > best.score) best = { ex, score };
    }
  return best && best.score >= 0.74 ? best : null;
}

export type Parsed = { name: string; rows: { raw: string; ex: Exercise | null; name: string; sets: number; reps: string; weight: string }[] }[];
export function parseRoutine(text: string, all: Exercise[]): Parsed {
  const out: Parsed = [];
  for (const line of text.split(/\r?\n/)) {
    const raw = line.replace(/^\s*(?:[-*•·]|\d{1,2}[.)])\s*/, "").trim();
    if (!raw) continue;
    const plan = raw.match(/(\d{1,2})\s*(?:x|×|\*|sets?(?:\s*(?:of|x|×))?)\s*(\d+(?:\s*[-–]\s*\d+)?\s*(?:s|sec|min)?(?![a-z]))/i);
    const wt = (plan ? raw.replace(plan[0], " ") : raw).match(/(\d+(?:[.,]\d+)?)\s*(?:kgs?|lbs?)\b/i);
    let name = raw;
    if (plan) name = name.replace(plan[0], " ");
    if (wt) name = name.replace(wt[0], " ");
    name = name.replace(/\breps?\b|@/gi, " ").replace(/[\s:,–-]+$/, "").replace(/^[\s:,–-]+/, "").replace(/\s+/g, " ").trim();
    const hit = findExercise(name, all);
    if (!plan && !(hit && hit.score >= 0.98)) {
      out.push({ name: raw.replace(/[:\s]+$/, "").slice(0, 60), rows: [] });
      continue;
    }
    if (!name) continue;
    if (!out.length) out.push({ name: "My routine", rows: [] });
    out[out.length - 1].rows.push({
      raw,
      ex: hit?.ex ?? null,
      name: name.slice(0, 60),
      sets: plan ? Math.min(20, Math.max(1, +plan[1])) : 3,
      reps: plan ? plan[2].replace(/\s+/g, "") : "10",
      weight: wt ? wt[1].replace(",", ".") : "",
    });
  }
  return out.filter((r) => r.rows.length);
}
