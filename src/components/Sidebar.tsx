import { useState } from 'react';
import { KINDS, ROOM_SIZES, ROOM_TYPES, fitOpenings } from '../catalog';
import { WALL_NAMES } from '../geometry';
import type { Item, Kind, Opening, Project } from '../types';
import { fmt } from '../units';
import { Icon } from './Icon';
import { NumField } from './NumField';
import type { PieceStyle } from './Plan';

type Update = (fn: (p: Project) => Project) => void;

interface Props {
  project: Project;
  update: Update;
  style: PieceStyle;
  onRoomType: (id: string) => void;
  onOpenPicker: () => void;
  onFind: () => void;
  onRemove: (i: number) => void;
  onDuplicate: (i: number) => void;
  searching: boolean;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Openings({ kind, project, update }: { kind: 'doors' | 'windows'; project: Project; update: Update }) {
  const list = project[kind], u = project.unit;
  const set = (i: number, patch: Partial<Opening>) =>
    update(p => fitOpenings({ ...p, [kind]: p[kind].map((o, j) => (j === i ? { ...o, ...patch } : o)) }));
  return (
    <div className="olist">
      <div className="row hdr"><span>{kind === 'doors' ? 'Door on' : 'Window on'}</span><span>From corner</span><span>Width</span><span /></div>
      {list.map((o, i) => (
        <div className="row" key={i}>
          <select aria-label="Wall" value={o.wall} onChange={e => set(i, { wall: +e.target.value })}>
            {WALL_NAMES.map((n, k) => <option key={n} value={k}>{cap(n)} wall</option>)}
          </select>
          <NumField label="Distance from corner" cm={o.off} unit={u} onChange={v => set(i, { off: v })} />
          <NumField label="Width" cm={o.w} unit={u} min={30} onChange={v => set(i, { w: v })} />
          <button className="ibtn" aria-label={`Remove ${kind === 'doors' ? 'door' : 'window'}`} onClick={() => update(p => ({ ...p, [kind]: p[kind].filter((_, j) => j !== i) }))}><Icon name="trash" size={18} /></button>
        </div>
      ))}
      <button className="lnk" onClick={() => update(p => fitOpenings({
        ...p, [kind]: [...p[kind], kind === 'doors' ? { wall: 2, off: 30, w: 85 } : { wall: 0, off: 60, w: 120 }],
      }))}><Icon name="plus" size={16} /> Add a {kind === 'doors' ? 'door' : 'window'}</button>
    </div>
  );
}

function ItemRow({ it, i, project, update, style, onRemove, onDuplicate }: {
  it: Item; i: number; project: Project; update: Update; style: PieceStyle; onRemove: (i: number) => void; onDuplicate: (i: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const u = project.unit, k = KINDS[it.kind] ?? KINDS.other;
  const set = (patch: Partial<Item>) => update(p => ({ ...p, items: p.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  return (
    <li className={'item' + (open ? ' open' : '')}>
      <div className="ihead">
        <span className="sw" style={{ background: style.palette[k.mat], borderRadius: it.round ? '50%' : 4 }} />
        <button className="iname" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span>{it.name}</span>
          <span className="muted small">{fmt(it.w, u)} × {fmt(it.d, u)}{it.wall ? ' · on a wall' : ''}</span>
        </button>
        <button className="ibtn" onClick={() => setOpen(!open)} aria-label={`Edit ${it.name}`}><Icon name="edit" size={18} /></button>
        <button className="ibtn" onClick={() => onDuplicate(i)} aria-label={`Duplicate ${it.name}`}><Icon name="copy" size={18} /></button>
        <button className="ibtn" onClick={() => onRemove(i)} aria-label={`Remove ${it.name}`}><Icon name="trash" size={18} /></button>
      </div>
      {open && (
        <div className="iedit">
          <label>Name <input type="text" value={it.name} onChange={e => set({ name: e.target.value })} /></label>
          <div className="g2">
            <label>Width <NumField label="Width" cm={it.w} unit={u} min={10} onChange={v => set({ w: v })} /></label>
            <label>Depth <NumField label="Depth" cm={it.d} unit={u} min={5} onChange={v => set({ d: v })} /></label>
          </div>
          <label>Behaves like
            <select value={it.kind} onChange={e => {
              const nk = e.target.value as Kind, ki = KINDS[nk];
              set({ kind: nk, wall: ki.wall, tall: !!ki.tall, front: ki.front ?? 0, around: ki.around ?? 0, flat: !!ki.flat });
            }}>
              {Object.entries(KINDS).map(([kk, v]) => <option key={kk} value={kk}>{v.name}</option>)}
            </select>
          </label>
          <div className="toggles">
            <label className="chk"><input type="checkbox" checked={it.wall} onChange={e => set({ wall: e.target.checked })} /> Against a wall</label>
            <label className="chk"><input type="checkbox" checked={it.tall} onChange={e => set({ tall: e.target.checked })} /> Tall (keep off windows)</label>
            <label className="chk"><input type="checkbox" checked={!!it.round} onChange={e => set({ round: e.target.checked })} /> Round</label>
          </div>
        </div>
      )}
    </li>
  );
}

export function Sidebar({ project, update, style, onRoomType, onOpenPicker, onFind, onRemove, onDuplicate, searching }: Props) {
  const u = project.unit, { W, H } = project.room;
  const area = (W * H) / 10000;
  const setSize = (w: number, h: number) => update(p => fitOpenings({ ...p, room: { W: w, H: h } }));
  return (
    <aside>
      <section className="panel">
        <h2>Room type</h2>
        <p className="small muted">Loads a starter set of furniture. You can undo it.</p>
        <div className="chips wrap">
          {ROOM_TYPES.map(t => <button key={t.id} className="chip" onClick={() => onRoomType(t.id)}>{t.name}</button>)}
        </div>
      </section>

      <section className="panel">
        <h2>Room size</h2>
        <div className="sizes">
          {ROOM_SIZES.map(([n, w, h]) => {
            const on = Math.round(W) === w && Math.round(H) === h;
            return (
              <button key={n} className={'size' + (on ? ' on' : '')} aria-pressed={on} onClick={() => setSize(w, h)}>
                <span className="mini-room" style={{ aspectRatio: `${w} / ${h}` }} />
                <span><b>{n}</b><br /><span className="muted small">{fmt(w, u)} × {fmt(h, u)}</span></span>
              </button>
            );
          })}
        </div>
        <div className="g2 mt">
          <label>Width <NumField label="Room width" cm={W} unit={u} min={100} max={3000} onChange={v => setSize(v, H)} /></label>
          <label>Length <NumField label="Room length" cm={H} unit={u} min={100} max={3000} onChange={v => setSize(W, v)} /></label>
        </div>
        <p className="small muted">{u === 'in' ? `${Math.round(area * 10.764)} sq ft` : `${area.toFixed(1)} m²`} · width runs along the top wall of the plan.</p>
      </section>

      <section className="panel">
        <h2>Doors & windows</h2>
        <Openings kind="doors" project={project} update={update} />
        <Openings kind="windows" project={project} update={update} />
        <p className="small muted">Measured from the left end of the top and bottom walls, and from the top end of the side walls.</p>
      </section>

      <section className="panel">
        <div className="phead">
          <h2>Furniture <span className="muted">{project.items.length}</span></h2>
          {project.items.length > 0 && <button className="lnk" onClick={() => update(p => ({ ...p, items: [] }))}>Clear all</button>}
        </div>
        <button className="btn pri" onClick={onOpenPicker}><Icon name="plus" /> Add furniture</button>
        {project.items.length ? (
          <ul className="items">
            {project.items.map((it, i) => (
              <ItemRow key={it.id} it={it} i={i} project={project} update={update} style={style} onRemove={onRemove} onDuplicate={onDuplicate} />
            ))}
          </ul>
        ) : <p className="empty small">Your room is empty. Add furniture from the catalogue, or pick a room type above.</p>}
      </section>

      <section className="panel">
        <h2>What matters most?</h2>
        <input type="range" min={0} max={100} value={project.prio} aria-label="Priority between open space and look"
          onChange={e => update(p => ({ ...p, prio: +e.target.value }))} />
        <div className="ends"><span>Open floor</span><span>Balanced</span><span>Good looks</span></div>
        <button className="btn acc" onClick={onFind} disabled={searching}><Icon name="sparkle" /> {searching ? 'Searching…' : 'Find new layouts'}</button>
      </section>
    </aside>
  );
}
