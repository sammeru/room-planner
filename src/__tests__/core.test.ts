import { describe, expect, it } from 'vitest';
import { CATALOG, KINDS, ROOM_TYPES, catalogCount, fitOpenings, makeItem, preset } from '../catalog';
import { freePlace, makeCtx, rectOf, snap, snapNearest, xf } from '../geometry';
import { anneal, layoutDistance, pickDiverse } from '../optimizer';
import { guessKind, parseDims } from '../parseDims';
import { explain } from '../scoring';
import { fmt } from '../units';

describe('geometry', () => {
  it('turns item-local points so the front faces the right way', () => {
    // Front of the piece is local +y; check each rotation sends it the expected way.
    const front = (r: number) => xf({ x: 0, y: 0, r, s: -1 }, 0, 1).map(v => v + 0); // + 0 drops -0
    expect([0, 1, 2, 3].map(front)).toEqual([[0, 1], [-1, 0], [0, -1], [1, 0]]);
  });

  it('snaps a piece flat against each wall and keeps it inside', () => {
    const p = preset('bed'), C = makeCtx(p), bed = p.items[0]; // 140 x 200, room 380 x 420
    expect(rectOf(bed, snap(bed, 0, 0, C))).toEqual([0, 0, 140, 200]);
    expect(rectOf(bed, snap(bed, 1, 1000, C))).toEqual([180, 280, 380, 420]);
    expect(rectOf(bed, snap(bed, 3, 210, C))).toEqual([0, 140, 200, 280]);
    expect(snapNearest(bed, freePlace(bed, 370, 200, 1, C), C).s).toBe(1);
  });
});

describe('scoring', () => {
  it('flags overlapping pieces as a hard clash', () => {
    const p = preset('bed'), C = makeCtx(p);
    const P = p.items.map(it => snap(it, 0, 190, C)); // everything stacked on one spot
    const E = explain(P, C);
    expect(E.hard).toBeGreaterThan(0);
    expect(E.bad.size).toBeGreaterThan(1);
    expect(E.notes.some(([g, t]) => !g && t.includes('overlaps'))).toBe(true);
  });

  it('flags a tall piece covering a window', () => {
    const p = preset('bed');
    p.items = [makeItem(p, 'Wardrobe', 'wardrobe', 100, 60)];
    const C = makeCtx(p);
    const E = explain([snap(p.items[0], 0, 190, C)], C); // window spans 120-260 on the top wall
    expect(E.notes.some(([, t]) => t.includes('covers a window'))).toBe(true);
  });
});

describe('optimizer', () => {
  it('finds clash-free layouts for each preset', () => {
    for (const name of ROOM_TYPES.filter(t => t.items.length).map(t => t.id)) {
      const C = makeCtx(preset(name));
      const runs = Array.from({ length: 6 }, () => anneal(C, 2500));
      const best = pickDiverse(runs, 1)[0];
      expect(explain(best.P, C).hard, name).toBe(0);
    }
  }, 60000);

  it('keeps picked layouts apart from each other', () => {
    const C = makeCtx(preset('bed'));
    const picks = pickDiverse(Array.from({ length: 8 }, () => anneal(C, 600)), 6, 35);
    for (let a = 0; a < picks.length; a++) for (let b = a + 1; b < picks.length; b++)
      expect(layoutDistance(picks[a].P, picks[b].P)).toBeGreaterThan(35);
  });
});

describe('parseDims', () => {
  it.each([
    ['Width: 140 cm\nLength: 209 cm\nHeight: 100 cm', { w: 140, d: 209 }],
    ['Bookcase 80x28x202 cm', { w: 80, d: 28 }],
    ['Width: 55 1/8 "  Depth: 23 5/8 "', { w: 140, d: 60 }],
    ['1200 x 600 mm', { w: 120, d: 60 }],
    ['Width 140,5 cm, depth 60 cm', { w: 141, d: 60 }],
  ])('reads %j', (text, want) => expect(parseDims(text)).toEqual(want));

  it('returns null when there is no size', () => expect(parseDims('A lovely oak chair')).toBeNull());
  it('guesses the kind of piece', () => {
    expect(guessKind('MALM Bed frame, white')).toBe('bed');
    expect(guessKind('Bedside table')).toBe('nightstand');
  });
});

describe('units', () => {
  it('formats lengths', () => {
    expect(fmt(45, 'cm')).toBe('45 cm');
    expect(fmt(160, 'cm')).toBe('1.6 m');
    expect(fmt(160, 'in')).toBe('5′ 3″');
  });
});

describe('catalogue', () => {
  it('has lots of uniquely named pieces with sane sizes and known kinds', () => {
    const names = CATALOG.flatMap(([, l]) => l.map(e => e[0]));
    expect(catalogCount).toBeGreaterThan(200);
    expect(new Set(names).size).toBe(names.length);
    for (const [, l] of CATALOG) for (const [n, k, w, d] of l) {
      expect(KINDS[k], n).toBeDefined();
      expect(w, n).toBeGreaterThan(0);
      expect(d, n).toBeGreaterThan(0);
    }
  });

  it('builds every room type from catalogue entries', () => {
    for (const t of ROOM_TYPES) expect(preset(t.id).items.map(i => i.name), t.id).toEqual(t.items);
  });

  it('keeps doors and windows on their walls when a room shrinks', () => {
    const p = fitOpenings({ ...preset('living'), room: { W: 200, H: 250 } });
    for (const o of [...p.doors, ...p.windows]) expect(o.off + o.w).toBeLessThanOrEqual(o.wall % 2 ? 250 : 200);
  });
});

describe('rugs', () => {
  it('may lie under furniture without counting as a clash', () => {
    const p = preset('empty');
    p.items = [makeItem(p, 'Rug', 'rug', 200, 300), makeItem(p, 'Coffee table', 'coffee', 110, 60)];
    const C = makeCtx(p);
    const E = explain([freePlace(p.items[0], 200, 225, 0, C), freePlace(p.items[1], 200, 225, 0, C)], C);
    expect(E.hard).toBe(0);
    expect(E.notes.some(([g, t]) => g && t.includes('anchors the room'))).toBe(true);
  });
});
