import { useMemo } from 'react';
import { cost, scoreOf } from '../scoring';
import type { Ctx, Evaluation, Layout } from '../types';
import { Plan } from './Plan';

export function Thumbs({ C, layouts, sel, onPick }: { C: Ctx; layouts: Layout[]; sel: number; onPick: (k: number) => void }) {
  const scores = useMemo(() => layouts.map(L => scoreOf(cost(L.P, C))), [layouts, C]);
  return (
    <div className="ths">
      {layouts.map((L, k) => (
        <button key={k} className={'th' + (k === sel ? ' on' : '')} onClick={() => onPick(k)} aria-label={`Layout ${k + 1}`}>
          <Plan C={C} P={L.P} mini />
          Layout {k + 1} <b>{scores[k]}</b>
        </button>
      ))}
    </div>
  );
}

export function ScoreCard({ E }: { E: Evaluation | null }) {
  if (!E) return <div className="res"><div className="big"><small>No layout yet</small></div></div>;
  return (
    <div className="res">
      <div>
        <div className="big">{scoreOf(E.cost)}<small> / 100</small></div>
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
      <div>
        <h2 className="top">Why this layout</h2>
        <ul className="notes">
          {E.notes.slice(0, 9).map(([g, t]) => <li key={t} className={g ? 'g' : 'b'}>{t}</li>)}
        </ul>
      </div>
    </div>
  );
}
