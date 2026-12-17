import { useState } from 'react';
import { CATALOG, KINDS, makeItem, type PresetName } from '../catalog';
import { WALL_NAMES } from '../geometry';
import { guessKind, guessName, parseDims } from '../parseDims';
import type { Kind, Opening, Project } from '../types';
import { fmt, fromUnit, toUnit } from '../units';
import { NumField } from './NumField';

type Update = (fn: (p: Project) => Project) => void;

interface Props {
  project: Project;
  update: Update;
  onPreset: (name: PresetName) => void;
  onFind: () => void;
  searching: boolean;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Openings({ kind, project, update }: { kind: 'doors' | 'windows'; project: Project; update: Update }) {
  const list = project[kind], u = project.unit;
  const set = (i: number, patch: Partial<Opening>) =>
    update(p => ({ ...p, [kind]: p[kind].map((o, j) => (j === i ? { ...o, ...patch } : o)) }));
  return (
    <>
      <div className="row hdr"><span>Wall</span><span>From corner</span><span>Width</span><span /></div>
      {list.map((o, i) => (
        <div className="row" key={i}>
          <select aria-label="Wall" value={o.wall} onChange={e => set(i, { wall: +e.target.value })}>
            {WALL_NAMES.map((n, k) => <option key={n} value={k}>{cap(n)}</option>)}
          </select>
          <NumField label="Distance from corner" cm={o.off} unit={u} onChange={v => set(i, { off: v })} />
          <NumField label="Width" cm={o.w} unit={u} min={30} onChange={v => set(i, { w: v })} />
          <button className="x" aria-label="Remove" onClick={() => update(p => ({ ...p, [kind]: p[kind].filter((_, j) => j !== i) }))}>×</button>
        </div>
      ))}
      <button className="lnk" onClick={() => update(p => ({
        ...p, [kind]: [...p[kind], kind === 'doors' ? { wall: 2, off: 30, w: 85 } : { wall: 0, off: 60, w: 120 }],
      }))}>+ Add a {kind === 'doors' ? 'door' : 'window'}</button>
    </>
  );
}

function CustomItem({ project, update }: { project: Project; update: Update }) {
  const u = project.unit;
  const [paste, setPaste] = useState('');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Kind>('other');
  const [wall, setWall] = useState(true);
  const [w, setW] = useState('');
  const [d, setD] = useState('');
  const [msg, setMsg] = useState('');

  const read = () => {
    const r = parseDims(paste);
    if (!r) { setMsg('Couldn’t find a width and depth. Try text like “Width: 140 cm, Depth: 60 cm” or “140 x 60 cm”.'); return; }
    setW(String(toUnit(r.w, u))); setD(String(toUnit(r.d, u)));
    const k = guessKind(paste);
    if (k) { setKind(k); setWall(KINDS[k].wall); }
    if (!name) setName(guessName(paste));
    setMsg(`Read ${fmt(r.w, u)} wide × ${fmt(r.d, u)} deep.`);
  };
  const add = () => {
    const wc = fromUnit(parseFloat(w), u), dc = fromUnit(parseFloat(d), u);
    if (!(wc > 0 && dc > 0)) { setMsg('Enter a width and depth first.'); return; }
    update(p => {
      const q = { ...p };
      q.items = [...p.items, makeItem(q, name.trim() || KINDS[kind].name, kind, Math.round(wc), Math.round(dc), wall)];
      return q;
    });
    setPaste(''); setName(''); setW(''); setD(''); setMsg('Added.');
  };

  return (
    <details>
      <summary>Custom or pasted item</summary>
      <div className="cg">
        <label>Paste a product page's size text
          <textarea value={paste} onChange={e => setPaste(e.target.value)} placeholder="e.g. Width: 140 cm  Length: 209 cm  Height: 100 cm" />
        </label>
        <button className="btn" onClick={read}>Read dimensions</button>
        <label>Name <input type="text" value={name} placeholder="Reading chair" onChange={e => setName(e.target.value)} /></label>
        <label>Type
          <select value={kind} onChange={e => { const k = e.target.value as Kind; setKind(k); setWall(KINDS[k].wall); }}>
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
          </select>
        </label>
        <div className="g2 two">
          <label>Width <input type="number" step="any" inputMode="decimal" value={w} onChange={e => setW(e.target.value)} /></label>
          <label>Depth <input type="number" step="any" inputMode="decimal" value={d} onChange={e => setD(e.target.value)} /></label>
        </div>
        <label className="chk"><input type="checkbox" checked={wall} onChange={e => setWall(e.target.checked)} /> Stands against a wall</label>
        <button className="btn" onClick={add}>Add to room</button>
        {msg && <p className="small" role="status">{msg}</p>}
      </div>
    </details>
  );
}

export function Sidebar({ project, update, onPreset, onFind, searching }: Props) {
  const u = project.unit;
  const [cat, setCat] = useState('0:1');
  const setItem = (i: number, patch: Partial<Project['items'][number]>) =>
    update(p => ({ ...p, items: p.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));

  return (
    <aside>
      <h2>Start from</h2>
      <div className="pre">
        <button className="btn" onClick={() => onPreset('bed')}>Bedroom + study</button>
        <button className="btn" onClick={() => onPreset('living')}>Living room</button>
        <button className="btn" onClick={() => onPreset('studio')}>Studio flat</button>
      </div>

      <h2>Room</h2>
      <div className="g2">
        <label>Width <NumField label="Room width" cm={project.room.W} unit={u} min={100} max={3000} onChange={v => update(p => ({ ...p, room: { ...p.room, W: v } }))} /></label>
        <label>Length <NumField label="Room length" cm={project.room.H} unit={u} min={100} max={3000} onChange={v => update(p => ({ ...p, room: { ...p.room, H: v } }))} /></label>
        <label>Units
          <select value={u} onChange={e => update(p => ({ ...p, unit: e.target.value as Project['unit'] }))}>
            <option value="cm">cm</option><option value="in">inches</option>
          </select>
        </label>
      </div>
      <p className="small">Width runs along the top wall of the plan.</p>

      <h2>Doors</h2>
      <Openings kind="doors" project={project} update={update} />
      <h2>Windows</h2>
      <Openings kind="windows" project={project} update={update} />
      <p className="small">Measured from the left end of the top and bottom walls, and from the top end of the side walls.</p>

      <h2>Furniture</h2>
      <div className="irow hdr"><span /><span>Name</span><span>Width</span><span>Depth</span><span title="Must stand against a wall">Wall</span><span /></div>
      {project.items.map((it, i) => (
        <div className="irow" key={it.id}>
          <span className="dot" style={{ background: KINDS[it.kind].color }} title={KINDS[it.kind].name} />
          <input type="text" aria-label="Name" value={it.name} onChange={e => setItem(i, { name: e.target.value })} />
          <NumField label="Width" cm={it.w} unit={u} min={10} onChange={v => setItem(i, { w: v })} />
          <NumField label="Depth" cm={it.d} unit={u} min={10} onChange={v => setItem(i, { d: v })} />
          <input type="checkbox" aria-label="Against a wall" checked={it.wall} onChange={e => setItem(i, { wall: e.target.checked })} />
          <button className="x" aria-label={`Remove ${it.name}`} onClick={() => update(p => ({ ...p, items: p.items.filter((_, j) => j !== i) }))}>×</button>
        </div>
      ))}
      {!project.items.length && <p className="small">No furniture yet.</p>}
      <div className="add">
        <select aria-label="Catalogue item" value={cat} onChange={e => setCat(e.target.value)}>
          {CATALOG.map(([g, list], gi) => (
            <optgroup key={g} label={g}>
              {list.map((x, j) => <option key={j} value={`${gi}:${j}`}>{x[0]} · {x[2]}×{x[3]} cm</option>)}
            </optgroup>
          ))}
        </select>
        <button className="btn" onClick={() => {
          const [g, j] = cat.split(':').map(Number), x = CATALOG[g][1][j];
          update(p => { const q = { ...p }; q.items = [...p.items, makeItem(q, x[0], x[1], x[2], x[3])]; return q; });
        }}>Add</button>
      </div>
      <p className="small">Catalogue sizes are typical for common flat-pack and high-street pieces. Check your exact product, or paste its size below.</p>
      <CustomItem project={project} update={update} />

      <h2>Priority</h2>
      <input type="range" min={0} max={100} value={project.prio} aria-label="Priority between open space and look"
        onChange={e => update(p => ({ ...p, prio: +e.target.value }))} />
      <div className="ends"><span>Most open floor</span><span>Best looking</span></div>
      <button className="btn pri" onClick={onFind} disabled={searching}>{searching ? 'Searching…' : 'Find best layouts'}</button>
    </aside>
  );
}
