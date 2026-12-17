import { useRef, type PointerEvent as RPointerEvent, type SVGProps } from 'react';
import { KINDS } from '../catalog';
import { freePlace, lr, rectOf, snapNearest, wallPoint, xf, zones } from '../geometry';
import type { Ctx, Item, Placement, Rect } from '../types';
import { fmt } from '../units';

const Box = ({ box: r, ...rest }: { box: Rect } & SVGProps<SVGRectElement>) =>
  <rect x={r[0]} y={r[1]} width={r[2] - r[0]} height={r[3] - r[1]} {...rest} />;

const Line = ({ a, b, ...rest }: { a: [number, number]; b: [number, number] } & SVGProps<SVGLineElement>) =>
  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...rest} />;

interface PieceProps { it: Item; p: Placement; i: number; big: boolean; fs: number; cls: string; unit: Ctx['unit'] }

function Piece({ it, p, i, big, fs, cls, unit }: PieceProps) {
  const k = KINDS[it.kind] ?? KINDS.other, r = rectOf(it, p), w = it.w / 2, d = it.d / 2;
  const parts: React.ReactNode[] = [];
  if (k.round) {
    const rad = Math.min(it.w, it.d) / 2;
    parts.push(<circle key="b" className="b" cx={p.x} cy={p.y} r={rad} fill={k.color} />,
      it.kind === 'plant'
        ? <circle key="c" cx={p.x} cy={p.y} r={rad / 2} fill="#6fae64" />
        : <circle key="c" cx={p.x} cy={p.y} r={rad / 2.5} fill="#fff" />);
  } else {
    parts.push(<Box key="b" box={r} className="b" rx={4} fill={k.color} />);
    if (it.kind === 'bed') {
      parts.push(<Box key="duv" box={lr(p, -w + 3, w - 3, -d + 48, d - 3)} className="duv" />);
      if (it.w >= 120) parts.push(<Box key="p1" box={lr(p, -w + 8, -4, -d + 8, -d + 38)} className="pil" rx={6} />,
        <Box key="p2" box={lr(p, 4, w - 8, -d + 8, -d + 38)} className="pil" rx={6} />);
      else parts.push(<Box key="p1" box={lr(p, -w + 8, w - 8, -d + 8, -d + 38)} className="pil" rx={6} />);
    } else if (it.kind === 'sofa' || it.kind === 'armchair') {
      const a = it.kind === 'sofa' ? 18 : 14;
      parts.push(<Box key="bk" box={lr(p, -w, w, -d, -d + 22)} className="dk" />,
        <Box key="a1" box={lr(p, -w, -w + a, -d, d)} className="dk" />, <Box key="a2" box={lr(p, w - a, w, -d, d)} className="dk" />);
    } else if (it.kind === 'desk') {
      parts.push(<Box key="ch" box={lr(p, -24, 24, d + 10, d + 52)} className="chair" rx={9} />);
    } else if (it.kind === 'dining') {
      const nc = Math.max(1, Math.floor(it.w / 60));
      for (let j = 0; j < nc; j++) {
        const x = -w + ((j + 0.5) * it.w) / nc;
        parts.push(<Box key={`c${j}a`} box={lr(p, x - 20, x + 20, -d - 36, -d - 4)} className="chair" rx={7} />,
          <Box key={`c${j}b`} box={lr(p, x - 20, x + 20, d + 4, d + 36)} className="chair" rx={7} />);
      }
    } else if (it.kind === 'tv') {
      parts.push(<Box key="tv" box={lr(p, -w + 12, w - 12, -4, 2)} className="dk" />);
    } else if (it.kind === 'wardrobe') {
      const nd = Math.max(2, Math.round(it.w / 50));
      for (let j = 1; j < nd; j++) parts.push(<Line key={j} a={xf(p, -w + (j * it.w) / nd, -d + 4)} b={xf(p, -w + (j * it.w) / nd, d - 4)} className="ln" />);
    } else if (it.wall) {
      parts.push(<Line key="f" a={xf(p, -w + 3, d - 5)} b={xf(p, w - 3, d - 5)} className="ln" />);
    }
  }
  if (big && !k.round) {
    const a = r[2] - r[0], b = r[3] - r[1], L = it.name.length * 0.56;
    const vert = b > a && L * fs > a - 8, room = (vert ? b : a) - 8;
    const size = Math.min(fs, room / L, (vert ? a : b) * 0.6);
    const at = it.kind === 'bed' ? xf(p, 0, d * 0.25) : [p.x, p.y];
    if (size >= fs * 0.55) parts.push(
      <text key="t" className="lab" x={at[0]} y={at[1]} fontSize={size.toFixed(1)}
        transform={vert ? `rotate(-90 ${at[0]} ${at[1]})` : undefined}>{it.name}</text>);
  }
  return (
    <g className={cls} data-i={i}>
      <title>{`${it.name} · ${fmt(it.w, unit)} × ${fmt(it.d, unit)}`}</title>
      {parts}
    </g>
  );
}

export interface PlanProps {
  C: Ctx;
  P: Placement[] | null;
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

export function Plan({ C, P, mini, showZones, selected = -1, bad, onSelect, onPreview, onCommit }: PlanProps) {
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
    const g = (e.target as Element).closest('[data-i]');
    if (!g) { onSelect?.(-1); return; }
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

  const planks: React.ReactNode[] = [];
  if (!mini) for (let y = 22; y < H; y += 22) planks.push(<line key={y} className="plank" x1={0} x2={W} y1={y} y2={y} />);

  return (
    <svg ref={svg} className={mini ? 'mini' : 'plan'} viewBox={`${-M} ${-M} ${W + 2 * M} ${H + 2 * M}`}
      xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Floor plan"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <rect className="wall" x={-8} y={-8} width={W + 16} height={H + 16} rx={2} />
      <rect className="floor" width={W} height={H} />
      {planks}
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
      {P && P.map((p, i) => (
        <Piece key={C.its[i].id} it={C.its[i]} p={p} i={i} big={!mini} fs={fs} unit={C.unit}
          cls={'it' + (bad?.has(i) ? ' bad' : '') + (selected === i ? ' sel' : '')} />
      ))}
      {!mini && <>
        <text className="dim" x={W / 2} y={-20} fontSize={fs * 0.9}>{fmt(W, C.unit)}</text>
        <text className="dim" x={-20} y={H / 2} fontSize={fs * 0.9} transform={`rotate(-90 -20 ${H / 2})`}>{fmt(H, C.unit)}</text>
      </>}
    </svg>
  );
}
