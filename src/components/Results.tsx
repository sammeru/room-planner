import { useMemo } from 'react';
import { cost, scoreOf } from '../scoring';
import type { FloorPattern } from '../settings';
import type { Ctx, Evaluation, Layout } from '../types';
import { Plan, type PieceStyle } from './Plan';

interface ThumbProps { C: Ctx; layouts: Layout[]; sel: number; onPick: (k: number) => void; style: PieceStyle; floor: FloorPattern }

export function Thumbs({ C, layouts, sel, onPick, style, floor }: ThumbProps) {
  const scores = useMemo(() => layouts.map(L => scoreOf(cost(L.P, C))), [layouts, C]);
  if (!layouts.length) return null;
  return (
    <div className="ths" role="tablist" aria-label="Layouts">
      {layouts.map((L, k) => (
        <button key={k} role="tab" aria-selected={k === sel} className={'th' + (k === sel ? ' on' : '')} onClick={() => onPick(k)}>
          <Plan C={C} P={L.P} mini style={{ ...style, labels: false }} floor={floor} />
          <span>Layout {k + 1}</span> <b>{scores[k]}</b>
        </button>
      ))}
    </div>
  );
}

const verdict = (s: number) => (s >= 85 ? 'Excellent' : s >= 70 ? 'Good' : s >= 50 ? 'Workable' : 'Tight fit');

export function ScoreCard({ E }: { E: Evaluation | null }) {
  if (!E) return null;
  const s = scoreOf(E.cost);
  return (
    <div className="res">
      <div className="panel score">
        <div className="big">{s}<small> / 100</small></div>
        <p className="verdict">{verdict(s)}{E.hard > 0 ? ' · has clashes' : ''}</p>
        <div className="bars">
          {E.sub.map(([n, v]) => (
            <div className="bar" key={n}>
              <span>{n}</span>
              <span className="tr"><i style={{ width: `${Math.max(2, v).toFixed(0)}%` }} /></span>
              <span>{Math.round(v)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="panel">
        <h2>Why this layout</h2>
        <ul className="notes">
          {E.notes.slice(0, 10).map(([g, t]) => <li key={t} className={g ? 'g' : 'b'}>{t}</li>)}
        </ul>
      </div>
    </div>
  );
}
