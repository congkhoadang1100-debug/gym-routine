import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MUSCLES, type Exercise, type Muscle } from "./exercises";
import { ClipPlayer, type Player } from "./Clip";
import {
  allExercises,
  fmt,
  loadLocal,
  merge,
  pack,
  parseRoutine,
  parseYouTube,
  readBackup,
  saveLocal,
  toSec,
  uid,
  unpack,
  writeBackup,
  type Active,
  type Data,
  type DoneSet,
  type Item,
  type Local,
  type Routine,
} from "./store";

const go = (h: string) => {
  location.hash = h;
};
const back = () => (history.length > 1 ? history.back() : go(""));
const num = (s: string) => parseFloat(s.replace(",", ".")) || 0;
const isTime = (r: string) => /[a-z]/i.test(r);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const day = (t: number) =>
  new Date(t).toLocaleDateString("en", { weekday: "short", day: "numeric", month: "short" });
const thumb = (x?: Exercise) => (x?.clip ? `https://i.ytimg.com/vi/${x.clip.yt}/mqdefault.jpg` : "");
const newItem = (ex: string): Item => ({ id: uid(), ex, sets: 3, reps: "10", weight: "", rest: 90 });

/* ---------- small pieces ---------- */
const PATHS: Record<string, string> = {
  back: "M15 5l-7 7 7 7",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  x: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM16.5 16.5L21 21",
  gear: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
};
const Icon = ({ n }: { n: string }) => (
  <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
    <path d={PATHS[n]} />
  </svg>
);
const Thumb = ({ x }: { x?: Exercise }) =>
  x?.clip ? (
    <img className="thumb" src={thumb(x)} alt="" loading="lazy" width={320} height={180} />
  ) : (
    <span className="thumb none">No video</span>
  );

/** A loaded bar: one plate per exercise, coloured by muscle, taller with more sets. */
function Barbell({ plates, big }: { plates: { m: string; sets: number }[]; big?: boolean }) {
  return (
    <div className={big ? "bar big" : "bar"} aria-hidden="true">
      <i className="shaft" />
      <i className="collar" />
      {plates.slice(0, 12).map((p, k) => (
        <i key={k} className={"plate m-" + p.m} style={{ height: `${Math.min(100, 46 + p.sets * 11)}%` }} />
      ))}
      <i className="sleeve" />
    </div>
  );
}
function Top({ title, right, onBack = back }: { title: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <header className="top">
      <button type="button" className="ico" onClick={onBack} aria-label="Back">
        <Icon n="back" />
      </button>
      <h1>{title}</h1>
      {right}
    </header>
  );
}

/* ---------- app ---------- */
type Ask = { text: string; yes: string; run: () => void; no?: () => void };
type Toast = { text: string; undo?: () => void };

export function App() {
  const [local, setLocal] = useState<Local>(loadLocal);
  const [route, setRoute] = useState(() => location.hash.replace(/^#\/?/, ""));
  const [toast, setToast] = useState<Toast | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const ref = useRef(local);
  ref.current = local;

  const put = useCallback((f: (l: Local) => Local) => {
    const n = f(ref.current);
    ref.current = n;
    if (!saveLocal(n)) setToast({ text: "This browser isn't letting the site save" });
    setLocal(n);
  }, []);
  const edit = useCallback(
    (f: (d: Data) => Data) => put((l) => ({ ...l, data: f(l.data) })),
    [put],
  );
  const setActive = useCallback((a: Active | null) => put((l) => ({ ...l, active: a })), [put]);
  const say = useCallback((text: string, undo?: () => void) => setToast({ text, undo }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 7000 : 3000);
    return () => clearTimeout(t);
  }, [toast]);

  /* bring in a backup or a copy from another device, on top of what is here */
  const bring = useCallback(
    (d: Data) => {
      const n = plural(d.routines.length, "routine");
      const h = d.log.length ? ` and ${plural(d.log.length, "workout")}` : "";
      setAsk({
        text: `Add ${n}${h} to this device? What you already have here is kept.`,
        yes: "Add them",
        run: () => {
          // Things deleted here come back, because the person asked for them.
          edit((c) => ({ ...merge({ ...c, gone: {} }, d) }));
          go("");
          say("Added to this device");
        },
      });
    },
    [edit, say],
  );
  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => undefined);
  }, []);
  // Two open tabs would otherwise overwrite each other.
  useEffect(() => {
    const f = () => {
      const l = loadLocal();
      ref.current = l;
      setLocal(l);
    };
    addEventListener("storage", f);
    return () => removeEventListener("storage", f);
  }, []);

  /* pages live in the hash, so the phone's back button works */
  useEffect(() => {
    const f = () => {
      const h = location.hash.replace(/^#\/?/, "");
      if (h.startsWith("copy-")) {
        history.replaceState(null, "", location.pathname);
        setRoute("");
        unpack(h.slice(5))
          .then(readBackup)
          .catch(() => null)
          .then((d) => (d ? bring(d) : say("That link is incomplete. Copy it again.")));
        return;
      }
      setRoute(h);
      scrollTo(0, 0);
    };
    f();
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, [bring, say]);

  const data = local.data;
  const all = useMemo(() => allExercises(data), [data]);
  const byId = useMemo(() => new Map(all.map((x) => [x.id, x])), [all]);

  const saveRoutine = (r: Routine) =>
    edit((d) => {
      const n = { ...r, u: Date.now() };
      return {
        ...d,
        routines: d.routines.some((x) => x.id === r.id)
          ? d.routines.map((x) => (x.id === r.id ? n : x))
          : [...d.routines, n],
      };
    });
  const drop = (kind: "routines" | "log" | "custom", id: string, label: string) => {
    const at = ref.current.data[kind].findIndex((x) => x.id === id);
    const old = ref.current.data[kind][at];
    if (!old) return;
    edit((d) => ({
      ...d,
      [kind]: (d[kind] as { id: string }[]).filter((x) => x.id !== id),
      gone: { ...d.gone, [id]: Date.now() },
    }));
    say(`${label} deleted`, () => {
      edit((d) => {
        const gone = { ...d.gone };
        delete gone[id];
        const l = [...d[kind]] as { id: string }[];
        // A newer stamp than the deletion, so other devices bring it back too.
        l.splice(at, 0, Object.assign({}, old, { u: Date.now() + 1 }));
        return { ...d, [kind]: l, gone };
      });
      setToast(null);
    });
  };
  const start = (r: Routine) => {
    const run = () => {
      setActive({
        rid: r.id,
        name: r.name,
        at: Date.now(),
        i: 0,
        ex: r.items.map((it) => ({
          ex: it.ex,
          reps: it.reps,
          rest: it.rest,
          sets: Array.from({ length: it.sets }, () => ({
            w: it.weight,
            r: it.reps.match(/\d+/)?.[0] ?? "",
            done: false,
          })),
        })),
      });
      go("workout");
    };
    if (ref.current.active)
      setAsk({ text: `${ref.current.active.name} is still running. Drop it and start ${r.name}?`, yes: "Start new", run });
    else run();
  };

  const ctx: Ctx = { data, all, byId, edit, saveRoutine, drop, start, say, setAsk, bring };
  const [page, id = ""] = route.split("/");
  const routine = data.routines.find((r) => r.id === id);
  let view: ReactNode;
  if (page === "routine" && routine) view = <RoutinePage key={id} r={routine} c={ctx} />;
  else if (page === "add" && routine) view = <Library c={ctx} pick={routine} />;
  else if (page === "exercises") view = <Library c={ctx} />;
  else if (page === "exercise" && byId.has(id)) view = <ExercisePage key={id} x={byId.get(id)!} c={ctx} />;
  else if (page === "video" && byId.has(id)) view = <VideoPage key={id} x={byId.get(id)!} c={ctx} />;
  else if (page === "new") view = <NewExercise c={ctx} rid={id} />;
  else if (page === "paste") view = <Paste c={ctx} />;
  else if (page === "history") view = <History c={ctx} />;
  else if (page === "settings") view = <Settings c={ctx} />;
  else if (page === "workout" && local.active) view = <Workout a={local.active} c={ctx} set={setActive} />;
  else view = <Home c={ctx} />;
  const tab = page === "exercises" ? 1 : page === "history" ? 2 : 0;
  const tabs = ["", "exercises", "history"].includes(page);

  return (
    <div className={"app p-" + (page || "home")}>
      {view}
      {local.active && page !== "workout" && (
        <a className="resume" href="#workout">
          <b>{local.active.name}</b> in progress <span>Resume</span>
        </a>
      )}
      {tabs && (
        <nav className="tabs">
          {[
            ["#", "Routines"],
            ["#exercises", "Exercises"],
            ["#history", "History"],
          ].map(([h, t], k) => (
            <a key={h} href={h} aria-current={k === tab ? "page" : undefined}>
              {t}
            </a>
          ))}
        </nav>
      )}
      <div aria-live="polite">
        {toast && (
          <div className="toast">
            {toast.text}
            {toast.undo && (
              <button type="button" onClick={toast.undo}>
                Undo
              </button>
            )}
          </div>
        )}
      </div>
      {ask && <Dialog a={ask} close={() => setAsk(null)} />}
    </div>
  );
}
type Ctx = {
  data: Data;
  all: Exercise[];
  byId: Map<string, Exercise>;
  edit: (f: (d: Data) => Data) => void;
  saveRoutine: (r: Routine) => void;
  drop: (k: "routines" | "log" | "custom", id: string, label: string) => void;
  start: (r: Routine) => void;
  say: (t: string, undo?: () => void) => void;
  setAsk: (a: Ask | null) => void;
  bring: (d: Data) => void;
};

function Dialog({ a, close }: { a: Ask; close: () => void }) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    d.current?.showModal();
  }, []);
  return (
    <dialog ref={d} onClose={close}>
      <p>{a.text}</p>
      <div className="row">
        <button type="button" className="btn line" onClick={() => { a.no?.(); close(); }}>
          Cancel
        </button>
        <button type="button" className="btn" onClick={() => { close(); a.run(); }}>
          {a.yes}
        </button>
      </div>
    </dialog>
  );
}

/* ---------- routines ---------- */
const platesOf = (r: Routine, c: Ctx) =>
  r.items.map((i) => ({ m: c.byId.get(i.ex)?.muscle ?? "Core", sets: i.sets }));

function Home({ c }: { c: Ctx }) {
  const { routines, log } = c.data;
  const last = (id: string) => log.find((s) => s.rid === id)?.at ?? 0;
  const ready = routines.filter((r) => r.items.length);
  const next = [...ready].sort((a, b) => last(a.id) - last(b.id))[0];
  const add = () => {
    const r: Routine = { id: uid(), name: `Day ${routines.length + 1}`, items: [], u: 0 };
    c.saveRoutine(r);
    go("routine/" + r.id);
  };
  const demo = ["Legs", "Legs", "Chest", "Back", "Shoulders", "Arms", "Core"].map((m, k) => ({ m, sets: 5 - k * 0.55 }));
  return (
    <main>
      <section className="hero">
        <div className="bartop">
          <span>Gym routine</span>
          <a className="ico" href="#settings" aria-label="Settings and other devices">
            <Icon n="gear" />
          </a>
        </div>
        <Barbell big plates={next ? platesOf(next, c) : demo} />
        {next ? (
          <>
            <h1>{next.name}</h1>
            <p>
              Up next. {plural(next.items.length, "exercise")},{" "}
              {plural(next.items.reduce((n, i) => n + i.sets, 0), "set")}
              {last(next.id) ? `, last done ${day(last(next.id))}` : ""}.
            </p>
            <button type="button" className="btn wide" onClick={() => c.start(next)}>
              Start workout
            </button>
          </>
        ) : (
          <>
            <h1>Load the bar</h1>
            <p>Each exercise you add becomes a plate, coloured by muscle. Every one comes with a looping video.</p>
            {!routines.length && (
              <div className="row">
                <button type="button" className="btn" onClick={add}>
                  Build a routine
                </button>
                <a className="btn line" href="#paste">
                  Paste it as text
                </a>
              </div>
            )}
          </>
        )}
      </section>
      {routines.length > 0 && (
        <section className="pad">
          <h2>Your routines</h2>
          <ul className="routines">
            {routines.map((r) => (
              <li key={r.id}>
                <a href={"#routine/" + r.id}>
                  <strong>{r.name}</strong>
                  <span>
                    {r.items.length ? plural(r.items.length, "exercise") : "Empty, tap to add exercises"}
                    {last(r.id) ? `, last ${day(last(r.id))}` : ""}
                  </span>
                  <Barbell plates={platesOf(r, c)} />
                </a>
              </li>
            ))}
          </ul>
          <div className="row">
            <button type="button" className="btn" onClick={add}>
              New routine
            </button>
            <a className="btn line" href="#paste">
              Paste as text
            </a>
          </div>
        </section>
      )}
    </main>
  );
}

function RoutinePage({ r, c }: { r: Routine; c: Ctx }) {
  const [open, setOpen] = useState("");
  const [name, setName] = useState(r.name);
  const upd = (id: string, p: Partial<Item>) =>
    c.saveRoutine({ ...r, items: r.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  const move = (k: number, by: number) => {
    const l = [...r.items];
    const [m] = l.splice(k, 1);
    l.splice(k + by, 0, m);
    c.saveRoutine({ ...r, items: l });
  };
  return (
    <main>
      <Top title="Routine" onBack={() => go("")} />
      <section className="pad">
        <label className="title">
          <span className="sr">Routine name</span>
          <input
            id="routine-name"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => {
              const n = name.trim();
              if (!n) setName(r.name);
              else if (n !== r.name) c.saveRoutine({ ...r, name: n });
            }}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </label>
        <Barbell plates={platesOf(r, c)} />
        <ol className="items">
          {r.items.map((it, k) => {
            const x = c.byId.get(it.ex);
            const isOpen = open === it.id;
            return (
              <li key={it.id} className={isOpen ? "open" : ""}>
                <div className="item">
                  <a href={"#exercise/" + it.ex} aria-label={`Watch ${x?.name ?? "exercise"}`}>
                    <Thumb x={x} />
                  </a>
                  <button type="button" className="grow" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : it.id)}>
                    <strong>{x?.name ?? "Deleted exercise"}</strong>
                    <span>
                      {it.sets} × {it.reps}
                      {it.weight && `, ${it.weight} ${c.data.unit.v}`}
                      <em>Edit</em>
                    </span>
                  </button>
                </div>
                {isOpen && (
                  <div className="editor">
                    <Step id={"s" + it.id} label="Sets" value={it.sets} min={1} max={20} step={1} set={(v) => upd(it.id, { sets: v })} />
                    <label>
                      Reps or time
                      <input id={"r" + it.id} value={it.reps} maxLength={10} placeholder="8-12 or 45s" onChange={(e) => upd(it.id, { reps: e.target.value })} />
                    </label>
                    <label>
                      Weight ({c.data.unit.v})
                      <input id={"w" + it.id} value={it.weight} inputMode="decimal" maxLength={7} placeholder="None" onChange={(e) => upd(it.id, { weight: e.target.value.replace(/[^\d.,]/g, "") })} />
                    </label>
                    <Step id={"t" + it.id} label="Rest (sec)" value={it.rest} min={0} max={600} step={15} set={(v) => upd(it.id, { rest: v })} />
                    <div className="tools">
                      <button type="button" disabled={!k} onClick={() => move(k, -1)}>
                        <Icon n="up" /> Up
                      </button>
                      <button type="button" disabled={k === r.items.length - 1} onClick={() => move(k, 1)}>
                        <Icon n="down" /> Down
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          c.saveRoutine({ ...r, items: r.items.filter((i) => i.id !== it.id) });
                          c.say(`${x?.name ?? "Exercise"} removed`, () => c.saveRoutine(r));
                        }}
                      >
                        <Icon n="x" /> Remove
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {!r.items.length && <p className="empty">No exercises yet. Add the first one to load the bar.</p>}
        <a className={r.items.length ? "btn line wide" : "btn wide"} href={"#add/" + r.id}>
          <Icon n="plus" /> Add exercises
        </a>
        <div className="quiet">
          <button
            type="button"
            onClick={() => {
              const n = { ...r, id: uid(), name: r.name.slice(0, 55) + " copy", items: r.items.map((i) => ({ ...i, id: uid() })) };
              c.saveRoutine(n);
              go("routine/" + n.id);
              c.say("Routine copied");
            }}
          >
            Duplicate
          </button>
          <button type="button" onClick={() => { go(""); c.drop("routines", r.id, r.name); }}>
            Delete routine
          </button>
        </div>
      </section>
      {r.items.length > 0 && (
        <div className="dock">
          <button type="button" className="btn wide" onClick={() => c.start(r)}>
            Start workout
          </button>
        </div>
      )}
    </main>
  );
}
function Step({ id, label, value, min, max, step, set }: { id: string; label: string; value: number; min: number; max: number; step: number; set: (v: number) => void }) {
  return (
    <div className="step" role="group" aria-label={label}>
      <span id={id}>{label}</span>
      <div>
        <button type="button" aria-label={"Less " + label} disabled={value <= min} onClick={() => set(Math.max(min, value - step))}>
          −
        </button>
        <output>{value}</output>
        <button type="button" aria-label={"More " + label} disabled={value >= max} onClick={() => set(Math.min(max, value + step))}>
          +
        </button>
      </div>
    </div>
  );
}

function Paste({ c }: { c: Ctx }) {
  const [t, setT] = useState("");
  const got = useMemo(() => parseRoutine(t, c.all), [t, c.all]);
  const save = () => {
    const now = Date.now();
    const made: Exercise[] = [];
    const rs: Routine[] = got.map((g) => ({
      id: uid(),
      name: g.name,
      u: now,
      items: g.rows.map((w) => {
        let ex = w.ex ?? made.find((m) => m.name.toLowerCase() === w.name.toLowerCase());
        if (!ex) {
          ex = { id: "c" + uid(), name: w.name, muscle: "Core", gear: "Other", cues: [], aka: [], clip: null, custom: true, u: now };
          made.push(ex);
        }
        return { ...newItem(ex.id), sets: w.sets, reps: w.reps, weight: w.weight };
      }),
    }));
    c.edit((d) => ({ ...d, custom: [...d.custom, ...made], routines: [...d.routines, ...rs] }));
    c.say(`${plural(rs.length, "routine")} added`);
    go(rs.length === 1 ? "routine/" + rs[0].id : "");
  };
  return (
    <main>
      <Top title="Paste a routine" onBack={() => go("")} />
      <section className="pad">
        <label className="field">
          One exercise per line. A line without sets starts a new routine.
          <textarea
            id="paste"
            rows={9}
            value={t}
            onChange={(e) => setT(e.target.value)}
            placeholder={"Push day\nBench press 4x8 60kg\nLateral raise 3x15 8kg\n\nPull day\nLat pulldown 4x10\nBarbell row 3x8"}
          />
        </label>
        {got.map((g, k) => (
          <div key={k} className="found">
            <h2>{g.name}</h2>
            <ul>
              {g.rows.map((w, n) => (
                <li key={n}>
                  <Thumb x={w.ex ?? undefined} />
                  <div>
                    <strong>{w.ex?.name ?? w.name}</strong>
                    <span>
                      {w.sets} × {w.reps}
                      {w.weight && `, ${w.weight} ${c.data.unit.v}`}
                      {!w.ex && ". Not in the library, you can add a video after"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {t.trim() && !got.length && <p className="empty">Nothing found yet. Write sets and reps like 4x8 after each exercise.</p>}
        <button type="button" className="btn wide" disabled={!got.length} onClick={save}>
          {got.length ? `Add ${plural(got.length, "routine")}` : "Add routine"}
        </button>
      </section>
    </main>
  );
}

/* ---------- exercises ---------- */
let keepQ = "";
let keepM: Muscle | "" = "";
function Library({ c, pick }: { c: Ctx; pick?: Routine }) {
  const [q, setQ] = useState(keepQ);
  const [m, setM] = useState<Muscle | "">(keepM);
  keepQ = q;
  keepM = m;
  const list = useMemo(() => {
    const w = q.toLowerCase().split(/[\s-]+/).filter(Boolean);
    return c.all.filter((x) => {
      if (m && x.muscle !== m) return false;
      const hay = [x.name, x.gear, x.muscle, ...x.aka].join(" ").toLowerCase();
      return w.every((s) => hay.includes(s));
    });
  }, [q, m, c.all]);
  const count = (id: string) => pick?.items.filter((i) => i.ex === id).length ?? 0;
  return (
    <main>
      {pick ? <Top title={"Add to " + pick.name} onBack={() => go("routine/" + pick.id)} /> : <header className="head"><h1>Exercises</h1></header>}
      <div className="filter">
        <label className="search">
          <Icon n="search" />
          <span className="sr">Search exercises</span>
          <input id="q" type="search" value={q} placeholder="Search, for example squat or cable" onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="chips">
          {(["", ...MUSCLES] as const).map((k) => (
            <button key={k} type="button" aria-pressed={m === k} className={k ? "m-" + k : ""} onClick={() => setM(k)}>
              {k || "All"}
            </button>
          ))}
        </div>
      </div>
      <section className="pad">
        <ul className="lib">
          {list.map((x) => (
            <li key={x.id}>
              <a href={"#exercise/" + x.id}>
                <Thumb x={x} />
                <strong>{x.name}</strong>
                <span className={"tag m-" + x.muscle}>
                  {x.muscle}, {x.gear.toLowerCase()}
                </span>
              </a>
              {pick && (
                <button
                  type="button"
                  className={count(x.id) ? "add on" : "add"}
                  aria-pressed={count(x.id) > 0}
                  aria-label={count(x.id) ? `Remove ${x.name}` : `Add ${x.name}`}
                  onClick={() =>
                    c.saveRoutine({
                      ...pick,
                      items: count(x.id) ? pick.items.filter((i) => i.ex !== x.id) : [...pick.items, newItem(x.id)],
                    })
                  }
                >
                  <Icon n={count(x.id) ? "check" : "plus"} />
                </button>
              )}
            </li>
          ))}
        </ul>
        {!list.length && <p className="empty">No exercise matches. Add your own below with a YouTube clip.</p>}
        <a className="btn line wide" href={"#new/" + (pick?.id ?? "")}>
          <Icon n="plus" /> Add my own exercise
        </a>
      </section>
      {pick && (
        <div className="dock">
          <button type="button" className="btn wide" onClick={() => go("routine/" + pick.id)}>
            Done, {plural(pick.items.length, "exercise")}
          </button>
        </div>
      )}
    </main>
  );
}

function ExercisePage({ x, c }: { x: Exercise; c: Ctx }) {
  const past = c.data.log
    .flatMap((s) => s.ex.filter((e) => e.ex === x.id).map((e) => ({ s, sets: e.sets.filter((k) => k.done) })))
    .filter((p) => p.sets.length)
    .slice(0, 5);
  return (
    <main>
      <Top title={x.name} />
      {x.clip ? <ClipPlayer clip={x.clip} title={x.name} /> : <a className="novid" href={"#video/" + x.id}>Add a YouTube video</a>}
      <section className="pad">
        <span className={"tag m-" + x.muscle}>
          {x.muscle}, {x.gear.toLowerCase()}
        </span>
        {x.cues.length > 0 && (
          <ul className="cues">
            {x.cues.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        )}
        <h2>Add to a routine</h2>
        <div className="addto">
          {c.data.routines.map((r) => {
            const has = r.items.some((i) => i.ex === x.id);
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={has}
                onClick={() =>
                  c.saveRoutine({ ...r, items: has ? r.items.filter((i) => i.ex !== x.id) : [...r.items, newItem(x.id)] })
                }
              >
                <Icon n={has ? "check" : "plus"} /> {r.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              const r: Routine = { id: uid(), name: `Day ${c.data.routines.length + 1}`, items: [newItem(x.id)], u: 0 };
              c.saveRoutine(r);
              c.say(`${r.name} created`);
            }}
          >
            <Icon n="plus" /> New routine
          </button>
        </div>
        {past.length > 0 && (
          <>
            <h2>Your last times</h2>
            <ul className="past">
              {past.map((p) => (
                <li key={p.s.id}>
                  <span>{day(p.s.at)}</span> {setText(p.sets, p.s.unit)}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="quiet">
          <a href={"#video/" + x.id}>{x.clip ? "Change video or trim the clip" : "Add a video"}</a>
          {x.custom && (
            <button type="button" onClick={() => { back(); c.drop("custom", x.id, x.name); }}>
              Delete exercise
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
const setText = (s: DoneSet[], unit: string) =>
  s.map((k) => (num(k.w) ? `${k.w} ${unit} × ${k.r || "?"}` : `${k.r || "?"}`)).join(", ");

function VideoPage({ x, c }: { x: Exercise; c: Ctx }) {
  const [url, setUrl] = useState(x.clip ? `https://youtu.be/${x.clip.yt}` : "");
  const [s, setS] = useState(x.clip ? fmt(x.clip.s) : "0:00");
  const [e, setE] = useState(x.clip ? fmt(x.clip.e) : "0:15");
  const [test, setTest] = useState(false);
  const pl = useRef<Player | null>(null);
  const got = parseYouTube(url);
  const a = toSec(s);
  const b = toSec(e);
  const err = !url.trim()
    ? ""
    : !got
      ? "That isn't a YouTube link."
      : !(b > a)
        ? "The end has to be after the start."
        : "";
  const keep = x.clip && got?.yt === x.clip.yt ? x.clip.by : undefined;
  return (
    <main>
      <Top title="Cut the video" />
      {got && <ClipPlayer key={String(test)} edit={!test} playerRef={pl} title={x.name} clip={{ yt: got.yt, s: a || 0, e: b || 0, by: keep }} />}
      <section className="pad">
        <h2>{x.name}</h2>
        <label className="field">
          YouTube link
          <input
            id="yt"
            type="url"
            inputMode="url"
            value={url}
            placeholder="https://youtu.be/..."
            onChange={(v) => {
              setUrl(v.target.value);
              setTest(false);
              const n = parseYouTube(v.target.value);
              if (n && n.yt !== got?.yt) {
                setS(fmt(n.t));
                setE(fmt(n.t + 15));
              }
            }}
          />
        </label>
        <div className="cut">
          <label className="field">
            Start
            <input id="cs" value={s} inputMode="text" onChange={(v) => setS(v.target.value)} />
            <button type="button" disabled={!got || test} onClick={() => setS(fmt(pl.current?.getCurrentTime() ?? 0))}>
              Use current time
            </button>
          </label>
          <label className="field">
            End
            <input id="ce" value={e} inputMode="text" onChange={(v) => setE(v.target.value)} />
            <button type="button" disabled={!got || test} onClick={() => setE(fmt(pl.current?.getCurrentTime() ?? 0))}>
              Use current time
            </button>
          </label>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="row">
          <button type="button" className="btn line" disabled={!got || !!err} onClick={() => setTest(!test)}>
            {test ? "Back to full video" : "Preview the cut"}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!got || !!err}
            onClick={() => {
              if (!got) return;
              c.edit((d) => ({ ...d, clips: { ...d.clips, [x.id]: { yt: got.yt, s: a, e: b, by: keep, u: Date.now() } } }));
              c.say("Clip saved");
              back();
            }}
          >
            Save clip
          </button>
        </div>
      </section>
    </main>
  );
}

function NewExercise({ c, rid }: { c: Ctx; rid: string }) {
  const [name, setName] = useState(keepQ);
  const [m, setM] = useState<Muscle>(keepM || "Chest");
  const save = () => {
    const x: Exercise = { id: "c" + uid(), name: name.trim(), muscle: m, gear: "Other", cues: [], aka: [], clip: null, custom: true, u: Date.now() };
    keepQ = "";
    c.edit((d) => ({
      ...d,
      custom: [x, ...d.custom],
      routines: d.routines.map((r) => (r.id === rid ? { ...r, u: Date.now(), items: [...r.items, newItem(x.id)] } : r)),
    }));
    location.replace("#video/" + x.id);
  };
  return (
    <main>
      <Top title="My own exercise" />
      <form className="pad" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save(); }}>
        <label className="field">
          Name
          <input id="nx" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </label>
        <fieldset>
          <legend>Muscle</legend>
          <div className="chips wrap">
            {MUSCLES.map((k) => (
              <button key={k} type="button" className={"m-" + k} aria-pressed={m === k} onClick={() => setM(k)}>
                {k}
              </button>
            ))}
          </div>
        </fieldset>
        <button className="btn wide" disabled={!name.trim()}>
          Next: add the video
        </button>
      </form>
    </main>
  );
}

/* ---------- workout ---------- */
let audio: AudioContext | null = null;
const wakeAudio = () => {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    /* no sound available */
  }
};
const beep = () => {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  for (const at of [0, 0.25]) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.15;
    o.connect(g).connect(audio.destination);
    o.start(audio.currentTime + at);
    o.stop(audio.currentTime + at + 0.15);
  }
};

function Workout({ a, c, set }: { a: Active; c: Ctx; set: (a: Active | null) => void }) {
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (rest && now >= rest.end) {
      beep();
      setRest(null);
    }
  }, [now, rest]);
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    let dead = false;
    const get = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock
        ?.request("screen")
        .then((l) => (dead ? void l.release() : (lock = l)))
        .catch(() => undefined);
    };
    get();
    document.addEventListener("visibilitychange", get);
    return () => {
      dead = true;
      document.removeEventListener("visibilitychange", get);
      void lock?.release().catch(() => undefined);
    };
  }, []);

  const i = Math.min(a.i, a.ex.length - 1);
  const cur = a.ex[i];
  const x = c.byId.get(cur.ex);
  const upd = (f: (s: DoneSet[]) => DoneSet[]) => set({ ...a, ex: a.ex.map((e, k) => (k === i ? { ...e, sets: f(e.sets) } : e)) });
  const total = a.ex.reduce((n, e) => n + e.sets.length, 0);
  const done = a.ex.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const jump = (k: number) => {
    set({ ...a, i: k });
    scrollTo(0, 0);
  };
  const prev = c.data.log.flatMap((s) => s.ex.filter((e) => e.ex === cur.ex).map((e) => ({ u: s.unit, s: e.sets.filter((k) => k.done) }))).find((p) => p.s.length);
  const finish = () => {
    const save = () => {
      const t = Date.now();
      c.edit((d) => ({
        ...d,
        log: [
          {
            id: uid(),
            rid: a.rid,
            name: a.name,
            at: a.at,
            mins: Math.max(1, Math.round((t - a.at) / 60000)),
            unit: d.unit.v,
            u: t,
            ex: a.ex.map((e) => ({ ex: e.ex, name: c.byId.get(e.ex)?.name ?? "Exercise", sets: e.sets })),
          },
          ...d.log,
        ],
      }));
      set(null);
      go("history");
      c.say("Workout saved");
    };
    if (!done) c.setAsk({ text: "No sets are ticked. Leave without saving this workout?", yes: "Leave", run: () => { set(null); go(""); } });
    else if (done < total) c.setAsk({ text: `${total - done} of ${total} sets are not ticked. Finish anyway?`, yes: "Finish", run: save });
    else save();
  };
  const left = rest ? Math.max(0, Math.ceil((rest.end - now) / 1000)) : 0;
  const mins = Math.floor((now - a.at) / 60000);
  return (
    <main className="workout">
      <Top title={a.name} onBack={() => go("")} right={<button type="button" className="fin" onClick={finish}>Finish</button>} />
      <div className="prog" role="progressbar" aria-label="Sets done" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        {a.ex.map((e, k) => (
          <button key={k} type="button" aria-label={`Go to ${c.byId.get(e.ex)?.name ?? "exercise"}`} aria-current={k === i ? "step" : undefined} className={"m-" + (c.byId.get(e.ex)?.muscle ?? "Core")} onClick={() => jump(k)}>
            <i style={{ width: `${(100 * e.sets.filter((s) => s.done).length) / (e.sets.length || 1)}%` }} />
          </button>
        ))}
      </div>
      {x?.clip ? <ClipPlayer clip={x.clip} title={x.name} /> : <a className="novid" href={"#video/" + cur.ex}>Add a YouTube video</a>}
      <section className="pad">
        <h2>{x?.name ?? "Deleted exercise"}</h2>
        <p className="meta">
          Exercise {i + 1} of {a.ex.length}, {mins} min in.
          {prev && ` Last time: ${setText(prev.s, prev.u)}.`}
        </p>
        <div className="sets">
          <div className="sh" aria-hidden="true">
            <span>Set</span>
            <span>{c.data.unit.v}</span>
            <span>{isTime(cur.reps) ? "Time" : "Reps"}</span>
            <span>Done</span>
          </div>
          {cur.sets.map((s, k) => (
            <div key={k} className={s.done ? "set done" : "set"}>
              <b>{k + 1}</b>
              <input id={`w${i}-${k}`} aria-label={`Set ${k + 1} weight`} inputMode="decimal" value={s.w} placeholder="0" maxLength={7} onChange={(e) => { const v = e.target.value.replace(/[^\d.,]/g, ""); upd((l) => l.map((q, n) => (n === k ? { ...q, w: v } : q))); }} />
              <input id={`r${i}-${k}`} aria-label={`Set ${k + 1} reps`} inputMode="numeric" value={s.r} placeholder={cur.reps} maxLength={5} onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); upd((l) => l.map((q, n) => (n === k ? { ...q, r: v } : q))); }} />
              <button
                type="button"
                aria-pressed={s.done}
                aria-label={`Set ${k + 1} done`}
                onClick={() => {
                  wakeAudio();
                  // Weights carry forward to the sets still to do.
                  upd((l) => l.map((q, n) => (n === k ? { ...q, done: !s.done } : n > k && !s.done && !q.done && s.w ? { ...q, w: s.w } : q)));
                  if (!s.done && cur.rest && done + 1 < total) setRest({ end: Date.now() + cur.rest * 1000, total: cur.rest });
                  else if (s.done) setRest(null);
                }}
              >
                <Icon n="check" />
              </button>
            </div>
          ))}
        </div>
        <div className="quiet">
          <button type="button" onClick={() => upd((l) => [...l, { ...(l[l.length - 1] ?? { w: "", r: "" }), done: false }])}>
            Add set
          </button>
          {cur.sets.length > 1 && (
            <button type="button" onClick={() => upd((l) => l.slice(0, -1))}>
              Remove last set
            </button>
          )}
        </div>
        {x && x.cues.length > 0 && (
          <ul className="cues">
            {x.cues.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        )}
      </section>
      <div className="dock">
        {rest && (
          <div className="rest" role="timer">
            <i style={{ width: `${Math.min(100, (left / rest.total) * 100)}%` }} />
            <button type="button" onClick={() => setRest({ ...rest, end: rest.end - 15000 })}>−15</button>
            <span>
              Rest <b>{fmt(left)}</b>
            </span>
            <button type="button" onClick={() => setRest({ total: rest.total + 15, end: rest.end + 15000 })}>+15</button>
            <button type="button" onClick={() => setRest(null)}>Skip</button>
          </div>
        )}
        <div className="row">
          <button type="button" className="btn line" disabled={!i} onClick={() => jump(i - 1)}>
            Previous
          </button>
          {i < a.ex.length - 1 ? (
            <button type="button" className="btn" onClick={() => jump(i + 1)}>
              Next exercise
            </button>
          ) : (
            <button type="button" className="btn" onClick={finish}>
              Finish workout
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

/* ---------- history, settings ---------- */
function History({ c }: { c: Ctx }) {
  const week = Date.now() - 7 * 864e5;
  const n = c.data.log.filter((s) => s.at > week).length;
  return (
    <main>
      <header className="head">
        <h1>History</h1>
        {c.data.log.length > 0 && <p>{plural(n, "workout")} in the last 7 days</p>}
      </header>
      <section className="pad">
        {!c.data.log.length && <p className="empty">Finished workouts land here, with every weight and rep you ticked.</p>}
        <ul className="log">
          {c.data.log.map((s) => {
            const did = s.ex.map((e) => ({ ...e, sets: e.sets.filter((k) => k.done) })).filter((e) => e.sets.length);
            const vol = did.reduce((v, e) => v + e.sets.reduce((q, k) => q + num(k.w) * num(k.r), 0), 0);
            return (
              <li key={s.id}>
                <details>
                  <summary>
                    <strong>{s.name}</strong>
                    <span>
                      {day(s.at)}, {s.mins} min, {plural(did.reduce((v, e) => v + e.sets.length, 0), "set")}
                      {vol > 0 && `, ${Math.round(vol).toLocaleString("en")} ${s.unit} lifted`}
                    </span>
                  </summary>
                  <ul className="past">
                    {did.map((e, k) => (
                      <li key={k}>
                        <span>{e.name}</span> {setText(e.sets, s.unit)}
                      </li>
                    ))}
                  </ul>
                  <div className="quiet">
                    <button type="button" onClick={() => c.drop("log", s.id, "Workout")}>
                      Delete workout
                    </button>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}

function Settings({ c }: { c: Ctx }) {
  const [link, setLink] = useState("");
  const any = c.data.routines.length + c.data.log.length + c.data.custom.length > 0;
  const copy = async () => {
    // Routines only: a long history would make the link too long to send.
    const url = location.href.split("#")[0] + "#copy-" + (await pack(writeBackup({ ...c.data, log: [] })));
    try {
      await navigator.clipboard.writeText(url);
      c.say("Link copied");
    } catch {
      setLink(url);
    }
  };
  const save = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([writeBackup(c.data)], { type: "application/json" }));
    const t = new Date();
    a.download = `gym-routine-${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  return (
    <main>
      <Top title="Settings" onBack={() => go("")} />
      <section className="pad">
        <h2>Weights in</h2>
        <div className="chips wrap">
          {(["kg", "lb"] as const).map((u) => (
            <button key={u} type="button" aria-pressed={c.data.unit.v === u} onClick={() => c.edit((d) => ({ ...d, unit: { v: u, u: Date.now() } }))}>
              {u}
            </button>
          ))}
        </div>
        <p className="meta">This changes the label only. Numbers you already typed stay as they are.</p>
        <h2>Send routines to another device</h2>
        <p>Copy this link and open it on your other phone or computer. It carries a copy of your routines as they are now, so later changes don't follow.</p>
        <button type="button" className="btn wide" disabled={!any} onClick={copy}>
          Copy routines link
        </button>
        {link && (
          <label className="field">
            Select and copy
            <input id="link" readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
        )}
        <h2>Back up everything</h2>
        <p>Your routines and history are saved only in this browser. Clearing its data deletes them, so save a backup file now and then.</p>
        <div className="row">
          <button type="button" className="btn" disabled={!any} onClick={save}>
            Save backup
          </button>
          <label className="btn line">
            Open backup
            <input
              id="restore"
              className="sr"
              type="file"
              accept="application/json,.json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                const d = f && readBackup(await f.text());
                if (d) c.bring(d);
                else if (f) c.say("That isn't a backup from this site");
              }}
            />
          </label>
        </div>
        <h2>Keep it on your phone</h2>
        <p>Use Add to Home Screen in your browser's share or menu button, then make your routines in that app. An iPhone can clear a site's data after a week without a visit, and the home screen app avoids that.</p>
        <h2>About the videos</h2>
        <p>Clips play from YouTube and belong to their channels, mainly PureGym and Renaissance Periodization. You can swap or trim any of them from the exercise's page.</p>
      </section>
    </main>
  );
}
