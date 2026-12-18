import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ROOM_TYPES, preset } from './catalog';
import { Icon } from './components/Icon';
import { Picker } from './components/Picker';
import { Plan, type PieceStyle } from './components/Plan';
import { ScoreCard, Thumbs } from './components/Results';
import { SettingsPanel } from './components/SettingsPanel';
import { Sidebar } from './components/Sidebar';
import { freePlace, makeCtx, snap } from './geometry';
import { layoutDistance } from './optimizer';
import { explain } from './scoring';
import { search } from './search';
import { applySettings, floorOf, loadSettings, paletteOf, saveSettings, schemeOf, type Settings } from './settings';
import type { Item, Layout, Placement, Project } from './types';
import { fmt } from './units';

const STORE = 'room-planner-app-v1';
const VIEW_KEY = 'room-planner-view';

// three.js is large, so the 3D view loads only when it is first opened.
const View3D = lazy(() => import('./components/View3D'));

interface Saved { project: Project; sig: string; layouts: Layout[]; sel: number }
interface Toast { id: number; msg: string; undo?: () => void }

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
  const [view, setView] = useState<'2d' | '3d'>(() => { try { return localStorage.getItem(VIEW_KEY) === '3d' ? '3d' : '2d'; } catch { return '2d'; } });
  const chooseView = (v: '2d' | '3d') => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* storage blocked */ } };
  const [progress, setProgress] = useState(0);
  const [searching, setSearching] = useState(false);
  const [status, setStatus] = useState('');
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [dialog, setDialog] = useState<'none' | 'picker' | 'settings'>('none');
  const [toast, setToast] = useState<Toast | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const latest = useRef(project);
  latest.current = project;

  useEffect(() => { applySettings(settings); saveSettings(settings); }, [settings]);
  const setS = useCallback((patch: Partial<Settings>) => setSettings(s => ({ ...s, ...patch })), []);
  const style: PieceStyle = useMemo(() => ({ palette: paletteOf(settings).mat, labels: settings.labels, sizes: settings.sizes }), [settings]);
  const floor = floorOf(settings).pattern;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 6000 : 2800);
    return () => clearTimeout(t);
  }, [toast]);
  const say = (msg: string, undo?: () => void) => setToast({ id: Date.now(), msg, undo });
  // A manual popover sits in the top layer, so toasts show above open dialogs too.
  const toastRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = toastRef.current;
    if (!el?.showPopover) return;
    try { if (toast) { el.hidePopover(); el.showPopover(); } else el.hidePopover(); } catch { /* already in that state */ }
  }, [toast]);

  const C = useMemo(() => makeCtx(project), [project]);
  const layouts = res.sig === sigOf(project) ? res.layouts : [];
  const L: Layout | undefined = layouts[sel];
  const E = useMemo(() => (L ? explain(L.P, C) : null), [L, C]);

  const run = useCallback((p: Project) => {
    cancel.current?.();
    const sig = sigOf(p);
    if (!p.items.length) { setRes({ sig, layouts: [] }); setSearching(false); setStatus(''); return; }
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

  // Project changes that can be undone from the toast.
  const change = (next: Project, msg: string) => {
    const before = project;
    setPick(-1);
    setProject(next);
    say(msg, () => setProject(before));
  };
  const onRoomType = (id: string) => {
    const t = ROOM_TYPES.find(r => r.id === id)!;
    change(preset(id, project.unit), `Loaded ${t.name.toLowerCase()} · ${t.items.length} pieces`);
  };
  const onRemove = (i: number) => change({ ...project, items: project.items.filter((_, j) => j !== i) }, `Removed ${project.items[i].name}`);
  const onDuplicate = (i: number) => {
    const q = { ...project }, copy = { ...project.items[i], id: q.nid++ };
    q.items = [...project.items.slice(0, i + 1), copy, ...project.items.slice(i + 1)];
    change(q, `Added another ${copy.name}`);
  };
  const onAdd = (make: (p: Pick<Project, 'nid'>) => Item) => {
    const q = { ...project }, it = make(q);
    q.items = [...project.items, it];
    setProject(q);
    say(`Added ${it.name}`);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialog !== 'none' || /INPUT|TEXTAREA|SELECT/.test((e.target as Element).tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); undo(); return; }
      if (pick < 0) return;
      const mv = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] } as Record<string, number[]>)[e.key];
      if (mv) {
        e.preventDefault();
        edit((it, p) => p.s >= 0 && p.t !== undefined ? snap(it, p.s, p.t + (p.s % 2 ? mv[1] : mv[0]), C) : freePlace(it, p.x + mv[0], p.y + mv[1], p.r, C));
      } else if (e.key === 'r' || e.key === 'R') rotate();
      else if (e.key === 'Escape') setPick(-1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const update = useCallback((fn: (p: Project) => Project) => setProject(fn), []);
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const selItem = L && pick >= 0 ? project.items[pick] : null;

  // Warn when the furniture can't reasonably fit, so a low score makes sense.
  const fit = useMemo(() => {
    const { W, H } = project.room, solid = project.items.filter(i => !i.flat);
    const used = solid.reduce((a, i) => a + i.w * i.d, 0) / (W * H);
    const tooBig = project.items.filter(i => Math.min(i.w, i.d) > Math.min(W, H) || Math.max(i.w, i.d) > Math.max(W, H)).map(i => i.name);
    return { used, tooBig };
  }, [project.items, project.room]);

  return (
    <>
      <header>
        <div className="hd">
          <div>
            <h1>Room layout planner</h1>
            <p>Give it your room and furniture. It tries thousands of arrangements and ranks the best for open space, walkways and looks.</p>
          </div>
          <div className="hbtns">
            <button className="hbtn" onClick={() => setS({ theme: dark ? 'light' : 'dark' })} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
              <Icon name={dark ? 'sun' : 'moon'} />
            </button>
            <button className="hbtn wide" onClick={() => setDialog('settings')}><Icon name="gear" /> Settings</button>
          </div>
        </div>
      </header>
      <main>
        <Sidebar project={project} update={update} style={style} onRoomType={onRoomType} onOpenPicker={() => setDialog('picker')}
          onFind={() => run(project)} searching={searching} onRemove={onRemove} onDuplicate={onDuplicate} />
        <section id="stage">
          <Thumbs C={C} layouts={layouts} sel={sel} onPick={k => { setSel(k); setPick(-1); }} style={style} floor={floor} />
          <div className="bar0" aria-hidden="true"><div className="prog" style={{ width: `${(searching ? progress : layouts.length ? 1 : 0) * 100}%` }} /></div>
          <div className="tools">
            <span className="status" role="status">{status}</span>
            <span className="sp" />
            <button className="btn sm" onClick={undo} disabled={!L?.hist.length} title="Undo (Ctrl+Z)"><Icon name="undo" size={18} /> Undo</button>
            <button className="btn sm" onClick={reset} disabled={!L || layoutDistance(L.P, L.orig) === 0}><Icon name="reset" size={18} /> Reset</button>
            {view === '2d' && <label className="chk pill"><input type="checkbox" checked={showZ} onChange={e => setShowZ(e.target.checked)} /> Clearances</label>}
            <div className="seg" role="group" aria-label="View">
              <button className={view === '2d' ? 'on' : ''} aria-pressed={view === '2d'} onClick={() => chooseView('2d')}>2D plan</button>
              <button className={view === '3d' ? 'on' : ''} aria-pressed={view === '3d'} onClick={() => chooseView('3d')}>3D view</button>
            </div>
          </div>
          {(fit.tooBig.length > 0 || fit.used > 0.5) && (
            <div className="warn" role="alert">
              <b>{fit.tooBig.length ? `${fit.tooBig.slice(0, 3).join(', ')} ${fit.tooBig.length > 1 ? 'are' : 'is'} bigger than the room.` : 'This room is very full.'}</b>{' '}
              Furniture covers {Math.round(fit.used * 100)}% of the floor; around 40% or less leaves comfortable walkways.
              Try a bigger room size or remove a few pieces.
            </div>
          )}
          <div className="planwrap">
            {view === '2d'
              ? <Plan C={C} P={L?.P ?? null} showZones={showZ} selected={pick} bad={E?.bad} style={style} floor={floor} grid={settings.grid}
                onSelect={setPick} onPreview={preview} onCommit={commit} />
              : <Suspense fallback={<div className="view3d-fail">Loading the 3D view…</div>}>
                <View3D C={C} P={L?.P ?? null} palette={style.palette} floor={floorOf(settings)} accent={schemeOf(settings).acc}
                  selected={pick} bad={E?.bad} onSelect={setPick} />
              </Suspense>}
            {!project.items.length && (
              <div className="overlay">
                <p>Your room is empty.</p>
                <button className="btn pri" onClick={() => setDialog('picker')}><Icon name="plus" /> Add furniture</button>
              </div>
            )}
          </div>
          <div className={'selbar' + (selItem ? ' on' : '')}>
            {selItem ? <>
              <span><b>{selItem.name}</b> <span className="muted">{fmt(selItem.w, project.unit)} × {fmt(selItem.d, project.unit)}</span></span>
              <span className="sp" />
              <button className="btn sm" onClick={rotate}><Icon name="rotate" size={18} /> Rotate</button>
              <button className="btn sm" onClick={() => onRemove(pick)}><Icon name="trash" size={18} /> Remove</button>
              <button className="ibtn" onClick={() => setPick(-1)} aria-label="Deselect"><Icon name="close" size={18} /></button>
            </> : <span className="muted small">{view === '3d'
              ? 'Drag to look around, scroll or pinch to zoom, right-drag to pan. Click a piece to rotate or remove it; move pieces in the 2D plan.'
              : 'Drag pieces to try them elsewhere; wall pieces snap to the nearest wall. Click one to rotate it, or use R and the arrow keys.'}</span>}
          </div>
          <ScoreCard E={E} />
        </section>
      </main>

      <Picker open={dialog === 'picker'} onClose={() => setDialog('none')} project={project} style={style} onAdd={onAdd} />
      <SettingsPanel open={dialog === 'settings'} onClose={() => setDialog('none')} s={settings} set={setS}
        unit={project.unit} setUnit={u => setProject(p => ({ ...p, unit: u }))} />

      <div className="toasts" aria-live="polite" ref={toastRef} popover="manual">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.msg}</span>
            {toast.undo && <button className="lnk inv" onClick={() => { toast.undo!(); setToast(null); }}>Undo</button>}
          </div>
        )}
      </div>
    </>
  );
}
