import { useMemo, useState } from 'react';
import { CATALOG, KINDS, catalogCount, fromEntry, makeItem, type CatalogEntry } from '../catalog';
import { guessKind, guessName, parseDims } from '../parseDims';
import type { Item, Kind, Project } from '../types';
import { fmt, fromUnit, toUnit } from '../units';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { PieceThumb, type PieceStyle } from './Plan';

interface Props {
  open: boolean;
  onClose: () => void;
  project: Project;
  style: PieceStyle;
  onAdd: (make: (p: Pick<Project, 'nid'>) => Item) => void;
}

const preview = (e: CatalogEntry) => fromEntry({ nid: 0 }, e);

export function Picker({ open, onClose, project, style, onAdd }: Props) {
  const [tab, setTab] = useState<'catalogue' | 'custom'>('catalogue');
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('All');
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of project.items) m.set(it.name, (m.get(it.name) ?? 0) + 1);
    return m;
  }, [project.items]);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const out: [string, CatalogEntry][] = [];
    for (const [g, entries] of CATALOG) {
      if (group !== 'All' && g !== group) continue;
      for (const e of entries) {
        const hay = `${e[0]} ${g} ${KINDS[e[1]].name}`.toLowerCase();
        if (words.every(w => hay.includes(w))) out.push([g, e]);
      }
    }
    return out;
  }, [q, group]);

  const u = project.unit;
  return (
    <Modal open={open} onClose={onClose} title="Add furniture" wide>
      <div className="seg" role="tablist">
        <button role="tab" aria-selected={tab === 'catalogue'} onClick={() => setTab('catalogue')}>Catalogue <span className="muted">{catalogCount}</span></button>
        <button role="tab" aria-selected={tab === 'custom'} onClick={() => setTab('custom')}>Custom size or paste</button>
      </div>
      {tab === 'catalogue' ? <>
        <label className="search">
          <Icon name="search" />
          <input type="search" placeholder="Search: sofa, piano, cat tree, rug…" value={q} onChange={e => setQ(e.target.value)} autoFocus aria-label="Search furniture" />
        </label>
        <div className="chips scroll">
          {['All', ...CATALOG.map(([g]) => g)].map(g => (
            <button key={g} className={'chip' + (g === group ? ' on' : '')} onClick={() => setGroup(g)}>{g}</button>
          ))}
        </div>
        <div className="cards">
          {list.map(([g, e]) => {
            const n = counts.get(e[0]) ?? 0;
            return (
              <button key={g + e[0]} className="card" onClick={() => onAdd(p => fromEntry(p, e))} title={`Add ${e[0]}`}>
                <PieceThumb it={preview(e)} style={style} />
                <span className="cname">{e[0]}</span>
                <span className="muted small">{fmt(e[2], u)} × {fmt(e[3], u)}</span>
                {n > 0 && <span className="badge" aria-label={`${n} in room`}>{n}</span>}
              </button>
            );
          })}
          {!list.length && <p className="muted">Nothing matches “{q}”. Try another word, or add it with a custom size.</p>}
        </div>
        <p className="small muted">Sizes are typical for common store pieces. Check your exact product, or paste its size on the Custom tab.</p>
      </> : <CustomForm unit={u} onAdd={onAdd} />}
    </Modal>
  );
}

function CustomForm({ unit: u, onAdd }: { unit: Project['unit']; onAdd: Props['onAdd'] }) {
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
    const nm = name.trim() || KINDS[kind].name;
    onAdd(p => makeItem(p, nm, kind, Math.round(wc), Math.round(dc), wall));
    setPaste(''); setName(''); setW(''); setD(''); setMsg(`Added ${nm}.`);
  };

  return (
    <div className="custom">
      <label>Paste the size text from a product page
        <textarea value={paste} onChange={e => setPaste(e.target.value)} placeholder={'e.g. MALM Bed frame\nWidth: 160 cm  Length: 209 cm  Height: 100 cm'} />
      </label>
      <button className="btn" onClick={read} disabled={!paste.trim()}>Read the size</button>
      <div className="g3">
        <label>Name <input type="text" value={name} placeholder="Reading chair" onChange={e => setName(e.target.value)} /></label>
        <label>Width ({u}) <input type="number" step="any" inputMode="decimal" value={w} onChange={e => setW(e.target.value)} /></label>
        <label>Depth ({u}) <input type="number" step="any" inputMode="decimal" value={d} onChange={e => setD(e.target.value)} /></label>
      </div>
      <label>It behaves like
        <select value={kind} onChange={e => { const k = e.target.value as Kind; setKind(k); setWall(KINDS[k].wall); }}>
          {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
        </select>
      </label>
      <label className="chk"><input type="checkbox" checked={wall} onChange={e => setWall(e.target.checked)} /> Stands against a wall</label>
      <button className="btn pri" onClick={add}><Icon name="plus" /> Add to room</button>
      {msg && <p className="small" role="status">{msg}</p>}
    </div>
  );
}
