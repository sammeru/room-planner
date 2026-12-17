import { FRONT, freePlace, randomPlace, rnd, snap, wallLength, xf } from './geometry';
import { roleOf, type Role } from './catalog';
import { byRole, cost, rugAnchor } from './scoring';
import type { Ctx, Item, Placement } from './types';

export interface Candidate { P: Placement[]; c: number }

/** A placement that tends to suit this kind of piece, or null to fall back to a random move. */
function target(it: Item, i: number, Q: Placement[], C: Ctx): Placement | null {
  const its = C.its;
  const find = (role: Role) => {
    const a: number[] = [];
    its.forEach((t, j) => { if (roleOf(t) === role && j !== i) a.push(j); });
    return a.length ? a[rnd(a.length)] : -1;
  };
  const side = () => (Math.random() < 0.5 ? -1 : 1);
  switch (roleOf(it)) {
    case 'nightstand': {
      const b = find('bed');
      if (b < 0 || Q[b].s < 0 || Q[b].t === undefined) return null;
      return snap(it, Q[b].s, Q[b].t! + side() * (its[b].w / 2 + it.w / 2 + 3), C);
    }
    case 'footbench': {
      const b = find('bed');
      if (b < 0) return null;
      const pt = xf(Q[b], 0, its[b].d / 2 + it.d / 2 + 5);
      return freePlace(it, pt[0], pt[1], Q[b].r, C);
    }
    case 'coffee': {
      const s = find('sofa');
      if (s < 0) return null;
      const q = Q[s], pt = xf(q, 0, its[s].d / 2 + 40 + it.d / 2);
      return freePlace(it, pt[0], pt[1], q.r, C);
    }
    case 'tv': {
      const s = find('sofa');
      if (s < 0 || Q[s].s < 0 || Q[s].t === undefined) return null;
      return snap(it, (Q[s].s + 2) % 4, Q[s].t!, C);
    }
    case 'seat': {
      let t = find('coffee');
      if (t < 0) t = find('sofa');
      if (t < 0) return null;
      const T = its[t], q = Q[t];
      const pt = xf(q, side() * (T.w / 2 + 55 + it.d / 2), roleOf(T) === 'sofa' ? T.d / 2 + 60 : 0);
      const vx = q.x - pt[0], vy = q.y - pt[1];
      let r = 0, bd = -1e9;
      for (let k = 0; k < 4; k++) { const d = FRONT[k][0] * vx + FRONT[k][1] * vy; if (d > bd) { bd = d; r = k; } }
      return freePlace(it, pt[0], pt[1], r, C);
    }
    case 'beside': {
      let s = find('sofa');
      if (s < 0 || Math.random() < 0.4) s = find('seat');
      if (s < 0) s = find('bed');
      if (s < 0) return null;
      const S = its[s], pt = xf(Q[s], side() * (S.w / 2 + it.w / 2 + 5), roleOf(S) === 'bed' ? -S.d / 2 + it.d / 2 : 0);
      return freePlace(it, pt[0], pt[1], Q[s].r, C);
    }
    case 'rug': {
      const a = rugAnchor(Q, C, byRole(C));
      return freePlace(it, a.x, a.y, a.r, C);
    }
    case 'desk': {
      if (!C.wins.length) return null;
      const w = C.wins[rnd(C.wins.length)];
      return snap(it, w.wall, w.off + w.w / 2, C);
    }
    case 'bed': case 'sofa': {
      const s = rnd(4);
      return snap(it, s, wallLength(s, C.W, C.H) / 2, C);
    }
    case 'corner':
      return freePlace(it, Math.random() < 0.5 ? 0 : C.W, Math.random() < 0.5 ? 0 : C.H, rnd(4), C);
  }
  return null;
}

/** Change one or two placements in Q. f runs from 1 (hot, big moves) to 0 (cold, small moves). */
function mutate(Q: Placement[], C: Ctx, f: number) {
  const its = C.its, n = its.length, i = rnd(n), it = its[i], p = Q[i], m = Math.random();
  const step = 8 + 110 * f;
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * step;

  if (m < 0.1 && n > 1) { // swap two pieces of the same sort
    const j = rnd(n);
    if (j !== i && its[j].wall === it.wall) {
      const q = Q[j];
      if (it.wall && p.t !== undefined && q.t !== undefined) { Q[i] = snap(it, q.s, q.t, C); Q[j] = snap(its[j], p.s, p.t, C); return; }
      if (!it.wall) { Q[i] = freePlace(it, q.x, q.y, p.r, C); Q[j] = freePlace(its[j], p.x, p.y, q.r, C); return; }
    }
  }
  if (m < 0.25) { Q[i] = randomPlace(it, C); return; }
  if (m < 0.42) { const t = target(it, i, Q, C); if (t) { Q[i] = t; return; } }
  if (it.wall && m < 0.55) { // line up beside another wall piece
    const js: number[] = [];
    for (let j = 0; j < n; j++) if (j !== i && its[j].wall && Q[j].t !== undefined) js.push(j);
    if (js.length) {
      const j = js[rnd(js.length)], q = Q[j];
      Q[i] = snap(it, q.s, q.t! + (Math.random() < 0.5 ? -1 : 1) * (its[j].w / 2 + it.w / 2 + 1), C);
      return;
    }
  }
  if (!it.wall && m < 0.6) { Q[i] = freePlace(it, p.x, p.y, (p.r + 1 + rnd(3)) % 4, C); return; }
  Q[i] = it.wall && p.s >= 0 && p.t !== undefined ? snap(it, p.s, p.t + g(), C) : freePlace(it, p.x + g(), p.y + g(), p.r, C);
}

/** One simulated-annealing run from a random start. */
export function anneal(C: Ctx, iters: number): Candidate {
  let P = C.its.map(it => randomPlace(it, C)), cur = cost(P, C), best = P, bc = cur;
  const T0 = 4, T1 = 0.01;
  for (let i = 0; i < iters; i++) {
    const T = T0 * Math.pow(T1 / T0, i / iters), Q = P.slice();
    mutate(Q, C, T / T0);
    const v = cost(Q, C);
    if (v < cur || Math.random() < Math.exp((cur - v) / T)) {
      P = Q; cur = v;
      if (v < bc) { bc = v; best = Q; }
    }
  }
  return { P: best, c: bc };
}

export const itersFor = (n: number) => 1400 + n * 160;

/** Mean distance in cm between two layouts, with a penalty for turned pieces. */
export const layoutDistance = (A: Placement[], B: Placement[]) =>
  A.reduce((s, p, i) => s + Math.hypot(p.x - B[i].x, p.y - B[i].y) + (p.r !== B[i].r ? 30 : 0), 0) / (A.length || 1);

/** The best candidates that differ from each other by at least minDist. */
export function pickDiverse(cands: Candidate[], count = 6, minDist = 35): Candidate[] {
  const sorted = [...cands].sort((a, b) => a.c - b.c), out: Candidate[] = [];
  for (const r of sorted) {
    if (out.every(q => layoutDistance(q.P, r.P) > minDist)) out.push(r);
    if (out.length === count) break;
  }
  return out;
}
