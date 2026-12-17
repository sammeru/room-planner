import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { preset, type PresetName } from './catalog';
import { Plan } from './components/Plan';
import { ScoreCard, Thumbs } from './components/Results';
import { Sidebar } from './components/Sidebar';
import { freePlace, makeCtx, snap } from './geometry';
import { layoutDistance } from './optimizer';
import { explain } from './scoring';
import { search } from './search';
import type { Item, Layout, Placement, Project } from './types';

const STORE = 'room-planner-app-v1';

interface Saved { project: Project; sig: string; layouts: Layout[]; sel: number }

/** Identifies the furniture list a set of layouts was made for. */
const sigOf = (p: Project) => p.items.map(i => `${i.id}:${i.kind}`).join(',');

/** Everything that changes which layouts are best (not names or units). */
const searchKey = (p: Project) =>
  JSON.stringify([p.room, p.doors, p.windows, p.items.map(({ name: _n, ...rest }) => rest), p.prio]);

function load(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Saved | null;
    return v?.project?.items && v.project.room ? v : null;
  } catch { return null; }
}

export default function App() {
  const [init] = useState(load);
  const [project, setProject] = useState<Project>(() => init?.project ?? preset('bed'));
  const [res, setRes] = useState<{ sig: string; layouts: Layout[] }>(() => init ? { sig: init.sig, layouts: init.layouts } : { sig: '', layouts: [] });
  const [sel, setSel] = useState(init?.sel ?? 0);
  const [pick, setPick] = useState(-1);
  const [showZ, setShowZ] = useState(false);
  const [progress, setProgress] = useState(0);
  const [searching, setSearching] = useState(false);
  const [status, setStatus] = useState('');
  const cancel = useRef<(() => void) | null>(null);
  const latest = useRef(project);
  latest.current = project;

  const C = useMemo(() => makeCtx(project), [project]);
  const layouts = res.sig === sigOf(project) ? res.layouts : [];
  const L: Layout | undefined = layouts[sel];
  const E = useMemo(() => (L ? explain(L.P, C) : null), [L, C]);

  const run = useCallback((p: Project) => {
    cancel.current?.();
    const sig = sigOf(p);
    if (!p.items.length) { setRes({ sig, layouts: [] }); setSearching(false); setStatus('Add some furniture to begin'); return; }
    setSearching(true); setProgress(0); setStatus('Searching layouts…');
    cancel.current = search(p, setProgress, r => {
      setSearching(false);
      setRes({ sig, layouts: r.layouts.map(c => ({ P: c.P, orig: c.P, hist: [] })) });
      setSel(0); setPick(-1);
      setStatus(`Compared ${r.tried.toLocaleString()} arrangements`);
    });
  }, []);

  // Re-search shortly after anything that affects the result changes.
  const key = searchKey(project);
  const first = useRef(true);
  useEffect(() => {
    const isFirst = first.current;
    first.current = false;
    if (isFirst && init && init.layouts.length && init.sig === sigOf(init.project)) { setStatus('Your last layouts'); return; }
    if (!isFirst) setStatus('Updating…');
    const t = setTimeout(() => run(latest.current), isFirst ? 0 : 600);
    return () => clearTimeout(t);
  }, [key, run, init]);
  useEffect(() => () => cancel.current?.(), []);

  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify({ project, sig: res.sig, layouts: res.layouts, sel } satisfies Saved)); } catch { /* storage full or blocked */ }
  }, [project, res, sel]);

  // Editing the selected layout.
  const setLayout = useCallback((fn: (l: Layout) => Layout) =>
    setRes(r => ({ ...r, layouts: r.layouts.map((x, k) => (k === sel ? fn(x) : x)) })), [sel]);
  const preview = useCallback((P: Placement[]) => setLayout(l => ({ ...l, P })), [setLayout]);
  const commit = useCallback((P: Placement[], before: Placement[]) =>
    setLayout(l => ({ ...l, P, hist: [...l.hist, before].slice(-50) })), [setLayout]);
  const edit = useCallback((fn: (it: Item, p: Placement) => Placement) => {
    if (!L || pick < 0) return;
    const P = L.P.slice();
    P[pick] = fn(project.items[pick], P[pick]);
    commit(P, L.P);
  }, [L, pick, project.items, commit]);
  const rotate = useCallback(() => edit((it, p) =>
    it.wall && p.s >= 0 && p.t !== undefined ? snap(it, (p.s + 1) % 4, p.t, C) : freePlace(it, p.x, p.y, (p.r + 1) % 4, C)), [edit, C]);
  const undo = () => setLayout(l => (l.hist.length ? { ...l, P: l.hist[l.hist.length - 1], hist: l.hist.slice(0, -1) } : l));
  const reset = () => setLayout(l => ({ ...l, P: l.orig, hist: [...l.hist, l.P].slice(-50) }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as Element).tagName) || pick < 0) return;
      const mv = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] } as Record<string, number[]>)[e.key];
      if (mv) {
        e.preventDefault();
        edit((it, p) => p.s >= 0 && p.t !== undefined ? snap(it, p.s, p.t + (p.s % 2 ? mv[1] : mv[0]), C) : freePlace(it, p.x + mv[0], p.y + mv[1], p.r, C));
      } else if (e.key === 'r' || e.key === 'R') rotate();
      else if (e.key === 'Escape') setPick(-1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [pick, edit, rotate, C]);

  const update = useCallback((fn: (p: Project) => Project) => setProject(fn), []);
  const onPreset = (name: PresetName) => { setPick(-1); setProject(p => preset(name, p.unit)); };

  return (
    <>
      <header>
        <div className="hd">
          <h1>Room layout planner</h1>
          <p>Give it your room, doors, windows and furniture. It tries thousands of arrangements and ranks the best ones for open space, walkways and a balanced look.</p>
        </div>
      </header>
      <main>
        <Sidebar project={project} update={update} onPreset={onPreset} onFind={() => run(project)} searching={searching} />
        <section id="stage">
          <Thumbs C={C} layouts={layouts} sel={sel} onPick={k => { setSel(k); setPick(-1); }} />
          <div className="bar0"><div className="prog" style={{ width: `${(searching ? progress : layouts.length ? 1 : 0) * 100}%` }} /></div>
          <div className="tools">
            <span className="status" role="status">{status}</span>
            <span className="sp" />
            <button className="btn" onClick={rotate} disabled={!L || pick < 0}>Rotate</button>
            <button className="btn" onClick={undo} disabled={!L?.hist.length}>Undo</button>
            <button className="btn" onClick={reset} disabled={!L || layoutDistance(L.P, L.orig) === 0}>Reset</button>
            <label className="chk"><input type="checkbox" checked={showZ} onChange={e => setShowZ(e.target.checked)} /> Clearances</label>
          </div>
          <Plan C={C} P={L?.P ?? null} showZones={showZ} selected={pick} bad={E?.bad}
            onSelect={setPick} onPreview={preview} onCommit={commit} />
          <p className="small">Drag a piece to try it elsewhere; wall pieces snap to the nearest wall. Select one and press R to rotate or the arrow keys to nudge.</p>
          <ScoreCard E={E} />
        </section>
      </main>
    </>
  );
}
