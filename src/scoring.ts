import { KINDS, roleOf, type Role } from './catalog';
import { FRONT, WALL_NAMES, accessPoints, area, overlap, rectOf, wallPoint, xf, zones } from './geometry';
import type { Ctx, Evaluation, Note, Placement } from './types';
import { fmt } from './units';

/** Overall score out of 100 for a cost. */
export const scoreOf = (cost: number) => Math.round(100 * Math.exp(-cost / 12));

/** Cost of a layout; lower is better. Used in the search's hot loop. */
export const cost = (P: Placement[], C: Ctx) => run(P, C, false).cost;

/** Cost plus the clashes, sub-scores and plain-language notes behind it. */
export const explain = (P: Placement[], C: Ctx) => run(P, C, true);

/** Where a rug looks best: under the seating group, the lower part of a bed, or a table. */
export function rugAnchor(P: Placement[], C: Ctx, by: Record<Role, number[]>): { x: number; y: number; r: number } {
  const its = C.its;
  const c = by.coffee[0], s = by.sofa[0], b = by.bed[0], t = by.table[0];
  if (c !== undefined) return { x: P[c].x, y: P[c].y, r: s !== undefined ? P[s].r : P[c].r };
  if (s !== undefined) { const q = xf(P[s], 0, its[s].d / 2 + 80); return { x: q[0], y: q[1], r: P[s].r }; }
  if (b !== undefined) { const q = xf(P[b], 0, its[b].d * 0.3); return { x: q[0], y: q[1], r: P[b].r }; }
  if (t !== undefined) return { x: P[t].x, y: P[t].y, r: P[t].r };
  return { x: C.W / 2, y: C.H / 2, r: C.W >= C.H ? 1 : 0 };
}

export function byRole(C: Ctx): Record<Role, number[]> {
  const out = { bed: [], nightstand: [], desk: [], sofa: [], tv: [], coffee: [], seat: [], beside: [], corner: [], footbench: [], rug: [], table: [], none: [] } as Record<Role, number[]>;
  C.its.forEach((it, i) => out[roleOf(it)].push(i));
  return out;
}

function run(P: Placement[], C: Ctx, detail: boolean): Evaluation {
  const its = C.its, n = its.length, W = C.W, H = C.H;
  const room: [number, number, number, number] = [0, 0, W, H];
  const R = P.map((p, i) => rectOf(its[i], p));
  const flat = its.map(it => !!it.flat);
  const N: Note[] = [], bad = new Set<number>();
  const note = (g: boolean, t: string) => { if (detail) N.push([g, t]); };
  const f = (cm: number) => fmt(cm, C.unit);
  let hard = 0, clr = 0, fun = 0, aes = 0;

  // Hard rules: inside the room, no overlaps, door swing clear, tall pieces off windows. Rugs may sit under things.
  for (let i = 0; i < n; i++) {
    const r = R[i], it = its[i], p = P[i];
    const out = area(r) - overlap(r, room);
    if (out > 1) { hard += out / 400; bad.add(i); note(false, `${it.name} doesn't fit in the room`); }
    if (flat[i]) continue;
    for (let j = i + 1; j < n; j++) {
      if (flat[j]) continue;
      const o = overlap(r, R[j]);
      if (o > 1) { hard += o / 400; bad.add(i); bad.add(j); note(false, `${it.name} overlaps ${its[j].name}`); }
    }
    for (const d of C.doors) {
      const o = overlap(r, d.sw);
      if (o > 1) { hard += o / 400; bad.add(i); note(false, `${it.name} is in the door's swing`); }
    }
    if (it.tall && p.s >= 0 && p.t !== undefined) for (const w of C.wins) if (w.wall === p.s) {
      const o = Math.min(p.t + it.w / 2, w.off + w.w) - Math.max(p.t - it.w / 2, w.off);
      if (o > 1) { hard += o / 40; bad.add(i); note(false, `${it.name} covers a window`); }
    }
  }

  // Clearances: room to open, sit at, or get into each piece.
  for (let i = 0; i < n; i++) {
    if (flat[i]) continue;
    const it = its[i];
    for (const [z, wt] of zones(it, P[i])) {
      const oz = area(z) - overlap(z, room);
      if (oz > 1) clr += (oz * wt) / 3000;
      for (let j = 0; j < n; j++) if (j !== i && !flat[j]) {
        const o = overlap(z, R[j]);
        if (o > 1) {
          clr += (o * wt) / 1500;
          if (o > 500 && wt >= 1) note(false, `${its[j].name} crowds the space ${roleOf(it) === 'bed' ? 'around' : 'in front of'} ${it.name}`);
        }
      }
    }
  }

  // Function: pieces that belong together.
  const by = byRole(C);
  const { bed: beds, sofa: sofas, coffee: coffees, tv: tvs } = by;
  const dist = (i: number, x: number, y: number) => Math.hypot(P[i].x - x, P[i].y - y);

  const spots: { b: number; sg: number; used: boolean }[] = [];
  for (const b of beds) for (const sg of [-1, 1]) spots.push({ b, sg, used: false });
  for (const i of by.nightstand) {
    if (!spots.length) break;
    const it = its[i];
    let best = 1e9, bs: (typeof spots)[number] | null = null;
    for (const sp of spots) {
      if (sp.used) continue;
      const B = its[sp.b], pt = xf(P[sp.b], sp.sg * (B.w / 2 + it.w / 2 + 3), -B.d / 2 + it.d / 2);
      const dd = dist(i, pt[0], pt[1]);
      if (dd < best) { best = dd; bs = sp; }
    }
    if (bs) {
      bs.used = true;
      fun += Math.min(4, best / 50);
      if (best < 25) note(true, `${it.name} sits right beside the bed head`);
      else if (best > 80) note(false, `${it.name} is far from the bed`);
    }
  }

  for (const i of by.footbench) {
    if (!beds.length) break;
    let best = 1e9;
    for (const b of beds) {
      const pt = xf(P[b], 0, its[b].d / 2 + its[i].d / 2 + 5);
      best = Math.min(best, dist(i, pt[0], pt[1]) + ((P[i].r - P[b].r) % 2 ? 40 : 0));
    }
    fun += Math.min(3, best / 60);
    if (best < 20) note(true, `${its[i].name} sits neatly at the foot of the bed`);
  }

  if (C.wins.length) for (const i of by.desk) {
    let m = 1e9;
    for (const w of C.wins) { const c = wallPoint(w.wall, w.off + w.w / 2, 0, W, H); m = Math.min(m, dist(i, c[0], c[1])); }
    fun += m / 200;
    if (m < 160) note(true, `${its[i].name} gets daylight, ${f(m)} from a window`);
  }

  if (sofas.length) {
    for (const i of coffees) {
      let best = 1e9;
      for (const s of sofas) {
        const q = P[s], pt = xf(q, 0, its[s].d / 2 + 40 + its[i].d / 2);
        best = Math.min(best, dist(i, pt[0], pt[1]) + ((P[i].r - q.r) % 2 && !its[i].round ? 60 : 0));
      }
      fun += Math.min(4, best / 50);
      if (best < 20) note(true, `${its[i].name} sits an easy reach from the sofa`);
    }
    for (const i of tvs) {
      const q = P[sofas[0]], p = P[i], vx = p.x - q.x, vy = p.y - q.y, dd = Math.hypot(vx, vy) || 1;
      const ux = vx / dd, uy = vy / dd;
      const f1 = FRONT[q.r][0] * ux + FRONT[q.r][1] * uy, f2 = -(FRONT[p.r][0] * ux + FRONT[p.r][1] * uy);
      fun += (1 - f1) * 1.5 + (1 - f2) + Math.max(0, Math.abs(dd - 280) - 80) / 100;
      if (f1 > 0.9 && f2 > 0.9) note(true, `${its[i].name} faces the sofa from ${f(dd)}`);
      else if (f1 < 0.3) note(false, `Sofa doesn't face the ${its[i].name}`);
    }
  }

  const hub = coffees[0] ?? sofas[0] ?? tvs[0];
  if (hub !== undefined) for (const i of by.seat) {
    const q = P[hub], p = P[i], vx = q.x - p.x, vy = q.y - p.y, dd = Math.hypot(vx, vy) || 1;
    const fc = (FRONT[p.r][0] * vx + FRONT[p.r][1] * vy) / dd;
    fun += Math.max(0, dd - 170) / 80 + (its[i].round ? 0 : (1 - fc) * 0.8);
    if (dd < 190 && fc > 0.7) note(true, `${its[i].name} joins the seating group`);
  }

  const seats = [...beds, ...sofas, ...by.seat];
  for (const i of by.beside) {
    let m = 1e9;
    for (const s of seats) m = Math.min(m, dist(i, P[s].x, P[s].y) - Math.max(its[s].w, its[s].d) / 2);
    if (m < 1e9) fun += Math.max(0, m - 20) / 150;
  }
  for (const i of by.corner) {
    const p = P[i];
    fun += Math.min(Math.hypot(p.x, p.y), Math.hypot(W - p.x, p.y), Math.hypot(p.x, H - p.y), Math.hypot(W - p.x, H - p.y)) / 250;
  }
  if (by.rug.length) {
    const a = rugAnchor(P, C, by);
    for (const i of by.rug) {
      const dd = dist(i, a.x, a.y);
      fun += dd / 150 + ((P[i].r - a.r) % 2 && !its[i].round ? 0.4 : 0);
      if (dd < 30) note(true, `${its[i].name} anchors the room`);
    }
  }
  for (const b of beds) {
    const p = P[b], B = its[b];
    if (p.s >= 0 && p.t !== undefined) for (const w of C.wins)
      if (w.wall === p.s && Math.min(p.t + B.w / 2, w.off + w.w) > Math.max(p.t - B.w / 2, w.off)) {
        fun += 0.5;
        note(false, 'Bed head sits under a window (draughty)');
      }
  }

  // Look: visual balance, anchor pieces centred, no awkward slivers.
  let sw = 0, cx = 0, cy = 0;
  for (let i = 0; i < n; i++) {
    if (flat[i]) continue;
    const a = area(R[i]) * (its[i].tall ? 1.6 : 1);
    sw += a; cx += P[i].x * a; cy += P[i].y * a;
  }
  const bal = sw ? Math.hypot(cx / sw - W / 2, cy / sw - H / 2) / Math.hypot(W / 2, H / 2) : 0;
  aes += bal * 4;
  if (bal < 0.12) note(true, 'Visual weight is spread evenly');
  else if (bal > 0.3) note(false, 'Furniture is bunched to one side');

  for (const i of [...beds, ...sofas]) {
    const p = P[i];
    if (p.s < 0 || p.t === undefined) continue;
    const L = p.s % 2 ? H : W, off = Math.abs(p.t - L / 2);
    aes += Math.min(1, off / (L / 2)) * 1.5;
    if (off < 12) note(true, `${its[i].name} is centred on the ${WALL_NAMES[p.s]} wall`);
  }

  for (let s = 0; s < 4; s++) {
    const L = s % 2 ? H : W, segs: [number, number, number][] = [];
    for (let i = 0; i < n; i++) { const t = P[i].t; if (P[i].s === s && t !== undefined) segs.push([t - its[i].w / 2, t + its[i].w / 2, i]); }
    segs.sort((a, b) => a[0] - b[0]);
    let prev = 0;
    for (const g of segs) {
      const gap = g[0] - prev;
      if (gap > 3 && gap < 30) { aes += 0.5; note(false, `Awkward ${f(gap)} sliver beside ${its[g[2]].name}`); }
      prev = Math.max(prev, g[1]);
    }
    const gap = L - prev;
    if (segs.length && gap > 3 && gap < 30) { aes += 0.5; note(false, `Awkward ${f(gap)} sliver at the end of the ${WALL_NAMES[s]} wall`); }
  }

  // Walkways and open floor, on a grid. blk: no room for a 60 cm wide person; occ: under furniture.
  const c = C.c, nx = C.nx, ny = C.ny, blk = new Uint8Array(nx * ny), occ = new Uint8Array(nx * ny), m = 30;
  const mark = (A: Uint8Array, x0: number, y0: number, x1: number, y1: number) => {
    const i0 = Math.max(0, Math.ceil(x0 / c - 0.5)), i1 = Math.min(nx - 1, Math.floor(x1 / c - 0.5));
    const j0 = Math.max(0, Math.ceil(y0 / c - 0.5)), j1 = Math.min(ny - 1, Math.floor(y1 / c - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) A[j * nx + i] = 1;
  };
  mark(blk, -1e4, -1e4, m, 1e4); mark(blk, W - m, -1e4, 1e4, 1e4); mark(blk, -1e4, -1e4, 1e4, m); mark(blk, -1e4, H - m, 1e4, 1e4);
  R.forEach((r, i) => { if (!flat[i]) { mark(occ, r[0], r[1], r[2], r[3]); mark(blk, r[0] - m, r[1] - m, r[2] + m, r[3] + m); } });

  const seen = new Uint8Array(nx * ny), q = new Int32Array(nx * ny);
  let qt = 0, qh = 0, doorBlocked = 0;
  for (const d of C.doors) {
    const i = Math.floor(d.en[0] / c), j = Math.floor(d.en[1] / c), k = j * nx + i;
    if (i < 0 || j < 0 || i >= nx || j >= ny || blk[k]) { doorBlocked++; continue; }
    if (!seen[k]) { seen[k] = 1; q[qt++] = k; }
  }
  while (qh < qt) {
    const k = q[qh++], i = k % nx;
    const nb = [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx];
    for (const v of nb) if (v >= 0 && v < nx * ny && !blk[v] && !seen[v]) { seen[v] = 1; q[qt++] = v; }
  }
  let pass = 0;
  for (let k = 0; k < nx * ny; k++) if (!blk[k]) pass++;

  let unreachable = 0;
  for (let i = 0; i < n; i++) {
    const it = its[i];
    if (flat[i] || KINDS[it.kind]?.noAccess) continue;
    let ok = false;
    for (const [x, y] of accessPoints(it, P[i])) {
      const ci = Math.floor(x / c), cj = Math.floor(y / c);
      for (let dj = -1; dj <= 1 && !ok; dj++) for (let di = -1; di <= 1; di++) {
        const a = ci + di, b = cj + dj;
        if (a >= 0 && b >= 0 && a < nx && b < ny && seen[b * nx + a]) { ok = true; break; }
      }
      if (ok) break;
    }
    if (!ok) { unreachable++; bad.add(i); note(false, `No clear 60 cm path to ${it.name}`); }
  }
  if (doorBlocked && C.doors.length) note(false, 'Furniture is crowding the doorway');
  const flow = clr + unreachable * 2.5 + (pass ? (1 - qt / pass) * 3 : 3) + doorBlocked * 5;
  if (!unreachable && !doorBlocked && C.doors.length && n) note(true, 'Clear walkway from the door to every piece');

  // Largest open square of floor.
  const dp = new Uint16Array(nx * ny);
  let mx = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (occ[k]) continue;
    const v = i && j ? 1 + Math.min(dp[k - 1], dp[k - nx], dp[k - nx - 1]) : 1;
    dp[k] = v;
    if (v > mx) mx = v;
  }
  const side = Math.min(mx * c, W, H), space = (1 - Math.min(1, (side * side) / (0.3 * W * H))) * 3;
  note(true, `Largest open floor: ${f(side)} × ${f(side)}`);

  const pr = C.prio / 100;
  const total = 40 * hard + 1.5 * flow + 1.2 * fun + (0.5 + 2 * (1 - pr)) * space + (0.5 + 2 * pr) * aes;
  if (!detail) return { cost: total, hard, bad, notes: N, sub: [] };

  const seenText = new Set<string>();
  const notes = N.filter(([, t]) => !seenText.has(t) && !!seenText.add(t)).sort((a, b) => +a[0] - +b[0]);
  return {
    cost: total, hard, bad, notes,
    sub: [
      ['Space', 100 * (1 - space / 3)],
      ['Flow', 100 * Math.exp(-flow / 3)],
      ['Function', 100 * Math.exp(-fun / 3)],
      ['Look', 100 * Math.exp(-aes / 2.5)],
    ],
  };
}
