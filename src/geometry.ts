import { roleOf } from './catalog';
import type { Ctx, Door, Item, Placement, Project, Rect } from './types';

/** Front-facing unit vector for each rotation (y grows downward). */
export const FRONT: readonly (readonly [number, number])[] = [[0, 1], [-1, 0], [0, -1], [1, 0]];
export const WALL_NAMES = ['top', 'right', 'bottom', 'left'] as const;

export const rnd = (n: number) => Math.floor(Math.random() * n);
export const clamp = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));

/** Footprint size on the plan for a rotation. */
export const dims = (it: Pick<Item, 'w' | 'd'>, r: number): [number, number] => (r % 2 ? [it.d, it.w] : [it.w, it.d]);

export const rectOf = (it: Item, p: Placement): Rect => {
  const [a, b] = dims(it, p.r);
  return [p.x - a / 2, p.y - b / 2, p.x + a / 2, p.y + b / 2];
};

/** Item-local point (x across the front, y from centre toward the front) to room coordinates. */
export function xf(p: Placement, lx: number, ly: number): [number, number] {
  switch (p.r) {
    case 0: return [p.x + lx, p.y + ly];
    case 1: return [p.x - ly, p.y + lx];
    case 2: return [p.x - lx, p.y - ly];
    default: return [p.x + ly, p.y - lx];
  }
}

/** Item-local rectangle to a room rectangle. */
export function lr(p: Placement, x0: number, x1: number, y0: number, y1: number): Rect {
  const a = xf(p, x0, y0), b = xf(p, x1, y1);
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}

export const area = (r: Rect) => (r[2] - r[0]) * (r[3] - r[1]);

export const overlap = (a: Rect, b: Rect) => {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return w > 0 && h > 0 ? w * h : 0;
};

/** Point at distance t along wall s and depth dp into the room. */
export const wallPoint = (s: number, t: number, dp: number, W: number, H: number): [number, number] =>
  s === 0 ? [t, dp] : s === 1 ? [W - dp, t] : s === 2 ? [t, H - dp] : [dp, t];

export const wallLength = (s: number, W: number, H: number) => (s % 2 ? H : W);

export function makeCtx(p: Project): Ctx {
  const { W, H } = p.room;
  const c = Math.max(8, Math.ceil(Math.sqrt((W * H) / 700)));
  const doors: Door[] = p.doors.map(d => {
    const a = wallPoint(d.wall, d.off, 0, W, H), b = wallPoint(d.wall, d.off + d.w, d.w, W, H);
    return {
      ...d,
      sw: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])],
      en: wallPoint(d.wall, d.off + d.w / 2, 45, W, H),
    };
  });
  return { W, H, c, nx: Math.ceil(W / c), ny: Math.ceil(H / c), its: p.items, doors, wins: p.windows, prio: p.prio, unit: p.unit };
}

/** Put an item's back against wall s, centred t along it. */
export function snap(it: Item, s: number, t: number, C: Pick<Ctx, 'W' | 'H'>): Placement {
  const L = wallLength(s, C.W, C.H);
  t = clamp(t, it.w / 2, L - it.w / 2);
  const [x, y] = wallPoint(s, t, it.d / 2, C.W, C.H);
  return { x, y, r: s, s, t };
}

export function freePlace(it: Item, x: number, y: number, r: number, C: Pick<Ctx, 'W' | 'H'>): Placement {
  const [a, b] = dims(it, r);
  return { x: clamp(x, a / 2, C.W - a / 2), y: clamp(y, b / 2, C.H - b / 2), r, s: -1 };
}

export function snapNearest(it: Item, p: Placement, C: Pick<Ctx, 'W' | 'H'>): Placement {
  const ds = [p.y, C.W - p.x, C.H - p.y, p.x];
  const s = ds.indexOf(Math.min(...ds));
  return snap(it, s, s % 2 ? p.y : p.x, C);
}

export function randomPlace(it: Item, C: Pick<Ctx, 'W' | 'H'>): Placement {
  if (it.wall) {
    const s = rnd(4);
    return snap(it, s, Math.random() * wallLength(s, C.W, C.H), C);
  }
  return freePlace(it, Math.random() * C.W, Math.random() * C.H, rnd(4), C);
}

/** Space that must stay clear to use an item, with a weight. */
export function zones(it: Item, p: Placement): [Rect, number][] {
  const w = it.w / 2, d = it.d / 2;
  if (roleOf(it) === 'bed') {
    const c = it.front || 60;
    // Sides start 50 cm from the head so nightstands may sit there.
    return [[lr(p, -w - c, -w, -d + 50, d), 0.5], [lr(p, w, w + c, -d + 50, d), 0.5], [lr(p, -w, w, d, d + c), 1]];
  }
  if (it.around) {
    const c = it.around;
    return [[lr(p, -w - c, w + c, -d - c, d + c), 1]];
  }
  if (it.front) return [[lr(p, -w, w, d, d + it.front), 1]];
  return [];
}

/** Points a person must be able to stand at to use an item; any one will do. */
export function accessPoints(it: Item, p: Placement): [number, number][] {
  const w = it.w / 2, d = it.d / 2;
  if (roleOf(it) === 'bed') return [xf(p, -w - 35, 0), xf(p, w + 35, 0), xf(p, 0, d + 35)];
  if (it.around) return [xf(p, 0, d + 35), xf(p, 0, -d - 35), xf(p, w + 35, 0), xf(p, -w - 35, 0)];
  return [xf(p, 0, d + 35)];
}
