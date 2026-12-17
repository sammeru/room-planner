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
    it.round ? add(<Oval key={key++} box={r} className="b" fill={fill} />) : box(r, 'b', { rx: 4, fill, ...extra });

  switch (k.look) {
    case 'rug':
      add(it.round ? <Oval key={key++} box={r} className="rug" fill={fill} /> : <Box key={key++} box={r} className="rug" rx={3} fill={fill} />);
      add(it.round
        ? <Oval key={key++} box={[r[0] + 8, r[1] + 8, r[2] - 8, r[3] - 8]} className="rugb" />
        : <Box key={key++} box={[r[0] + 8, r[1] + 8, r[2] - 8, r[3] - 8]} className="rugb" />);
      break;
    case 'plant': {
      const rad = Math.min(it.w, it.d) / 2;
      if (!it.round) { body(); for (let j = 1; j <= 3; j++) { const c = xf(p, -w + (j * it.w) / 4, 0); add(<circle key={key++} cx={c[0]} cy={c[1]} r={Math.min(d * 0.7, 14)} className="foliage" />); } break; }
      add(<circle key={key++} className="b" cx={p.x} cy={p.y} r={rad} fill={fill} />);
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * Math.PI * 2;
        add(<circle key={key++} cx={p.x + Math.cos(a) * rad * 0.45} cy={p.y + Math.sin(a) * rad * 0.45} r={rad * 0.38} className="foliage" />);
      }
      break;
    }
    case 'lamp': {
      const rad = Math.min(it.w, it.d) / 2;
      add(<circle key={key++} className="b" cx={p.x} cy={p.y} r={rad} fill={fill} />);
      add(<circle key={key++} cx={p.x} cy={p.y} r={rad / 2.5} fill="#fff" />);
      break;
    }
    case 'bed': case 'bunk': {
      body();
      if (!it.round) box(lr(p, -w + 3, w - 3, -d + 48, d - 3), 'duv');
      const pw = it.w >= 120 ? [[-w + 8, -4], [4, w - 8]] : [[-w + 8, w - 8]];
      for (const [a, b] of pw) box(lr(p, a, b, -d + 8, -d + 38), 'pil', { rx: 6 });
      if (k.look === 'bunk') { box(lr(p, -w + 3, w - 3, -d + 3, d - 3), 'dash'); line(xf(p, w - 6, -d + 50), xf(p, w - 6, d - 10), 'ln thick'); }
      break;
    }
    case 'crib':
      body();
      for (let x = -w + 8; x < w - 4; x += 8) line(xf(p, x, -d + 3), xf(p, x, -d + 9));
      for (let x = -w + 8; x < w - 4; x += 8) line(xf(p, x, d - 9), xf(p, x, d - 3));
      box(lr(p, -w + 10, w - 10, -d + 12, d - 12), 'duv', { rx: 4 });
      break;
    case 'sofa': case 'armchair': {
      body();
      if (it.round) { add(<Oval key={key++} box={[r[0] + 10, r[1] + 10, r[2] - 10, r[3] - 10]} className="dk" />); break; }
      const a = k.look === 'sofa' ? 18 : 14;
      box(lr(p, -w, w, -d, -d + 22), 'dk'); box(lr(p, -w, -w + a, -d, d), 'dk'); box(lr(p, w - a, w, -d, d), 'dk');
      if (k.look === 'sofa') { const n = Math.max(2, Math.round((it.w - 36) / 70)); for (let j = 1; j < n; j++) { const x = -w + a + (j * (it.w - 2 * a)) / n; line(xf(p, x, -d + 24), xf(p, x, d - 4)); } }
      break;
    }
    case 'chair':
      body();
      if (it.round) add(<Oval key={key++} box={[r[0] + it.w * 0.18, r[1] + it.d * 0.18, r[2] - it.w * 0.18, r[3] - it.d * 0.18]} className="dk" />);
      else box(lr(p, -w, w, -d, -d + Math.min(16, it.d * 0.22)), 'dk');
      break;
    case 'cushion':
      body({ rx: Math.min(it.w, it.d) / 3 });
      if (!it.round) box(lr(p, -w + 6, w - 6, -d + 6, d - 6), 'dk', { rx: Math.min(it.w, it.d) / 4 });
      break;
    case 'bench':
      body();
      for (let x = -w + 20; x < w - 5; x += 20) line(xf(p, x, -d + 4), xf(p, x, d - 4));
      break;
    case 'desk':
      body();
      add(<Box key={key++} box={lr(p, -24, 24, d + 10, d + 52)} className="chair" rx={9} />);
      break;
    case 'table': {
      if (it.round) {
        const n = Math.max(2, Math.min(10, Math.round((Math.PI * (it.w + it.d)) / 2 / 65)));
        for (let j = 0; j < n; j++) {
          const a = (j / n) * Math.PI * 2, cx = p.x + Math.cos(a) * (r[2] - r[0]) / 2 * 1 + Math.cos(a) * 22, cy = p.y + Math.sin(a) * (r[3] - r[1]) / 2 + Math.sin(a) * 22;
          add(<rect key={key++} className="chair" x={cx - 18} y={cy - 18} width={36} height={36} rx={9} transform={`rotate(${(a * 180) / Math.PI + 90} ${cx} ${cy})`} />);
        }
        body();
        break;
      }
      const nc = Math.max(1, Math.floor(it.w / 60)), ends = it.w >= 150 && it.d >= 80;
      for (let j = 0; j < nc; j++) {
        const x = -w + ((j + 0.5) * it.w) / nc;
        box(lr(p, x - 20, x + 20, -d - 36, -d - 4), 'chair', { rx: 7 });
        box(lr(p, x - 20, x + 20, d + 4, d + 36), 'chair', { rx: 7 });
      }
      if (ends) { box(lr(p, -w - 36, -w - 4, -20, 20), 'chair', { rx: 7 }); box(lr(p, w + 4, w + 36, -20, 20), 'chair', { rx: 7 }); }
      body();
      break;
    }
    case 'game':
      body();
      if (it.round) { add(<Oval key={key++} box={[r[0] + 10, r[1] + 10, r[2] - 10, r[3] - 10]} className="felt" />); break; }
      box(lr(p, -w + 9, w - 9, -d + 9, d - 9), 'felt', { rx: 3 });
      if (/pool|snooker/i.test(it.name)) for (const [x, y] of [[-w + 9, -d + 9], [0, -d + 7], [w - 9, -d + 9], [-w + 9, d - 9], [0, d - 7], [w - 9, d - 9]]) {
        const c = xf(p, x, y); add(<circle key={key++} cx={c[0]} cy={c[1]} r={5} className="pocket" />);
      } else if (/ping|table tennis/i.test(it.name)) line(xf(p, 0, -d + 4), xf(p, 0, d - 4), 'net');
      break;
    case 'piano':
      body();
      box(lr(p, -w + 6, w - 6, d - 18, d - 4), 'keys');
      for (let x = -w + 12; x < w - 8; x += 9) line(xf(p, x, d - 18), xf(p, x, d - 10), 'ln dark');
      if (it.d > 100) add(<Box key={key++} box={lr(p, -30, 30, d + 6, d + 40)} className="chair" rx={5} />);
      break;
    case 'tv':
      body();
      box(lr(p, -w + 12, w - 12, -4, 2), 'dk');
      break;
    case 'doors': {
      body();
      const nd = Math.max(2, Math.round(it.w / 50));
      for (let j = 1; j < nd; j++) line(xf(p, -w + (j * it.w) / nd, -d + 4), xf(p, -w + (j * it.w) / nd, d - 4));
      break;
    }
    case 'shelf':
      body();
      for (let x = -w + 4; x <= w - 4; x += Math.max(18, it.w / 5)) line(xf(p, x, -d + 3), xf(p, x, d - 3));
      line(xf(p, -w + 3, d - 5), xf(p, w - 3, d - 5));
      break;
    case 'drawers':
      body();
      line(xf(p, -w + 3, d - 5), xf(p, w - 3, d - 5));
      line(xf(p, -6, d - 9), xf(p, 6, d - 9), 'ln dark');
      break;
    case 'equipment':
      body();
      if (it.round) add(<Oval key={key++} box={[r[0] + it.w * 0.3, r[1] + it.d * 0.3, r[2] - it.w * 0.3, r[3] - it.d * 0.3]} className="dk" />);
      else box(lr(p, -w + 8, w - 8, -d + 8, d - 8), 'dash', { rx: 3 });
      break;
    case 'appliance':
      body();
      box(lr(p, -w + 5, w - 5, -d + 5, d - 5), 'ln-box', { rx: 3 });
      break;
    case 'bath':
      body();
      if (it.round) add(<Oval key={key++} box={[r[0] + 14, r[1] + 14, r[2] - 14, r[3] - 14]} className="basin" />);
      else box(lr(p, -w + 8, w - 8, -d + 8, d - 8), 'basin', { rx: Math.min(it.w, it.d) / 3 });
      break;
    default:
      body();
      if (it.wall) line(xf(p, -w + 3, d - 5), xf(p, w - 3, d - 5));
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

/** A single piece on its own, for catalogue cards. */
export function PieceThumb({ it, style }: { it: Item; style: PieceStyle }) {
  const pad = it.kind === 'dining' || it.kind === 'desk' || it.kind === 'game' || it.kind === 'piano' ? 56 : 10;
  const W = it.w + 2 * pad, H = it.d + 2 * pad;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="thumb" aria-hidden="true">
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
