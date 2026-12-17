import { useEffect } from 'react';
import type { Material } from '../catalog';
import { DEFAULT_SETTINGS, FLOORS, FONTS, PALETTES, SCHEMES, loadAllFonts, type Settings, type ThemeMode } from '../settings';
import type { Unit } from '../types';
import { Icon } from './Icon';
import { Modal } from './Modal';

interface Props {
  open: boolean;
  onClose: () => void;
  s: Settings;
  set: (patch: Partial<Settings>) => void;
  unit: Unit;
  setUnit: (u: Unit) => void;
}

const SWATCH_MATS: Material[] = ['fabric', 'wood', 'metal', 'green', 'soft'];

export function SettingsPanel({ open, onClose, s, set, unit, setUnit }: Props) {
  useEffect(() => { if (open) loadAllFonts(); }, [open]);
  const themes: [ThemeMode, string, string][] = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'monitor']];
  return (
    <Modal open={open} onClose={onClose} title="Settings" wide>
      <section className="set">
        <h3>Mode</h3>
        <div className="seg" role="radiogroup" aria-label="Light or dark mode">
          {themes.map(([v, label, icon]) => (
            <button key={v} role="radio" aria-checked={s.theme === v} onClick={() => set({ theme: v })}><Icon name={icon} /> {label}</button>
          ))}
        </div>
      </section>

      <section className="set">
        <h3>Colour scheme</h3>
        <div className="opts">
          {SCHEMES.map(c => (
            <button key={c.id} className={'opt' + (s.scheme === c.id ? ' on' : '')} aria-pressed={s.scheme === c.id} onClick={() => set({ scheme: c.id })}>
              <span className="duo"><i style={{ background: c.band }} /><i style={{ background: c.acc }} /></span>{c.name}
            </button>
          ))}
        </div>
      </section>

      <section className="set">
        <h3>Fonts</h3>
        <div className="opts fonts">
          {FONTS.map(f => (
            <button key={f.id} className={'opt' + (s.font === f.id ? ' on' : '')} aria-pressed={s.font === f.id} onClick={() => set({ font: f.id })}>
              <span className="aa" style={{ fontFamily: `'${f.head}', serif` }}>Aa</span>
              <span><b style={{ fontFamily: `'${f.head}'` }}>{f.name}</b><br /><span className="muted small" style={{ fontFamily: `'${f.body}'` }}>{f.head === f.body ? f.head : `${f.head} + ${f.body}`}</span></span>
            </button>
          ))}
        </div>
      </section>

      <section className="set">
        <h3>Floor</h3>
        <div className="opts">
          {FLOORS.map(f => (
            <button key={f.id} className={'opt' + (s.floor === f.id ? ' on' : '')} aria-pressed={s.floor === f.id} onClick={() => set({ floor: f.id })}>
              <span className={'fsw ' + f.pattern} style={{ background: `light-dark(${f.light[0]}, ${f.dark[0]})`, color: `light-dark(${f.light[1]}, ${f.dark[1]})` }} />{f.name}
            </button>
          ))}
        </div>
      </section>

      <section className="set">
        <h3>Furniture colours</h3>
        <div className="opts">
          {PALETTES.map(p => (
            <button key={p.id} className={'opt' + (s.palette === p.id ? ' on' : '')} aria-pressed={s.palette === p.id} onClick={() => set({ palette: p.id })}>
              <span className="dots">{SWATCH_MATS.map(m => <i key={m} style={{ background: p.mat[m] }} />)}</span>{p.name}
            </button>
          ))}
        </div>
      </section>

      <section className="set">
        <h3>Plan</h3>
        <div className="toggles">
          <label className="chk"><input type="checkbox" checked={s.labels} onChange={e => set({ labels: e.target.checked })} /> Show names on furniture</label>
          <label className="chk"><input type="checkbox" checked={s.sizes} onChange={e => set({ sizes: e.target.checked })} /> Show sizes on furniture</label>
          <label className="chk"><input type="checkbox" checked={s.grid} onChange={e => set({ grid: e.target.checked })} /> Show a measuring grid ({unit === 'in' ? '1 ft' : '50 cm'})</label>
          <label className="row2">Units
            <select value={unit} onChange={e => setUnit(e.target.value as Unit)}>
              <option value="cm">Centimetres</option><option value="in">Feet and inches</option>
            </select>
          </label>
        </div>
      </section>
      <button className="lnk" onClick={() => set(DEFAULT_SETTINGS)}>Reset to defaults</button>
    </Modal>
  );
}
