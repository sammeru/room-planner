import { useRef, type PointerEvent as RPointerEvent, type ReactNode, type SVGProps } from 'react';
import { KINDS, type Material } from '../catalog';
import { freePlace, lr, rectOf, snapNearest, wallPoint, xf, zones } from '../geometry';
import type { FloorPattern } from '../settings';
import type { Ctx, Item, Placement, Rect } from '../types';
import { fmt } from '../units';

const Box = ({ box: r, ...rest }: { box: Rect } & SVGProps<SVGRectElement>) =>
  <rect x={r[0]} y={r[1]} width={r[2] - r[0]} height={r[3] - r[1]} {...rest} />;

const Line = ({ a, b, ...rest }: { a: [number, number]; b: [number, number] } & SVGProps<SVGLineElement>) =>
  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...rest} />;

const Oval = ({ box: r, ...rest }: { box: Rect } & SVGProps<SVGEllipseElement>) =>
  <ellipse cx={(r[0] + r[2]) / 2} cy={(r[1] + r[3]) / 2} rx={(r[2] - r[0]) / 2} ry={(r[3] - r[1]) / 2} {...rest} />;

const BOOK_COLOURS = ['#8c2f39', '#2f4858', '#c9a227', '#33658a', '#6b4e71', '#e07a5f', '#3d405b', '#81b29a', '#f2cc8f', '#5b8e7d', '#bc4b51'];
const LEAF_COLOURS = ['#3f7d3a', '#4f8f45', '#2f6b34', '#5e9b4c', '#6aa85a'];

/** Small seeded random numbers, so a piece's details stay put between redraws. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A colour made lighter (t > 0) or darker (t < 0). */
function shadeOf(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16), to = t > 0 ? 255 : 0, a = Math.abs(t);
  const ch = (v: number) => Math.round(v + (to - v) * a);
  return `rgb(${ch(n >> 16)}, ${ch((n >> 8) & 255)}, ${ch(n & 255)})`;
}

/** Leaves fanning out from a point, seen from above. */
function leaves(add: (n: ReactNode) => void, key: () => number, c: [number, number], rad: number, n: number, rand: () => number) {
  for (let j = 0; j < n; j++) {
    const a = (j / n) * 360 + rand() * 25, len = rad * (0.75 + rand() * 0.25), wide = rad * 0.2 + 1.5;
    add(<ellipse key={key()} className="lf" cx={c[0] + len / 2} cy={c[1]} rx={len / 2} ry={wide}
      fill={LEAF_COLOURS[Math.floor(rand() * LEAF_COLOURS.length)]} transform={`rotate(${a.toFixed(1)} ${c[0]} ${c[1]})`} />);
  }
  add(<circle key={key()} cx={c[0]} cy={c[1]} r={rad * 0.16 + 1} fill={LEAF_COLOURS[2]} />);
}

export interface PieceStyle {
  palette: Record<Material, string>;
  labels: boolean;
  sizes: boolean;
}

interface PieceProps { it: Item; p: Placement; i: number; big: boolean; fs: number; cls: string; unit: Ctx['unit']; style: PieceStyle }

/** Draws one piece of furniture in plan view. */
export function Piece({ it, p, i, big, fs, cls, unit, style }: PieceProps) {
  const k = KINDS[it.kind] ?? KINDS.other, r = rectOf(it, p), w = it.w / 2, d = it.d / 2;
  const fill = style.palette[k.mat], parts: ReactNode[] = [];
  const add = (n: ReactNode) => parts.push(n);
  let key = 0;
  const box = (b: Rect, cls: string, extra: SVGProps<SVGRectElement> = {}) => add(<Box key={key++} box={b} className={cls} {...extra} />);
  const line = (a: [number, number], b: [number, number], cls = 'ln') => add(<Line key={key++} a={a} b={b} className={cls} />);
  const body = (extra: SVGProps<SVGRectElement> = {}) =>
    it.round ? add(<Oval key={key++} box={r} className="b" fill={(extra.fill as string) ?? fill} />) : box(r, 'b', { rx: 4, fill, ...extra });
  /** A thin inner edge, like the bevel of a table top. */
  const bevel = () => it.round
    ? add(<Oval key={key++} box={[r[0] + 3, r[1] + 3, r[2] - 3, r[3] - 3]} className="seam" />)
    : box([r[0] + 3, r[1] + 3, r[2] - 3, r[3] - 3], 'seam', { rx: 2 });

  // Shared finishes for detail.
  const pal = style.palette;
  // Light from the top of the plan: a sheen that fades down across the surface.
  const hi = (b: Rect, rx = 4) => box([b[0] + 1, b[1] + 1, b[2] - 1, b[3] - 1], 'hi', { rx });
  const soft = (b: Rect, rx = 6, f = fill, cls = 'b2') => { box(b, cls, { rx, fill: f }); hi(b, rx); };
  const circle = (c: [number, number], rad: number, cls: string, f?: string) => add(<circle key={key++} cx={c[0]} cy={c[1]} r={rad} className={cls} fill={f} />);
  const rand = seeded(it.id * 7919 + it.name.length);

  switch (k.look) {
    case 'rug': {
      const inset = (n: number): Rect => [r[0] + n, r[1] + n, r[2] - n, r[3] - n];
      if (it.round) {
        add(<Oval key={key++} box={r} className="rug" fill={fill} />);
        add(<Oval key={key++} box={inset(7)} className="rugband" />);
        add(<Oval key={key++} box={inset(16)} className="rugb" />);
        break;
      }
      // Fringe on the two short ends.
      const ends = it.w >= it.d;
      for (let t = 3; t < (ends ? it.d : it.w) - 2; t += 4) {
        if (ends) { line(xf(p, -w, -d + t), xf(p, -w - 5, -d + t), 'fringe'); line(xf(p, w, -d + t), xf(p, w + 5, -d + t), 'fringe'); }
        else { line(xf(p, -w + t, -d), xf(p, -w + t, -d - 5), 'fringe'); line(xf(p, -w + t, d), xf(p, -w + t, d + 5), 'fringe'); }
      }
      add(<Box key={key++} box={r} className="rug" rx={3} fill={fill} />);
      add(<Box key={key++} box={inset(7)} className="rugband" rx={2} />);
      add(<Box key={key++} box={inset(16)} className="rugb" />);
      const c = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], m = Math.min(r[2] - r[0], r[3] - r[1]) * 0.22;
      add(<path key={key++} className="rugband" d={`M${c[0] - m} ${c[1]}L${c[0]} ${c[1] - m}L${c[0] + m} ${c[1]}L${c[0]} ${c[1] + m}Z`} />);
      break;
    }
    case 'plant': {
      if (!it.round) {
        body({ fill: '#8a8f87' });
        box([r[0] + 3, r[1] + 3, r[2] - 3, r[3] - 3], 'soil', { rx: 2 });
        for (let j = 0; j < Math.max(2, Math.round(it.w / 25)); j++) {
          const c = xf(p, -w + ((j + 0.5) * it.w) / Math.max(2, Math.round(it.w / 25)), 0);
          leaves(add, () => key++, c, Math.min(d * 1.1, 18), 7, rand);
        }
        break;
      }
      const rad = Math.min(it.w, it.d) / 2;
      circle([p.x, p.y], rad * 0.62, 'pot');
      circle([p.x, p.y], rad * 0.5, 'soil');
      leaves(add, () => key++, [p.x, p.y], rad, /cactus/i.test(it.name) ? 5 : 9, rand);
      add(<circle key={key++} cx={p.x} cy={p.y} r={rad} className="b hit" fill="none" />);
      break;
    }
    case 'lamp': {
      const rad = Math.min(it.w, it.d) / 2;
      circle([p.x, p.y], rad * 1.25, 'glow');
      add(<circle key={key++} className="b" cx={p.x} cy={p.y} r={rad} fill={fill} />);
      circle([p.x, p.y], rad * 0.62, 'seam');
      circle([p.x, p.y], rad * 0.22, 'bulb');
      break;
    }
    case 'bed': case 'bunk': {
      if (it.round) {
        body({ fill: pal.wood });
        add(<Oval key={key++} box={[r[0] + 4, r[1] + 4, r[2] - 4, r[3] - 4]} className="mat" />);
        add(<Oval key={key++} box={[r[0] + 10, r[1] + it.d * 0.3, r[2] - 10, r[3] - 6]} className="b2" fill={fill} />);
        break;
      }
      body({ fill: pal.wood });
      box(lr(p, -w, w, -d, -d + 7), 'dk', { rx: 3 });
      box(lr(p, -w + 3, w - 3, -d + 7, d - 3), 'mat', { rx: 4 });
      const pw = it.w >= 120 ? [[-w + 7, -3], [3, w - 7]] : [[-w + 8, w - 8]];
      for (const [a, b] of pw) { box(lr(p, a, b, -d + 11, -d + 40), 'pil', { rx: 7 }); box(lr(p, a + 4, b - 4, -d + 15, -d + 36), 'seam', { rx: 5 }); }
      const top = -d + it.d * 0.36;
      soft(lr(p, -w + 1, w - 1, top, d - 1), 5);
      box(lr(p, -w + 1, w - 1, top, top + 11), 'fold', { rx: 3 });
      for (const t of [0.45, 0.75]) line(xf(p, -w + 6, top + (d - top) * t), xf(p, w - 6, top + (d - top) * t), 'seam');
      if (it.w >= 120) box(lr(p, -16, 16, top - 12, top - 1), 'throw', { rx: 4, fill: pal.soft });
      if (k.look === 'bunk') {
        box(lr(p, -w + 2, w - 2, -d + 2, d - 2), 'dash');
        for (let y = -d + 60; y < d - 6; y += 14) line(xf(p, w - 14, y), xf(p, w - 2, y), 'ln thick');
      }
      break;
    }
    case 'crib':
      body({ fill: pal.white });
      for (let x = -w + 8; x < w - 4; x += 7) { line(xf(p, x, -d + 2), xf(p, x, -d + 8)); line(xf(p, x, d - 8), xf(p, x, d - 2)); }
      box(lr(p, -w + 9, w - 9, -d + 10, d - 10), 'mat', { rx: 4 });
      soft(lr(p, -w + 12, w * 0.4, -d + 14, d - 14), 5, pal.soft);
      break;
    case 'sofa': case 'armchair': {
      if (it.round) {
        body();
        add(<Oval key={key++} box={[r[0] + 10, r[1] + 10, r[2] - 10, r[3] - 10]} className="b2" fill={fill} />);
        add(<Oval key={key++} box={[r[0] + 12, r[1] + 12, r[2] - 12, r[3] - 12]} className="hi" />);
        break;
      }
      const a = k.look === 'sofa' ? 18 : 14, bk = 22, noArms = /chaise|futon|lounger|fainting/i.test(it.name);
      body({ rx: 8 });
      soft(lr(p, -w, w, -d, -d + bk), 8, shadeOf(fill, -0.08));
      if (!noArms) for (const sx of [-1, 1]) soft(lr(p, sx < 0 ? -w : w - a, sx < 0 ? -w + a : w, -d, d), 7, shadeOf(fill, -0.08));
      const inner = noArms ? it.w : it.w - 2 * a, x0 = noArms ? -w : -w + a;
      const n = k.look === 'sofa' ? Math.max(1, Math.round((it.w - 36) / 70)) : 1, cw = inner / n;
      for (let j = 0; j < n; j++) {
        const xa = x0 + j * cw;
        soft(lr(p, xa + 1.5, xa + cw - 1.5, -d + bk - 6, -d + bk + 6), 5);
        soft(lr(p, xa + 1.5, xa + cw - 1.5, -d + bk + 4, d - 3), 7);
      }
      if (k.look === 'sofa' && it.w >= 150) for (const sx of [-1, 1]) {
        const c = xf(p, sx * (inner / 2 - 18), -d + bk + 9);
        add(<rect key={key++} className="throw" x={c[0] - 12} y={c[1] - 12} width={24} height={24} rx={6} fill={pal.soft} transform={`rotate(${sx * 14} ${c[0]} ${c[1]})`} />);
      }
      break;
    }
    case 'chair':
      if (it.round) {
        body();
        add(<Oval key={key++} box={[r[0] + it.w * 0.16, r[1] + it.d * 0.16, r[2] - it.w * 0.16, r[3] - it.d * 0.16]} className="b2" fill={fill} />);
        break;
      }
      body({ rx: 6 });
      soft(lr(p, -w + 3, w - 3, -d + Math.min(16, it.d * 0.22) + 2, d - 3), 6);
      box(lr(p, -w, w, -d, -d + Math.min(16, it.d * 0.22)), 'dk', { rx: 5 });
      break;
    case 'cushion':
      body({ rx: Math.min(it.w, it.d) / 3 });
      if (!it.round) box(lr(p, -w + 6, w - 6, -d + 6, d - 6), 'seam', { rx: Math.min(it.w, it.d) / 4 });
      else add(<Oval key={key++} box={[r[0] + 6, r[1] + 6, r[2] - 6, r[3] - 6]} className="seam" />);
      add(<Oval key={key++} box={[r[0] + 3, r[1] + 3, r[2] - 3, r[3] - 3]} className="hi" />);
      break;
    case 'bench':
      body();
      if (it.kind === 'bedbench') soft([r[0] + 3, r[1] + 3, r[2] - 3, r[3] - 3], 4, pal.fabric);
      else for (let x = -w + 20; x < w - 5; x += 20) line(xf(p, x, -d + 3), xf(p, x, d - 3), 'seam');
      break;
    case 'desk': {
      // Office chair in front, drawn first so the desk sits over it.
      const cc = xf(p, 0, d + 31);
      circle(cc, 21, 'chair');
      box(lr(p, -18, 18, d + 44, d + 51), 'chair dk2', { rx: 3 });
      circle(cc, 3, 'seam');
      body();
      bevel();
      box(lr(p, -Math.min(30, w * 0.5), Math.min(30, w * 0.5), -d + 4, -d + 8), 'screen', { rx: 1.5 });
      box(lr(p, -20, 20, -d + it.d * 0.55, -d + it.d * 0.55 + 12), 'kbd', { rx: 1.5 });
      circle(xf(p, w - 14, -d + 12), 7, 'glowdot');
      break;
    }
    case 'table': {
      const chair = (cx: number, cy: number, deg: number) => add(
        <g key={key++} transform={`rotate(${deg} ${cx} ${cy})`}>
          <rect className="chair" x={cx - 19} y={cy - 18} width={38} height={36} rx={8} />
          <rect className="chair dk2" x={cx - 18} y={cy + 12} width={36} height={7} rx={3} />
        </g>,
      );
      if (it.round) {
        const n = Math.max(2, Math.min(10, Math.round((Math.PI * (it.w + it.d)) / 2 / 65)));
        for (let j = 0; j < n; j++) {
          const a = (j / n) * Math.PI * 2, cx = p.x + Math.cos(a) * ((r[2] - r[0]) / 2 + 22), cy = p.y + Math.sin(a) * ((r[3] - r[1]) / 2 + 22);
          chair(cx, cy, (a * 180) / Math.PI - 90);
        }
        body();
        add(<Oval key={key++} box={[r[0] + 5, r[1] + 5, r[2] - 5, r[3] - 5]} className="seam" />);
        circle([p.x, p.y], 7, 'vase');
        break;
      }
      const nc = Math.max(1, Math.floor(it.w / 60)), ends = it.w >= 150 && it.d >= 80;
      for (let j = 0; j < nc; j++) {
        const x = -w + ((j + 0.5) * it.w) / nc, a = xf(p, x, -d - 20), b = xf(p, x, d + 20);
        chair(a[0], a[1], p.r * 90 + 180);
        chair(b[0], b[1], p.r * 90);
      }
      if (ends) { const a = xf(p, -w - 20, 0), b = xf(p, w + 20, 0); chair(a[0], a[1], p.r * 90 + 90); chair(b[0], b[1], p.r * 90 - 90); }
      body();
      bevel();
      box(lr(p, -Math.min(w * 0.55, 50), Math.min(w * 0.55, 50), -14, 14), 'runner', { fill: pal.soft });
      circle([p.x, p.y], 6, 'vase');
      break;
    }
    case 'game':
      body({ fill: pal.wood });
      if (it.round) { add(<Oval key={key++} box={[r[0] + 10, r[1] + 10, r[2] - 10, r[3] - 10]} className="felt" />); break; }
      if (/ping|table tennis/i.test(it.name)) {
        box(lr(p, -w + 2, w - 2, -d + 2, d - 2), 'tt');
        line(xf(p, 0, -d - 6), xf(p, 0, d + 6), 'net'); line(xf(p, -w + 4, 0), xf(p, w - 4, 0), 'net thin');
        break;
      }
      box(lr(p, -w + 9, w - 9, -d + 9, d - 9), 'felt', { rx: 3 });
      if (/pool|snooker/i.test(it.name)) {
        for (const [x, y] of [[-w + 9, -d + 9], [0, -d + 7], [w - 9, -d + 9], [-w + 9, d - 9], [0, d - 7], [w - 9, d - 9]]) circle(xf(p, x, y), 5, 'pocket');
        const cols = ['#f4d35e', '#2f4858', '#d1495b', '#6b4e71', '#ee964b', '#1b998b'];
        let j = 0;
        for (let row = 0; row < 3; row++) for (let c = 0; c <= row; c++) circle(xf(p, w * 0.35 + row * 5, (c - row / 2) * 5.6), 2.7, 'ball', cols[j++ % cols.length]);
        circle(xf(p, -w * 0.35, 0), 2.7, 'ball', '#fbfaf6');
      }
      break;
    case 'piano': {
      body({ fill: '#2a2a2e' });
      add(<Box key={key++} box={[r[0] + 2, r[1] + 2, r[2] - 2, r[3] - 2]} className="hi" rx={3} />);
      box(lr(p, -w + 6, w - 6, d - 18, d - 4), 'keys');
      const pat = [1, 1, 0, 1, 1, 1, 0];
      for (let j = 0, x = -w + 6 + 2.35; x < w - 7; x += 2.35, j++) if (pat[j % 7]) box(lr(p, x - 0.6, x + 0.6, d - 18, d - 10), 'bkey');
      if (it.d > 100) box(lr(p, -30, 30, d + 6, d + 40), 'chair dk2', { rx: 5 });
      break;
    }
    case 'tv': {
      body();
      bevel();
      const tw = Math.min(it.w - 12, 145);
      box(lr(p, -tw / 2, tw / 2, -6, -1), 'screen', { rx: 1.5 });
      box(lr(p, -14, 14, -9, 2), 'seam', { rx: 2 });
      break;
    }
    case 'doors': {
      body();
      const nd = Math.max(2, Math.round(it.w / 50));
      for (let j = 1; j < nd; j++) line(xf(p, -w + (j * it.w) / nd, -d + 3), xf(p, -w + (j * it.w) / nd, d - 2), 'ln');
      for (let j = 0; j < nd; j++) {
        const x = -w + ((j + (j % 2 ? 0.12 : 0.88)) * it.w) / nd;
        box(lr(p, x - 1.2, x + 1.2, d - 7, d - 1), 'handle', { rx: 1 });
      }
      line(xf(p, -w + 2, d - 2), xf(p, w - 2, d - 2), 'seam');
      hi(r, 3);
      break;
    }
    case 'shelf': {
      body();
      // Book spines seen from above, with the odd gap.
      let x = -w + 3;
      while (x < w - 5) {
        if (rand() < 0.1) { x += 5 + rand() * 6; continue; }
        const bw = 2.4 + rand() * 3;
        if (x + bw > w - 3) break;
        box(lr(p, x, x + bw, -d + 3, d - 3 - rand() * 6), 'book', { fill: BOOK_COLOURS[Math.floor(rand() * BOOK_COLOURS.length)] });
        x += bw + 0.4;
      }
      break;
    }
    case 'drawers': {
      body();
      hi(r, 3);
      line(xf(p, -w + 2, d - 2.5), xf(p, w - 2, d - 2.5), 'seam');
      const cols = it.w > 115 ? 2 : 1;
      for (let c = 0; c < cols; c++) { const x = -w + ((c + 0.5) * it.w) / cols; box(lr(p, x - 7, x + 7, d - 6, d - 3.5), 'handle', { rx: 1 }); }
      if (it.kind === 'nightstand') { circle(xf(p, -w * 0.25, -2), Math.min(it.w, it.d) * 0.26, 'glow'); circle(xf(p, -w * 0.25, -2), Math.min(it.w, it.d) * 0.18, 'shade', pal.light); }
      else if (/aquarium|fish tank/i.test(it.name)) box(lr(p, -w + 4, w - 4, -d + 4, d - 4), 'water', { rx: 2 });
      break;
    }
    case 'equipment':
      body();
      if (it.round) add(<Oval key={key++} box={[r[0] + it.w * 0.3, r[1] + it.d * 0.3, r[2] - it.w * 0.3, r[3] - it.d * 0.3]} className="dk" />);
      else if (/treadmill/i.test(it.name)) { box(lr(p, -w + 8, w - 8, -d + 24, d - 6), 'belt', { rx: 3 }); box(lr(p, -w, w, -d, -d + 18), 'dk', { rx: 3 }); }
      else if (/yoga/i.test(it.name)) box(lr(p, -w + 3, w - 3, -d + 3, d - 3), 'seam', { rx: 3 });
      else box(lr(p, -w + 8, w - 8, -d + 8, d - 8), 'dash', { rx: 3 });
      break;
    case 'appliance':
      body({ fill: pal.white });
      hi(r, 3);
      if (/washing|dryer/i.test(it.name)) { circle(xf(p, 0, d - 4), Math.min(it.w * 0.3, 16), 'seam'); }
      else box(lr(p, -w + 4, w - 4, -d + 4, d - 4), 'ln-box', { rx: 3 });
      break;
    case 'bath':
      body({ fill: pal.white });
      if (it.round) add(<Oval key={key++} box={[r[0] + 14, r[1] + 14, r[2] - 14, r[3] - 14]} className="basin" />);
      else if (/toilet|bidet/i.test(it.name)) { box(lr(p, -w + 2, w - 2, -d, -d + 18), 'b2', { rx: 4, fill: pal.white }); add(<Oval key={key++} box={lr(p, -w + 4, w - 4, -d + 20, d - 2)} className="basin" />); }
      else box(lr(p, -w + 7, w - 7, -d + 7, d - 7), 'basin', { rx: Math.min(it.w, it.d) / 3 });
      if (!it.round) circle(xf(p, 0, -d + 4), 2.5, 'tap');
      break;
    default:
      body();
      hi(r, 3);
      if (it.kind === 'coffee' || it.kind === 'side') {
        bevel();
        if (it.kind === 'coffee') {
          box(lr(p, -w * 0.55, -w * 0.1, -d * 0.45, d * 0.35), 'book', { fill: BOOK_COLOURS[0], rx: 1 });
          circle(xf(p, w * 0.4, -d * 0.1), Math.min(6, d * 0.2), 'vase');
        }
      } else if (it.wall) line(xf(p, -w + 3, d - 5), xf(p, w - 3, d - 5), 'seam');
  }

  if (big && style.labels && k.look !== 'plant' && k.look !== 'lamp') {
    const a = r[2] - r[0], b = r[3] - r[1], L = it.name.length * 0.56;
    const vert = b > a * 1.15 && L * fs > a - 8, room = (vert ? b : a) - 8;
    const size = Math.min(fs, room / L, (vert ? a : b) * (style.sizes ? 0.35 : 0.6));
    const at = k.look === 'bed' || k.look === 'bunk' ? xf(p, 0, d * 0.25) : k.look === 'rug' ? [p.x, r[3] - fs] : [p.x, p.y];
    if (size >= fs * 0.5) {
      const tr = vert ? `rotate(-90 ${at[0]} ${at[1]})` : undefined;
      add(<text key={key++} className={'lab' + (k.look === 'rug' ? ' rugl' : '')} x={at[0]} y={at[1] - (style.sizes ? size * 0.45 : 0)} fontSize={size.toFixed(1)} transform={tr}>{it.name}</text>);
      if (style.sizes) add(<text key={key++} className="lab sz" x={at[0]} y={at[1] + size * 0.7} fontSize={(size * 0.78).toFixed(1)} transform={tr}>{`${fmt(it.w, unit)} × ${fmt(it.d, unit)}`}</text>);
    }
  }
  return (
    <g className={cls + (k.flat ? ' flat' : '')} data-i={i}>
      <title>{`${it.name} · ${fmt(it.w, unit)} × ${fmt(it.d, unit)}`}</title>
      {parts}
    </g>
  );
}

/** The fill behind .hi: white fading out from the top of each shape. */
const Sheen = () => (
  <defs>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#fff" stopOpacity=".42" />
      <stop offset=".55" stopColor="#fff" stopOpacity=".08" />
      <stop offset="1" stopColor="#000" stopOpacity=".06" />
    </linearGradient>
  </defs>
);

/** A single piece on its own, for catalogue cards. */
export function PieceThumb({ it, style }: { it: Item; style: PieceStyle }) {
  const pad = it.kind === 'dining' || it.kind === 'desk' || it.kind === 'game' || it.kind === 'piano' ? 56 : 10;
  const W = it.w + 2 * pad, H = it.d + 2 * pad;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="thumb" aria-hidden="true">
      <Sheen />
      <Piece it={it} p={{ x: W / 2, y: H / 2, r: 0, s: -1 }} i={0} big={false} fs={10} cls="it" unit="cm" style={style} />
    </svg>
  );
}

export interface PlanProps {
  C: Ctx;
  P: Placement[] | null;
  style: PieceStyle;
  floor: FloorPattern;
  grid?: boolean;
  mini?: boolean;
  showZones?: boolean;
  selected?: number;
  bad?: Set<number>;
  onSelect?: (i: number) => void;
  /** Live position while dragging; not yet an undo step. */
  onPreview?: (P: Placement[]) => void;
  /** Finished drag: the final layout and the one before it. */
  onCommit?: (P: Placement[], before: Placement[]) => void;
}

export function Plan({ C, P, style, floor, grid, mini, showZones, selected = -1, bad, onSelect, onPreview, onCommit }: PlanProps) {
  const svg = useRef<SVGSVGElement>(null);
  const latest = useRef(P);
  latest.current = P;
  const drag = useRef<{ i: number; dx: number; dy: number; moved: boolean; before: Placement[] } | null>(null);
  const { W, H } = C, M = mini ? 14 : 46, fs = Math.max(W, H) / 34;

  const toSvg = (e: RPointerEvent) => {
    const el = svg.current!, pt = el.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(el.getScreenCTM()!.inverse());
  };

  const interactive = !mini && !!P && !!onPreview;
  const down = (e: RPointerEvent<SVGSVGElement>) => {
    if (!interactive || !P) return;
    // Prefer a standing piece over a rug beneath it.
    const hits = document.elementsFromPoint(e.clientX, e.clientY).map(el => el.closest('[data-i]')).filter(Boolean) as Element[];
    const g = hits.find(h => !h.classList.contains('flat')) ?? hits[0];
    if (!g || !svg.current!.contains(g)) { onSelect?.(-1); return; }
    const i = +g.getAttribute('data-i')!, q = toSvg(e), p = P[i];
    drag.current = { i, dx: q.x - p.x, dy: q.y - p.y, moved: false, before: P };
    svg.current!.setPointerCapture(e.pointerId);
    onSelect?.(i);
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current, cur = latest.current;
    if (!d || !cur) return;
    const q = toSvg(e), p = cur[d.i];
    if (!d.moved && Math.hypot(q.x - d.dx - p.x, q.y - d.dy - p.y) < 3) return;
    d.moved = true;
    const next = cur.slice();
    next[d.i] = freePlace(C.its[d.i], q.x - d.dx, q.y - d.dy, p.r, C);
    onPreview!(next);
  };
  const up = () => {
    const d = drag.current, cur = latest.current;
    drag.current = null;
    if (!d?.moved || !cur) return;
    const it = C.its[d.i], next = cur.slice();
    if (it.wall) next[d.i] = snapNearest(it, next[d.i], C);
    onCommit?.(next, d.before);
  };

  const wallRect = (s: number, a: number, b: number, d0: number, d1: number): Rect => {
    const p = wallPoint(s, a, d0, W, H), q = wallPoint(s, b, d1, W, H);
    return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
  };

  const fl: ReactNode[] = [];
  if (!mini) {
    if (floor === 'planks') for (let y = 18, row = 0; y < H; y += 18, row++) {
      fl.push(<line key={`p${y}`} className="plank" x1={0} x2={W} y1={y} y2={y} />);
      for (let x = (row * 67) % 120 + 30; x < W; x += 120) fl.push(<line key={`j${y}-${x}`} className="plank" x1={x} x2={x} y1={y - 18} y2={y} />);
    }
    if (floor === 'tile') {
      for (let y = 40; y < H; y += 40) fl.push(<line key={`ty${y}`} className="plank" x1={0} x2={W} y1={y} y2={y} />);
      for (let x = 40; x < W; x += 40) fl.push(<line key={`tx${x}`} className="plank" x1={x} x2={x} y1={0} y2={H} />);
    }
    if (floor === 'checker') for (let y = 0; y < H; y += 40) for (let x = (y / 40) % 2 ? 40 : 0; x < W; x += 80)
      fl.push(<rect key={`c${x}-${y}`} className="check" x={x} y={y} width={Math.min(40, W - x)} height={Math.min(40, H - y)} />);
    if (grid) {
      const step = C.unit === 'in' ? 30.48 : 50;
      for (let x = step; x < W; x += step) fl.push(<line key={`gx${x}`} className="grid" x1={x} x2={x} y1={0} y2={H} />);
      for (let y = step; y < H; y += step) fl.push(<line key={`gy${y}`} className="grid" x1={0} x2={W} y1={y} y2={y} />);
    }
  }

  // Rugs first so everything stands on them.
  const order = P ? P.map((_, i) => i).sort((a, b) => +!!C.its[b].flat - +!!C.its[a].flat) : [];

  return (
    <svg ref={svg} className={mini ? 'mini' : 'plan'} viewBox={`${-M} ${-M} ${W + 2 * M} ${H + 2 * M}`}
      xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Floor plan"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <Sheen />
      <rect className="wall" x={-8} y={-8} width={W + 16} height={H + 16} rx={2} />
      <rect className="floor" width={W} height={H} />
      {fl}
      {C.wins.map((w, k) => (
        <g key={`w${k}`}>
          <Box box={wallRect(w.wall, w.off, w.off + w.w, -8, 0)} className="win" />
          <Line a={wallPoint(w.wall, w.off, -4, W, H)} b={wallPoint(w.wall, w.off + w.w, -4, W, H)} className="winl" />
        </g>
      ))}
      {C.doors.map((d, k) => {
        const h = wallPoint(d.wall, d.off, 0, W, H), l = wallPoint(d.wall, d.off, d.w, W, H), e = wallPoint(d.wall, d.off + d.w, 0, W, H);
        const sweep = (l[0] - h[0]) * (e[1] - h[1]) - (l[1] - h[1]) * (e[0] - h[0]) > 0 ? 1 : 0;
        return (
          <g key={`d${k}`}>
            <Box box={wallRect(d.wall, d.off, d.off + d.w, -9, 0)} className="door" />
            <path className="arc" d={`M${l[0]} ${l[1]}A${d.w} ${d.w} 0 0 ${sweep} ${e[0]} ${e[1]}`} />
            <Line a={h} b={l} className="leaf" />
          </g>
        );
      })}
      {P && showZones && P.map((p, i) => zones(C.its[i], p).map(([z], k) => <Box key={`z${i}-${k}`} box={z} className="zone" />))}
      {P && order.map(i => (
        <Piece key={C.its[i].id} it={C.its[i]} p={P[i]} i={i} big={!mini} fs={fs} unit={C.unit} style={style}
          cls={'it' + (bad?.has(i) ? ' bad' : '') + (selected === i ? ' sel' : '')} />
      ))}
      {!mini && <>
        <text className="dim" x={W / 2} y={-20} fontSize={fs * 0.9}>{fmt(W, C.unit)}</text>
        <text className="dim" x={-20} y={H / 2} fontSize={fs * 0.9} transform={`rotate(-90 -20 ${H / 2})`}>{fmt(H, C.unit)}</text>
      </>}
    </svg>
  );
}
