import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CATALOG, fromEntry } from '../catalog';
import { PALETTES } from '../settings';
import { ROT, buildPiece } from '../three/furniture3d';

describe('3D furniture', () => {
  const pal = PALETTES[0].mat;

  it('builds a model for every catalogue piece, standing on the floor', () => {
    const p = { nid: 1 }, wrong: string[] = [];
    for (const [, entries] of CATALOG) for (const e of entries) {
      const it = fromEntry(p, e), g = buildPiece(it, { x: 0, y: 0, r: 0 }, pal);
      const box = new THREE.Box3().setFromObject(g, true);
      // Nothing empty, nothing sunk into the floor, nothing poking through the ceiling.
      if (!g.children.length || box.isEmpty()) wrong.push(`${it.name}: empty`);
      else if (box.min.y < -1.5) wrong.push(`${it.name}: ${box.min.y.toFixed(1)} cm below the floor`);
      else if (box.max.y > 250) wrong.push(`${it.name}: ${box.max.y.toFixed(1)} cm tall`);
    }
    expect(wrong).toEqual([]);
  });

  it('turns pieces to face the same way as the plan', () => {
    // The plan's front directions: down, left, up, right (x, y on the plan = x, z in 3D).
    const front = [[0, 1], [-1, 0], [0, -1], [1, 0]];
    ROT.forEach((a, r) => {
      const v = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      expect([Math.round(v.x) + 0, Math.round(v.z) + 0]).toEqual(front[r]);
    });
  });

  it('draws the same piece the same way every time', () => {
    const it = fromEntry({ nid: 3 }, ['Bookcase', 'bookshelf', 80, 30]);
    const count = () => buildPiece(it, { x: 0, y: 0, r: 0 }, pal).children.length;
    expect(count()).toBe(count());
  });
});
