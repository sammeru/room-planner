import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { KINDS, type Material } from '../catalog';
import type { Item } from '../types';

/**
 * Builds 3D models of furniture from simple shapes. Units are centimetres,
 * y is up. Each piece is built around its own centre on the floor, with its
 * width along x and its front facing +z, then turned to its placement.
 */

export type Palette = Record<Material, string>;

/** Placement rotation (front faces down, left, up, right on the plan) to a turn about y. */
export const ROT = [0, -Math.PI / 2, Math.PI, Math.PI / 2];

/** Small seeded random numbers, so a piece looks the same every time it is drawn. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

const mix = (a: THREE.ColorRepresentation, b: THREE.ColorRepresentation, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const darker = (c: THREE.ColorRepresentation, t = 0.3) => mix(c, '#000000', t);
const lighter = (c: THREE.ColorRepresentation, t = 0.3) => mix(c, '#ffffff', t);

const BOOKS = ['#8c2f39', '#2f4858', '#c9a227', '#33658a', '#6b4e71', '#e07a5f', '#3d405b', '#81b29a', '#f2cc8f', '#5b8e7d', '#bc4b51', '#f4f1de'];
const LEAVES = ['#3f7d3a', '#4f8f45', '#2f6b34', '#5e9b4c', '#356f3f'];

/** Material and shape helpers that add meshes to one group. */
class Kit {
  readonly g = new THREE.Group();
  private cache = new Map<string, THREE.MeshStandardMaterial>();
  constructor(readonly pal: Palette) {}

  mat(color: THREE.ColorRepresentation, rough = 0.8, metal = 0, emissive?: THREE.ColorRepresentation, glow = 0): THREE.MeshStandardMaterial {
    const c = new THREE.Color(color), key = `${c.getHexString()}|${rough}|${metal}|${emissive ?? ''}|${glow}`;
    let m = this.cache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
      if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = glow; }
      this.cache.set(key, m);
    }
    return m;
  }

  // Shared finishes, from the furniture colour palette.
  get fabric() { return this.mat(this.pal.fabric, 0.95); }
  get fabricDk() { return this.mat(darker(this.pal.fabric, 0.18), 0.95); }
  get wood() { return this.mat(this.pal.wood, 0.55); }
  get woodDk() { return this.mat(darker(this.pal.wood, 0.45), 0.5); }
  get linen() { return this.mat('#f7f4ee', 0.95); }
  get metal() { return this.mat(this.pal.metal, 0.35, 0.6); }
  get iron() { return this.mat('#2a2b2f', 0.45, 0.5); }
  get black() { return this.mat('#151518', 0.25, 0.2); }
  get white() { return this.mat(this.pal.white, 0.35); }
  get ceramic() { return this.mat('#fbfbfa', 0.15, 0.05); }
  get neutral() { return this.mat(this.pal.neutral, 0.7); }
  get soft() { return this.mat(this.pal.soft, 1); }
  get felt() { return this.mat(this.pal.felt, 1); }
  get glass() {
    const k = 'glass';
    let m = this.cache.get(k);
    if (!m) { m = new THREE.MeshStandardMaterial({ color: '#cfe6ee', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 }); this.cache.set(k, m); }
    return m;
  }

  private put(geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.g) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** A box standing on y (its bottom), centred on x and z. r rounds its edges. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, r = 0, parent?: THREE.Object3D) {
    w = Math.max(w, 0.2); h = Math.max(h, 0.2); d = Math.max(d, 0.2);
    const rr = Math.min(r, w / 2 - 0.05, h / 2 - 0.05, d / 2 - 0.05);
    const geo = rr > 0.3 ? new RoundedBoxGeometry(w, h, d, 3, rr) : new THREE.BoxGeometry(w, h, d);
    return this.put(geo, m, x, y + h / 2, z, parent);
  }

  /** A cylinder standing on y. */
  cyl(rTop: number, rBot: number, h: number, x: number, y: number, z: number, m: THREE.Material, seg = 28, parent?: THREE.Object3D) {
    return this.put(new THREE.CylinderGeometry(rTop, rBot, h, seg), m, x, y + h / 2, z, parent);
  }

  /** A cylinder lying on its side, centred at x, y, z, its axis along x or z. */
  axle(r: number, len: number, x: number, y: number, z: number, m: THREE.Material, axis: 'x' | 'z', seg = 28) {
    const mesh = this.put(new THREE.CylinderGeometry(r, r, len, seg), m, x, y, z);
    if (axis === 'x') mesh.rotation.z = Math.PI / 2; else mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  /** An ellipsoid centred at x, y, z. */
  blob(rx: number, ry: number, rz: number, x: number, y: number, z: number, m: THREE.Material, parent?: THREE.Object3D) {
    const mesh = this.put(new THREE.SphereGeometry(1, 24, 16), m, x, y, z, parent);
    mesh.scale.set(rx, ry, rz);
    return mesh;
  }

  /** A rod from one point to another. */
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, parent?: THREE.Object3D) {
    const len = a.distanceTo(b), mesh = this.put(new THREE.CylinderGeometry(r, r, len, 10), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, parent);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return mesh;
  }

  /** Four legs under a w × d top, inset from its edges. */
  legs(w: number, d: number, h: number, inset: number, size: number, m: THREE.Material, round = false, y = 0) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (w / 2 - inset), z = sz * (d / 2 - inset);
      if (round) this.cyl(size / 2, size / 2.6, h, x, y, z, m, 12); else this.box(size, h, size, x, y, z, m);
    }
  }
}

// ---------------------------------------------------------------- pieces

type Build = (k: Kit, it: Item, rand: () => number) => void;

function bed(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2, name = it.name;
  if (it.round) {
    const R = Math.min(W, D) / 2;
    k.cyl(R, R, 28, 0, 0, 0, k.fabricDk, 48);
    k.cyl(R - 3, R - 3, 22, 0, 26, 0, k.linen, 48);
    k.cyl(R - 1, R - 1, 6, 0, 44, R * 0.15, k.fabric, 48).scale.set(1, 1, 0.85);
    for (const x of [-R * 0.3, R * 0.3]) k.box(R * 0.45, 12, 34, x, 48, -R * 0.55, k.linen, 6);
    return;
  }
  const low = /tatami|platform|futon/i.test(name), kid = /toddler|kids|car bed/i.test(name);
  const base = low ? 16 : kid ? 22 : 30, frame = /upholster/i.test(name) ? k.fabricDk : k.wood;
  if (/tatami/i.test(name)) k.box(W, 14, D, 0, 0, 0, k.mat('#d8c99a', 0.9), 1);
  else {
    if (!low) k.legs(W, D, 8, 6, 6, k.woodDk);
    k.box(W, low ? base : base - 8, D, 0, low ? 0 : 8, 0, frame, 2.5);
  }
  if (/car bed/i.test(name)) {
    k.box(W + 4, 42, D * 0.25, 0, 0, hd - D * 0.125, k.mat('#d6453d', 0.4), 10);
    k.box(W + 4, 55, D * 0.18, 0, 0, -hd + D * 0.09, k.mat('#d6453d', 0.4), 10);
    for (const z of [-hd + D * 0.25, hd - D * 0.32]) for (const x of [-hw - 2, hw + 2]) k.axle(17, 6, x, 17, z, k.black, 'x');
  }
  const mt = /waterbed/i.test(name) ? 20 : 22, top = base + mt;
  k.box(W - 4, mt, D - 12, 0, base - 2, 3, k.linen, 6);
  // Duvet over the front two thirds, with a folded sheet at its top edge.
  const dz = D * 0.64;
  k.box(W + 2, mt + 6, dz, 0, base - 1, hd - dz / 2 + 1, k.fabric, 5);
  k.box(W + 2.6, mt + 6.6, 14, 0, base - 1.3, hd - dz + 7, k.linen, 5);
  const pillows = W >= 120 ? [[-hw + 6, -3], [3, hw - 6]] : [[-hw + 8, hw - 8]];
  for (const [a, b] of pillows) k.box(b - a, 12, 36, (a + b) / 2, top - 3, -hd + 28, k.linen, 6);
  if (W >= 120) k.box(Math.min(48, W * 0.3), 14, 10, 0, top - 2, -hd + 50, k.soft, 4).rotation.x = -0.35;
  // Headboard.
  if (!/daybed|trundle/i.test(name)) k.box(W, kid ? 70 : 105, 8, 0, 0, -hd + 4, /upholster|platform/i.test(name) ? k.fabricDk : frame, 3);
  else { k.box(8, 75, D, -hw + 4, 0, 0, k.wood, 3); k.box(8, 75, D, hw - 4, 0, 0, k.wood, 3); k.box(W, 75, 6, 0, 0, -hd + 3, k.wood, 2); }
  if (/four-poster/i.test(name)) {
    for (const x of [-hw + 4, hw - 4]) for (const z of [-hd + 4, hd - 4]) k.box(7, 205, 7, x, 0, z, k.woodDk, 1.5);
    for (const z of [-hd + 4, hd - 4]) k.box(W, 6, 6, 0, 200, z, k.woodDk);
    for (const x of [-hw + 4, hw - 4]) k.box(6, 6, D, x, 200, 0, k.woodDk);
  }
}

function bunk(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2, loft = /loft/i.test(it.name), triple = /triple/i.test(it.name);
  const levels = loft ? [150] : triple ? [18, 88, 158] : [20, 125];
  const top = levels[levels.length - 1] + 45;
  for (const x of [-hw + 3, hw - 3]) for (const z of [-hd + 3, hd - 3]) k.box(6, top, 6, x, 0, z, k.wood, 1);
  for (const y of levels) {
    k.box(W, 8, D, 0, y, 0, k.wood, 1);
    k.box(W - 8, 16, D - 8, 0, y + 8, 0, k.linen, 5);
    k.box(W - 6, 18, D * 0.6, 0, y + 8, hd - D * 0.3, k.fabric, 5);
    k.box(W - 24, 10, 32, 0, y + 22, -hd + 22, k.linen, 5);
  }
  const up = levels.slice(1).length ? levels.slice(1) : levels;
  for (const y of up) {
    k.box(W, 4, 4, 0, y + 30, -hd + 2, k.wood);
    k.box(4, 4, D, -hw + 2, y + 30, 0, k.wood);
    k.box(4, 4, D * 0.6, hw - 2, y + 30, -hd + D * 0.3, k.wood);
  }
  // Ladder at the front right corner.
  const lx = hw - 22, lz = hd + 3;
  for (const x of [lx - 16, lx + 16]) k.box(4, top - 10, 4, x, 0, lz, k.woodDk);
  for (let y = 25; y < top - 20; y += 28) k.box(32, 3, 3, lx, y, lz, k.woodDk);
  if (loft) {
    k.box(W - 14, 3, D * 0.45, 0, 72, -hd + D * 0.25, k.wood);
    k.box(W - 14, 72, 3, 0, 0, -hd + 6, k.woodDk);
  }
}

function crib(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2;
  for (const x of [-hw + 3, hw - 3]) for (const z of [-hd + 3, hd - 3]) k.box(5, 92, 5, x, 0, z, k.white, 1);
  k.box(W - 6, 6, D - 6, 0, 30, 0, k.white);
  k.box(W - 10, 10, D - 10, 0, 36, 0, k.linen, 4);
  k.box(W * 0.5, 6, D * 0.6, W * 0.15, 46, 0, k.soft, 3);
  for (const z of [-hd + 3, hd - 3]) {
    k.box(W, 4, 4, 0, 88, z, k.white, 1);
    for (let x = -hw + 9; x < hw - 6; x += 8) k.box(2.4, 52, 2.4, x, 36, z, k.white);
  }
  for (const x of [-hw + 3, hw - 3]) {
    k.box(4, 4, D, x, 88, 0, k.white, 1);
    for (let z = -hd + 9; z < hd - 6; z += 8) k.box(2.4, 52, 2.4, x, 36, z, k.white);
  }
}

/** Cabinets with drawers (and the odd special case that shares the kind). */
function drawers(k: Kit, it: Item) {
  const W = it.w, D = it.d, hd = D / 2, name = it.name;
  if (/fireplace|stove/i.test(name)) {
    const H = /stove/i.test(name) ? 75 : 100;
    const body = /stove/i.test(name) ? k.iron : k.white;
    k.box(W, H, D, 0, 0, 0, body, 2);
    k.box(W * 0.62, H * 0.42, 1, 0, H * 0.2, hd, k.black);
    k.box(W * 0.5, H * 0.16, 1.2, 0, H * 0.24, hd + 0.2, k.mat('#ff8a3d', 0.6, 0, '#ff6a00', 1.4));
    if (/stove/i.test(name)) k.cyl(7, 7, 120, 0, H, -hd + 12, k.iron, 16);
    return;
  }
  if (/aquarium|fish tank|terrarium|vivarium/i.test(name)) {
    const base = 75, tank = 50;
    k.box(W, base, D, 0, 0, 0, k.woodDk, 1.5);
    k.box(W, tank, D, 0, base, 0, k.glass);
    const fill = /terrarium|vivarium/i.test(name) ? k.mat('#7b6a4f', 1) : k.mat('#5fb3d4', 0.1, 0, '#2a8fbf', 0.35);
    k.box(W - 2, /terrarium|vivarium/i.test(name) ? 10 : tank - 8, D - 2, 0, base + 1, 0, fill);
    k.box(W, 3, D, 0, base + tank, 0, k.black);
    return;
  }
  if (/hutch/i.test(name) && /rabbit/i.test(name)) {
    k.legs(W, D, 25, 4, 5, k.woodDk);
    k.box(W, 60, D, 0, 25, 0, k.wood, 1.5);
    k.box(W * 0.6, 50, 1, -W * 0.18, 30, D / 2, k.mat('#8b8f94', 0.6, 0.5));
    return;
  }
  const tall = /tallboy|filing|hall tree|buffet|hutch/i.test(name), low = /console table|toy chest|shoe/i.test(name);
  const H = tall ? 130 : /console table/i.test(name) ? 78 : low ? 55 : it.kind === 'nightstand' ? 55 : 82;
  if (/console table/i.test(name)) {
    k.legs(W, D, H - 4, 3, 4, k.woodDk);
    k.box(W, 4, D, 0, H - 4, 0, k.wood, 1);
    k.box(W - 8, 2, D - 8, 0, 18, 0, k.wood);
    k.box(18, 26, 12, -W * 0.25, H, 0, k.mat('#cfd8d5', 0.2));
    return;
  }
  const leg = 10;
  k.legs(W, D, leg, 5, 4, k.woodDk, true);
  k.box(W, H - leg, D, 0, leg, 0, k.wood, 1.5);
  const cols = W > 115 ? 2 : 1, rows = H < 65 ? 2 : H < 100 ? 3 : 5, cw = W / cols, rh = (H - leg - 4) / rows;
  const front = k.mat(lighter(k.pal.wood, 0.12), 0.5);
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const x = -W / 2 + cw * (c + 0.5), y = leg + 2 + r * rh;
    k.box(cw - 2.4, rh - 2, 1.6, x, y + 1, hd, front, 0.6);
    k.box(Math.min(26, cw * 0.28), 1.6, 2, x, y + rh * 0.55, hd + 1.4, k.metal);
  }
  if (/record player/i.test(name)) { k.box(40, 10, 32, -W * 0.2, H, 0, k.black, 1); k.cyl(15, 15, 1.5, -W * 0.2, H + 10, 0, k.iron); }
  else if (it.kind === 'nightstand') { k.cyl(6, 8, 4, -W * 0.2, H, -2, k.iron, 16); k.cyl(1, 1, 28, -W * 0.2, H + 4, -2, k.iron, 8); k.cyl(8, 12, 16, -W * 0.2, H + 30, -2, k.mat(k.pal.light, 0.9, 0, k.pal.light, 0.5), 24); }
  else if (H < 100 && W >= 70) { k.box(22, 5, 16, W * 0.25, H, 0, k.mat(BOOKS[1], 0.8)); k.cyl(5, 6, 24, -W * 0.28, H, 0, k.ceramic, 16); }
}

function wardrobe(k: Kit, it: Item) {
  const W = it.w, D = it.d, hd = D / 2, H = 205;
  k.box(W, 8, D - 4, 0, 0, -2, k.woodDk);
  k.box(W, H - 8, D, 0, 8, 0, k.wood, 1.5);
  const n = Math.max(2, Math.round(W / 50)), dw = W / n, front = k.mat(lighter(k.pal.wood, 0.1), 0.5);
  for (let j = 0; j < n; j++) {
    const x = -W / 2 + dw * (j + 0.5);
    k.box(dw - 1.2, H - 14, 1.6, x, 11, hd, j === n - 1 && n > 2 ? k.mat('#eef4f7', 0.04, 0.85) : front, 0.5);
    const side = j % 2 ? -1 : 1;
    k.box(1.6, 32, 2.4, x + side * (dw / 2 - 5), 95, hd + 1.6, k.metal);
  }
}

function shelf(k: Kit, it: Item, rand: () => number) {
  const W = it.w, D = it.d, hw = W / 2, name = it.name;
  const H = /kids/i.test(name) ? 110 : /cube/i.test(name) ? 147 : /tall|china|curio|display/i.test(name) ? 200 : /ladder/i.test(name) ? 180 : 175;
  const glass = /display|curio|china|barrister/i.test(name), wood = k.wood, t = 2.2;
  k.box(W, H, 1, 0, 0, -D / 2 + 0.5, k.mat(darker(k.pal.wood, 0.15), 0.6));
  for (const x of [-hw + t / 2, hw - t / 2]) k.box(t, H, D, x, 0, 0, wood);
  k.box(W, t, D, 0, H - t, 0, wood); k.box(W, 6, D, 0, 0, 0, wood);
  const cube = /cube/i.test(name), gap = cube ? (H - 6) / 4 : 36;
  const levels: number[] = [];
  for (let y = 6; y + gap <= H - t + 1; y += gap) levels.push(y);
  for (const y of levels.slice(1)) k.box(W - 2 * t, t, D - 1, 0, y, 0.5, wood);
  if (cube) for (let j = 1; j < 4; j++) k.box(t, H - 8, D - 1, -hw + (W * j) / 4, 6, 0.5, wood);
  if (glass) {
    k.box(W - 2, H - 8, 0.8, 0, 6, D / 2 - 0.4, k.glass);
    for (const y of levels) for (let x = -hw + 12; x < hw - 10; x += 18) k.cyl(4, 3, 14 + rand() * 8, x, y + t, 0, k.ceramic, 14);
    return;
  }
  // Books, with a few gaps and the odd box or plant.
  for (const y of levels) {
    let x = -hw + t + 1;
    const maxH = Math.min(gap - 6, 30);
    const end = hw - t - 1;
    while (x < end - 2) {
      const r = rand();
      if (r < 0.08 && end - x > 14) { k.box(12, maxH * 0.6, D - 8, x + 6, y + t, 0, k.mat(BOOKS[Math.floor(rand() * BOOKS.length)], 0.8), 1); x += 14; continue; }
      if (r < 0.14) { x += 6 + rand() * 8; continue; }
      const bw = 2 + rand() * 3, bh = maxH * (0.65 + rand() * 0.35);
      if (x + bw > end) break;
      k.box(bw, bh, D - 6 - rand() * 4, x + bw / 2, y + t, 1, k.mat(BOOKS[Math.floor(rand() * BOOKS.length)], 0.85));
      x += bw + 0.2;
    }
  }
}

function desk(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2;
  k.box(W, 3, D, 0, 72, 0, k.wood, 1);
  for (const x of [-hw + 4, hw - 4]) for (const z of [-hd + 4, hd - 4]) k.box(3.5, 72, 3.5, x, 0, z, k.iron);
  if (W >= 100) {
    k.box(18, 1.5, 14, 0, 75, -hd + 14, k.iron, 0.5);
    k.box(4, 20, 3, 0, 75, -hd + 12, k.iron);
    k.box(Math.min(62, W * 0.5), 36, 2.5, 0, 88, -hd + 15, k.black, 1);
    k.box(44, 1.6, 14, 0, 75, -hd + D * 0.55, k.mat('#e6e6e6', 0.6), 0.5);
  } else {
    k.box(32, 1.6, 22, 0, 75, 0, k.metal, 0.5);
  }
  k.cyl(6, 8, 3, hw - 14, 75, -hd + 12, k.iron, 16);
  k.cyl(1, 1, 30, hw - 14, 78, -hd + 12, k.iron, 8);
  k.cyl(5, 9, 12, hw - 14, 102, -hd + 12, k.mat(k.pal.light, 0.9, 0, k.pal.light, 0.5), 20);
  officeChair(k, 0, hd + 31);
}

/** An office chair at x, z, facing -z. */
function officeChair(k: Kit, x: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  k.g.add(g);
  for (let j = 0; j < 5; j++) {
    const a = (j / 5) * Math.PI * 2;
    k.rod(new THREE.Vector3(0, 6, 0), new THREE.Vector3(Math.cos(a) * 28, 4, Math.sin(a) * 28), 1.6, k.iron, g);
    k.blob(2.6, 2.6, 2.6, Math.cos(a) * 28, 2.6, Math.sin(a) * 28, k.black, g);
  }
  k.cyl(2.5, 2.5, 38, 0, 6, 0, k.iron, 12, g);
  k.box(48, 8, 46, 0, 42, 0, k.fabricDk, 4, g);
  k.box(46, 50, 7, 0, 52, 21, k.fabricDk, 4, g).rotation.x = 0.08;
}

function sofa(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2, name = it.name, isSofa = KINDS[it.kind].look === 'sofa';
  if (it.round) {
    const R = Math.min(W, D) / 2;
    if (/egg/i.test(name)) {
      k.cyl(R * 0.4, R * 0.5, 4, 0, 0, 0, k.iron);
      k.cyl(2, 2, 18, 0, 4, 0, k.iron);
      const shell = k.blob(R, 70, R, 0, 70, 0, k.white);
      shell.scale.set(R, 60, R);
      k.blob(R * 0.75, 12, R * 0.6, 0, 44, R * 0.15, k.fabric);
      return;
    }
    k.cyl(R, R * 0.9, 40, 0, 0, 0, k.fabricDk, 40);
    k.cyl(R - 6, R - 6, 10, 0, 38, 0, k.fabric, 40);
    const back = new THREE.Mesh(new THREE.TorusGeometry(R - 10, 10, 12, 32, Math.PI), k.fabricDk);
    back.rotation.x = Math.PI / 2; back.rotation.z = Math.PI; back.position.set(0, 58, 0); back.castShadow = true;
    k.g.add(back);
    return;
  }
  const chaise = /chaise|fainting|lounger/i.test(name);
  const legH = /futon/i.test(name) ? 4 : 10, arm = isSofa ? 18 : 14, back = /futon|settee/i.test(name) ? 20 : 22;
  const armH = /chesterfield/i.test(name) ? 72 : 60, backH = /wingback/i.test(name) ? 112 : /chesterfield/i.test(name) ? 72 : 82;
  k.legs(W, D, legH, 6, 5, k.woodDk, true);
  k.box(W, 24, D, 0, legH, 0, k.fabricDk, 4);
  const noArms = chaise || /futon|bean|lounger/i.test(name);
  if (!noArms) for (const s of [-1, 1]) k.box(arm, armH - legH, D, s * (hw - arm / 2), legH, 0, k.fabricDk, /chesterfield|club|camelback/i.test(name) ? 9 : 6);
  k.box(W, backH - legH, back, 0, legH, -hd + back / 2, k.fabricDk, 6);
  const inner = noArms ? W : W - 2 * arm, n = isSofa ? Math.max(1, Math.round((W - 36) / 70)) : 1, cw = inner / n;
  const seatY = legH + 22, seatD = D - back - 2;
  for (let j = 0; j < n; j++) {
    const x = -inner / 2 + cw * (j + 0.5);
    k.box(cw - 1.5, 14, seatD, x, seatY, -hd + back + seatD / 2 + 1, k.fabric, 6);
    if (!chaise) k.box(cw - 3, Math.min(42, backH - seatY - 8), 15, x, seatY + 12, -hd + back + 6, k.fabric, 7).rotation.x = -0.12;
  }
  if (isSofa && W >= 150) for (const s of [-1, 1]) {
    const p = k.box(38, 38, 12, s * (inner / 2 - 22), seatY + 12, -hd + back + 16, k.soft, 6);
    p.rotation.set(-0.2, s * 0.25, s * 0.12);
  }
  if (/glider|ottoman/i.test(name) && D > 110) k.box(W - 10, 38, 40, 0, 0, hd - 22, k.fabricDk, 8);
}

function chair(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2, name = it.name;
  if (/bean/i.test(name)) { k.blob(hw, 34, hd, 0, 34, 0, k.fabric); k.blob(hw * 0.75, 30, hd * 0.4, 0, 52, -hd * 0.45, k.fabric); return; }
  if (/hanging/i.test(name)) {
    const R = Math.min(W, D) / 2;
    k.cyl(R * 0.45, R * 0.5, 4, 0, 0, 0, k.iron);
    k.rod(new THREE.Vector3(0, 4, -R * 0.35), new THREE.Vector3(0, 195, -R * 0.35), 2.5, k.iron);
    k.rod(new THREE.Vector3(0, 195, -R * 0.35), new THREE.Vector3(0, 190, 0), 2.5, k.iron);
    k.rod(new THREE.Vector3(0, 190, 0), new THREE.Vector3(0, 120, 0), 0.8, k.iron);
    k.blob(R * 0.55, 45, R * 0.5, 0, 80, 0, k.mat('#d8c4a0', 0.95));
    k.blob(R * 0.45, 10, R * 0.4, 0, 50, 4, k.fabric);
    return;
  }
  if (/papasan/i.test(name)) {
    const R = Math.min(W, D) / 2;
    k.cyl(R * 0.5, R * 0.55, 30, 0, 0, 0, k.mat('#c69c6d', 0.9));
    const bowl = k.blob(R, R * 0.35, R, 0, 42, 0, k.fabric); bowl.rotation.x = -0.3;
    return;
  }
  if (/lounger|adirondack/i.test(name)) {
    k.legs(W, D, 25, 4, 4, k.woodDk);
    k.box(W, 6, D * 0.65, 0, 25, hd - D * 0.32, k.wood, 1);
    k.box(W, 6, D * 0.4, 0, 38, -hd + D * 0.2, k.wood, 1).rotation.x = 0.6;
    return;
  }
  if (it.round) {
    const R = Math.min(W, D) / 2;
    k.cyl(R * 0.55, R * 0.6, 4, 0, 0, 0, k.iron);
    k.cyl(3, 3, 38, 0, 4, 0, k.iron, 12);
    k.cyl(R, R * 0.95, 12, 0, 40, 0, k.fabric, 32);
    return;
  }
  if (/gaming/i.test(name)) { officeChair(k, 0, 0); k.g.children[k.g.children.length - 1].rotation.y = Math.PI; return; }
  const seat = 44, rock = /rocking/i.test(name);
  if (rock) for (const s of [-1, 1]) {
    // A curved runner: an arc of a large ring, turned to run front to back.
    const runner = new THREE.Mesh(new THREE.TorusGeometry(D * 0.9, 1.8, 8, 24, 0.9), k.woodDk);
    runner.position.set(s * (hw - 4), D * 0.9 + 1.8, 0);
    runner.rotation.set(0, Math.PI / 2, -Math.PI / 2 - 0.45);
    runner.castShadow = true; k.g.add(runner);
  }
  k.legs(W - 4, D - 4, seat - (rock ? 6 : 0), 3, 3.5, k.woodDk, true, rock ? 6 : 0);
  k.box(W - 4, 7, D - 6, 0, seat, 1, k.fabric, 3);
  const barrel = /barrel|accent/i.test(name);
  if (barrel) {
    k.box(W, 40, 10, 0, seat, -hd + 5, k.fabricDk, 5);
    for (const s of [-1, 1]) k.box(10, 24, D - 10, s * (hw - 5), seat, -2, k.fabricDk, 5);
  } else {
    k.box(W - 6, 44, 4, 0, seat + 4, -hd + 3, k.woodDk, 1.5).rotation.x = -0.1;
  }
}

function pouf(k: Kit, it: Item) {
  const W = it.w, D = it.d, name = it.name;
  if (/bar stool/i.test(name)) {
    const R = Math.min(W, D) / 2;
    k.cyl(R * 0.6, R * 0.7, 2, 0, 0, 0, k.iron);
    k.cyl(2.2, 2.2, 70, 0, 2, 0, k.iron, 12);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, 0.9, 8, 24), k.iron);
    ring.rotation.x = Math.PI / 2; ring.position.y = 28; k.g.add(ring);
    k.cyl(R * 0.85, R * 0.8, 6, 0, 72, 0, k.fabricDk, 28);
    return;
  }
  const H = /floor cushion|meditation/i.test(name) ? 14 : /footstool/i.test(name) ? 38 : 42;
  if (it.round || /pouf|meditation/i.test(name)) {
    const R = Math.min(W, D) / 2;
    k.cyl(R, R, H * 0.7, 0, 0, 0, k.fabric, 32);
    k.blob(R, H * 0.3, R, 0, H * 0.7, 0, k.fabric);
    return;
  }
  if (/footstool|ottoman/i.test(name)) k.legs(W, D, 10, 5, 4, k.woodDk, true);
  k.box(W, H - (/footstool|ottoman/i.test(name) ? 10 : 0), D, 0, /footstool|ottoman/i.test(name) ? 10 : 0, 0, k.fabric, Math.min(10, H / 3));
}

function bench(k: Kit, it: Item) {
  const W = it.w, D = it.d;
  const upholstered = it.kind === 'bedbench';
  k.legs(W, D, 38, 4, 4, k.woodDk);
  k.box(W, 5, D, 0, 36, 0, k.wood, 1);
  if (upholstered) k.box(W - 2, 8, D - 2, 0, 41, 0, k.fabric, 4);
  else k.box(W - 10, 2, D - 10, 0, 12, 0, k.wood);
}

/** A dining chair at x, z, turned by a about y (0 faces +z). */
function diningChair(k: Kit, x: number, z: number, a: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = a;
  k.g.add(g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(3, 44, 3, sx * 18, 0, sz * 18, k.woodDk, 0, g);
  k.box(42, 5, 42, 0, 44, 0, k.fabric, 2, g);
  k.box(40, 42, 3.5, 0, 48, -19, k.woodDk, 1.5, g).rotation.x = -0.08;
}

function table(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2;
  if (it.round) {
    const rx = W / 2, rz = D / 2;
    const top = k.cyl(1, 1, 4, 0, 72, 0, k.wood, 48); top.scale.set(rx, 1, rz);
    k.cyl(6, 8, 70, 0, 2, 0, k.woodDk, 20);
    k.cyl(28, 30, 3, 0, 0, 0, k.woodDk, 32);
    const n = Math.max(2, Math.min(10, Math.round((Math.PI * (W + D)) / 2 / 65)));
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2, x = Math.cos(a) * (rx + 22), z = Math.sin(a) * (rz + 22);
      diningChair(k, x, z, Math.atan2(-x, -z));
    }
    k.cyl(6, 5, 22, 0, 76, 0, k.ceramic, 18);
    return;
  }
  k.box(W, 4, D, 0, 72, 0, k.wood, 1);
  k.legs(W, D, 72, 6, 6, k.woodDk);
  const nc = Math.max(1, Math.floor(W / 60)), ends = W >= 150 && D >= 80;
  for (let j = 0; j < nc; j++) {
    const x = -hw + ((j + 0.5) * W) / nc;
    diningChair(k, x, -hd - 20, 0);
    diningChair(k, x, hd + 20, Math.PI);
  }
  if (ends) { diningChair(k, -hw - 20, 0, Math.PI / 2); diningChair(k, hw + 20, 0, -Math.PI / 2); }
  k.box(Math.min(W * 0.5, 90), 0.5, 32, 0, 76, 0, k.mat(lighter(k.pal.soft, 0.3), 1));
  k.cyl(5, 4, 18, 0, 76.5, 0, k.ceramic, 16);
}

/** Coffee tables, side tables, decor and anything else drawn plainly. */
function plain(k: Kit, it: Item, rand: () => number) {
  const W = it.w, D = it.d, name = it.name, R = Math.min(W, D) / 2;
  if (it.kind === 'coffee' || it.kind === 'side') {
    const H = it.kind === 'coffee' ? 42 : /bar cart|tea trolley|kitchen cart|butcher/i.test(name) ? 85 : 55;
    if (/fire pit/i.test(name)) { k.cyl(R, R * 0.9, 30, 0, 0, 0, k.iron, 32); k.blob(R * 0.6, 8, R * 0.6, 0, 30, 0, k.mat('#ff8a3d', 0.6, 0, '#ff5a00', 1.5)); return; }
    if (/trunk/i.test(name)) { k.box(W, H, D, 0, 0, 0, k.wood, 2); k.box(W + 0.5, 3, D + 0.5, 0, H * 0.6, 0, k.iron); return; }
    if (/globe/i.test(name)) { k.legs(W * 0.8, D * 0.8, 50, 4, 3, k.woodDk); k.blob(R * 0.85, R * 0.85, R * 0.85, 0, 50 + R * 0.6, 0, k.mat('#5b8ea6', 0.6)); return; }
    if (/drum/i.test(name)) { k.cyl(R, R, H - 10, 0, 0, 0, k.fabricDk, 28); return; }
    if (it.round) {
      const top = k.cyl(1, 1, 3, 0, H - 3, 0, k.wood, 40); top.scale.set(W / 2, 1, D / 2);
      if (W >= 70) for (let j = 0; j < 3; j++) { const a = (j / 3) * Math.PI * 2; k.cyl(2, 1.6, H - 3, Math.cos(a) * W * 0.3, 0, Math.sin(a) * D * 0.3, k.woodDk, 10); }
      else { k.cyl(2.5, 2.5, H - 3, 0, 0, 0, k.iron, 12); k.cyl(R * 0.7, R * 0.7, 1.5, 0, 0, 0, k.iron, 24); }
    } else {
      k.box(W, 3.5, D, 0, H - 3.5, 0, k.wood, 1);
      k.legs(W, D, H - 3.5, 4, 4, k.woodDk);
      if (H < 60) k.box(W - 8, 2, D - 8, 0, 12, 0, k.wood);
      if (/cart|trolley/i.test(name)) for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cyl(3, 3, 2, sx * (W / 2 - 4), 0, sz * (D / 2 - 4), k.black, 12);
    }
    if (it.kind === 'coffee') {
      k.box(22, 3, 28, -W * 0.18, H, 0, k.mat(BOOKS[Math.floor(rand() * BOOKS.length)], 0.8));
      k.box(20, 2.5, 26, -W * 0.18, H + 3, 0, k.mat(BOOKS[Math.floor(rand() * BOOKS.length)], 0.8)).rotation.y = 0.2;
      k.cyl(5, 6, 14, W * 0.2, H, 0, k.ceramic, 16);
    }
    return;
  }
  if (it.kind === 'decor') {
    if (/mirror/i.test(name)) { k.box(W, 170, Math.min(D, 4), 0, 0, 0, k.woodDk, 1); k.box(W - 6, 162, 0.6, 0, 4, Math.min(D, 4) / 2, k.mat('#e8f1f4', 0.02, 1)); return; }
    if (/coat stand|valet|umbrella|music stand|guitar stand/i.test(name)) {
      const H = /coat/i.test(name) ? 175 : /valet/i.test(name) ? 110 : /music/i.test(name) ? 120 : 55;
      k.cyl(R * 0.8, R * 0.9, 3, 0, 0, 0, k.woodDk, 24); k.cyl(1.6, 1.6, H, 0, 0, 0, k.woodDk, 10);
      if (/coat/i.test(name)) for (let j = 0; j < 4; j++) { const a = (j / 4) * Math.PI * 2; k.rod(new THREE.Vector3(0, H - 15, 0), new THREE.Vector3(Math.cos(a) * 14, H - 5, Math.sin(a) * 14), 1, k.woodDk); }
      if (/music/i.test(name)) k.box(W * 0.9, 30, 2, 0, H - 10, 0, k.iron).rotation.x = -0.3;
      return;
    }
    if (/cat tree|cat condo/i.test(name)) {
      k.box(W, 4, D, 0, 0, 0, k.mat('#cfc6b8', 1), 1);
      for (const [x, z, h] of [[-W * 0.25, 0, 150], [W * 0.25, -D * 0.2, 100]]) k.cyl(5, 5, h, x, 4, z, k.mat('#c9b48f', 1), 14);
      k.box(W * 0.6, 4, D * 0.7, -W * 0.15, 70, 0, k.mat('#cfc6b8', 1), 2); k.box(W * 0.6, 4, D * 0.8, W * 0.1, 104, -D * 0.1, k.mat('#cfc6b8', 1), 2);
      k.box(W * 0.5, 22, D * 0.6, -W * 0.2, 4, 0, k.mat('#cfc6b8', 1), 4); k.box(W * 0.55, 6, D * 0.6, -W * 0.2, 154, 0, k.mat('#cfc6b8', 1), 3);
      return;
    }
    if (/dog bed/i.test(name)) { k.box(W, 18, D, 0, 0, 0, k.fabricDk, 8); k.box(W - 14, 6, D - 14, 0, 12, 0, k.fabric, 3); return; }
    if (/crate|playpen|ball pit/i.test(name)) {
      const H = /playpen/i.test(name) ? 65 : /ball pit/i.test(name) ? 40 : 65;
      k.box(W, 3, D, 0, 0, 0, k.iron);
      for (const [x, z, w, d] of [[0, -D / 2, W, 1.5], [0, D / 2, W, 1.5], [-W / 2, 0, 1.5, D], [W / 2, 0, 1.5, D]]) k.box(w, H, d, x, 0, z, /ball/i.test(name) ? k.soft : k.glass);
      if (/ball/i.test(name)) for (let j = 0; j < 40; j++) k.blob(4, 4, 4, (rand() - 0.5) * (W - 10), 6 + rand() * 20, (rand() - 0.5) * (D - 10), k.mat(BOOKS[j % BOOKS.length], 0.4));
      return;
    }
    if (/tent/i.test(name)) { const c = new THREE.Mesh(new THREE.ConeGeometry(R, 150, 4), k.mat('#f2e8d5', 1)); c.position.y = 75; c.rotation.y = Math.PI / 4; c.castShadow = true; k.g.add(c); return; }
    if (/divider/i.test(name)) { const n = 3; for (let j = 0; j < n; j++) k.box(W / n - 1, 170, 3, -W / 2 + (W / n) * (j + 0.5), 0, (j % 2 ? 1 : -1) * D * 0.3, k.mat('#efe6d6', 0.9), 1).rotation.y = (j % 2 ? -1 : 1) * 0.4; return; }
    if (/clock/i.test(name)) { k.box(W, 200, D, 0, 0, 0, k.woodDk, 2); k.axle(W * 0.35, 1, 0, 160, D / 2, k.ceramic, 'z'); return; }
    if (/vase|plant stand|plinth/i.test(name)) {
      const H = /plinth/i.test(name) ? 100 : /plant stand/i.test(name) ? 70 : 0;
      if (H) k.box(W * 0.8, H, D * 0.8, 0, 0, 0, k.white, 1);
      k.cyl(R * 0.6, R * 0.8, /vase/i.test(name) ? 70 : 30, 0, H, 0, k.ceramic, 20);
      return;
    }
    if (/amp/i.test(name)) { k.box(W, 50, D, 0, 0, 0, k.black, 2); k.box(W - 6, 34, 0.5, 0, 4, D / 2, k.mat('#3a3a3a', 1)); return; }
    if (/telescope/i.test(name)) {
      for (let j = 0; j < 3; j++) { const a = (j / 3) * Math.PI * 2; k.rod(new THREE.Vector3(Math.cos(a) * R * 0.8, 0, Math.sin(a) * R * 0.8), new THREE.Vector3(0, 110, 0), 1.4, k.iron); }
      k.rod(new THREE.Vector3(-30, 100, 10), new THREE.Vector3(40, 140, -10), 7, k.white);
      return;
    }
    if (/bass|guitar/i.test(name)) { k.blob(W * 0.3, 45, D * 0.2, 0, 60, 0, k.mat('#8a4a22', 0.4)); k.box(5, 80, 3, 0, 95, 0, k.black); return; }
    k.box(W, 85, D, 0, 0, 0, k.neutral, 3);
    return;
  }
  if (/pod|booth/i.test(name)) {
    k.box(W, 220, D, 0, 0, 0, k.mat('#e8e6e1', 0.6), 4);
    k.box(W * 0.7, 190, 1, 0, 10, D / 2, k.glass);
    return;
  }
  if (/dartboard/i.test(name)) { k.axle(23, 4, 0, 160, 0, k.black, 'z'); return; }
  k.box(W, it.tall ? 190 : 80, D, 0, 0, 0, k.neutral, 3);
}

function lamp(k: Kit, it: Item) {
  const R = Math.min(it.w, it.d) / 2, name = it.name;
  const shadeMat = k.mat(k.pal.light, 0.9, 0, k.pal.light, 0.65);
  if (/heater/i.test(name)) { k.cyl(R * 0.7, R * 0.8, 4, 0, 0, 0, k.iron); k.cyl(3, 3, 200, 0, 4, 0, k.iron, 10); k.cyl(R, R * 0.4, 14, 0, 200, 0, k.metal, 24); return; }
  if (/salt/i.test(name)) { k.cyl(R * 0.6, R * 0.7, 50, 0, 0, 0, k.woodDk); k.blob(R * 0.55, 20, R * 0.5, 0, 66, 0, k.mat('#f4a46a', 0.7, 0, '#ff8a3d', 0.8)); return; }
  if (/lantern/i.test(name)) { k.cyl(R * 0.4, R * 0.45, 3, 0, 0, 0, k.iron); k.cyl(1, 1, 30, 0, 3, 0, k.iron, 8); k.blob(R * 0.9, 55, R * 0.9, 0, 90, 0, k.mat('#fff6df', 1, 0, '#ffe8b0', 0.8)); return; }
  if (/tripod/i.test(name)) {
    for (let j = 0; j < 3; j++) { const a = (j / 3) * Math.PI * 2 + 0.5; k.rod(new THREE.Vector3(Math.cos(a) * R * 0.85, 0, Math.sin(a) * R * 0.85), new THREE.Vector3(0, 125, 0), 1.3, k.woodDk); }
    k.cyl(R * 0.6, R * 0.75, 32, 0, 122, 0, shadeMat, 28);
    return;
  }
  if (/arc/i.test(name)) {
    k.box(R * 1.3, 5, R * 1.3, 0, 0, 0, k.mat('#e9e6df', 0.4), 1);
    const pts: THREE.Vector3[] = [];
    // Up from the base, then arching forward over a seat.
    for (let j = 0; j <= 12; j++) { const a = (j / 12) * Math.PI * 0.75; pts.push(new THREE.Vector3(0, 5 + Math.sin(a) * 175, (1 - Math.cos(a)) * 80)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 1.2, 8), k.metal); tube.castShadow = true; k.g.add(tube);
    const end = pts[pts.length - 1];
    k.blob(20, 12, 20, end.x, end.y - 8, end.z + 8, shadeMat).scale.set(20, 11, 20);
    return;
  }
  const H = /reading/i.test(name) ? 135 : /torchiere/i.test(name) ? 180 : 160;
  k.cyl(R * 0.55, R * 0.65, 3, 0, 0, 0, k.iron, 24);
  k.cyl(1.2, 1.2, H - 25, 0, 3, 0, k.iron, 10);
  if (/torchiere/i.test(name)) k.cyl(R * 0.9, R * 0.3, 12, 0, H - 12, 0, shadeMat, 28);
  else {
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.8, 30, 28, 1, true), shadeMat);
    (shade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    shade.position.y = H - 15; shade.castShadow = true; k.g.add(shade);
  }
}

function plant(k: Kit, it: Item, rand: () => number) {
  const name = it.name;
  const leafMats = LEAVES.map(c => k.mat(c, 0.75));
  const leaf = (base: THREE.Vector3, dir: THREE.Vector3, len: number, wide: number) => {
    const m = k.blob(wide, 0.8, len / 2, 0, 0, 0, leafMats[Math.floor(rand() * leafMats.length)]);
    m.position.copy(base).addScaledVector(dir, len * 0.5);
    m.lookAt(base.clone().addScaledVector(dir, len * 2));
  };
  const cluster = (cx: number, cz: number, potR: number, potH: number, height: number, n: number, opts: { trunk?: number; spiky?: boolean; tiny?: boolean } = {}) => {
    const pot = /bonsai/i.test(name) ? k.mat('#3b4a5a', 0.4) : rand() < 0.5 ? k.mat('#c9774f', 0.85) : k.ceramic;
    k.cyl(potR, potR * 0.78, potH, cx, 0, cz, pot, 24);
    k.cyl(potR * 0.92, potR * 0.92, 1, cx, potH - 2, cz, k.mat('#4a3626', 1), 24);
    const base = new THREE.Vector3(cx, potH, cz);
    if (opts.trunk) {
      k.cyl(1.4, 2, opts.trunk, cx, potH - 1, cz, k.mat('#6b4f36', 0.9), 10);
      for (let j = 0; j < n; j++) {
        const a = rand() * Math.PI * 2, y = potH + opts.trunk * (0.45 + rand() * 0.6);
        const dir = new THREE.Vector3(Math.cos(a), 0.2 + rand() * 0.8, Math.sin(a)).normalize();
        leaf(new THREE.Vector3(cx, y, cz), dir, height * 0.18 + rand() * 6, opts.tiny ? 2 : height * 0.06 + 3);
      }
      return;
    }
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + rand() * 0.6, up = opts.spiky ? 0.85 + rand() * 0.15 : 0.35 + rand() * 0.55;
      const dir = new THREE.Vector3(Math.cos(a) * (1 - up), up, Math.sin(a) * (1 - up)).normalize();
      leaf(base, dir, height * (0.65 + rand() * 0.35), opts.spiky ? 2.5 : height * 0.16 + 2);
    }
  };
  if (!it.round && it.w > it.d * 1.5) {
    const W = it.w, D = it.d;
    k.box(W, 32, D, 0, 0, 0, k.mat('#8a8f87', 0.9), 2);
    k.box(W - 4, 1, D - 4, 0, 30, 0, k.mat('#4a3626', 1));
    for (let x = -W / 2 + 16; x < W / 2 - 10; x += 22) {
      const base = new THREE.Vector3(x, 31, 0);
      for (let j = 0; j < 6; j++) { const a = rand() * Math.PI * 2; leaf(base, new THREE.Vector3(Math.cos(a) * 0.5, 0.8, Math.sin(a) * 0.5).normalize(), 28 + rand() * 12, 6); }
    }
    return;
  }
  const R = Math.min(it.w, it.d) / 2;
  if (/cactus/i.test(name)) {
    k.cyl(R * 0.7, R * 0.55, 18, 0, 0, 0, k.mat('#c9774f', 0.85), 20);
    const g = k.mat('#4f8a4a', 0.7);
    k.cyl(R * 0.35, R * 0.4, 70, 0, 16, 0, g, 12);
    k.blob(R * 0.35, R * 0.35, R * 0.35, 0, 86, 0, g);
    k.cyl(R * 0.18, R * 0.2, 20, R * 0.4, 50, 0, g, 10);
    return;
  }
  if (/bonsai/i.test(name)) {
    k.box(R * 1.6, 70, R * 1.6, 0, 0, 0, k.woodDk, 1);
    k.box(R * 1.3, 8, R, 0, 70, 0, k.mat('#3b4a5a', 0.4), 1);
    k.cyl(1.5, 3, 18, 0, 78, 0, k.mat('#6b4f36', 0.9), 8);
    for (let j = 0; j < 5; j++) k.blob(8, 4, 8, (rand() - 0.5) * 20, 94 + rand() * 6, (rand() - 0.5) * 12, leafMats[j % leafMats.length]);
    return;
  }
  const big = /large|fig|monstera|olive|bird of paradise/i.test(name) || R >= 30;
  const potR = Math.max(10, R * 0.55), potH = Math.max(18, potR * 1.4);
  if (/fig|olive/i.test(name)) cluster(0, 0, potR, potH, 90, /olive/i.test(name) ? 70 : 28, { trunk: 110, tiny: /olive/i.test(name) });
  else if (/bird of paradise/i.test(name)) cluster(0, 0, potR, potH, 120, 10, { spiky: true });
  else cluster(0, 0, potR, potH, big ? 85 : R * 1.6, big ? 14 : 9);
}

function rug(k: Kit, it: Item) {
  const W = it.w, D = it.d, base = k.soft, band = k.mat(darker(k.pal.soft, 0.18), 1), inner = k.mat(lighter(k.pal.soft, 0.15), 1);
  if (it.round) {
    const s = (m: THREE.Material, h: number, inset: number) => { const c = k.cyl(1, 1, h, 0, 0, 0, m, 64); c.scale.set(W / 2 - inset, 1, D / 2 - inset); c.castShadow = false; };
    s(base, 0.8, 0); s(band, 1, 8); s(inner, 1.2, 12);
    return;
  }
  const flat = (w: number, d: number, h: number, m: THREE.Material) => { k.box(w, h, d, 0, 0, 0, m).castShadow = false; };
  flat(W, D, 0.8, base); flat(W - 16, D - 16, 1, band); flat(W - 24, D - 24, 1.2, inner);
  flat(W * 0.3, D * 0.3, 1.4, band);
  for (const s of [-1, 1]) for (let x = -W / 2 + 3; x < W / 2 - 2; x += 3) k.box(1, 0.5, 5, x, 0, s * (D / 2 + 2.5), k.linen).castShadow = false;
}

function piano(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2, name = it.name, gloss = k.mat('#141416', 0.18, 0.15);
  const keys = (y: number, z: number, kw: number) => {
    k.box(kw, 2.4, 15, 0, y, z, k.mat('#fbfaf6', 0.3));
    const n = Math.floor(kw / 2.35), pat = [1, 1, 0, 1, 1, 1, 0];
    for (let j = 0; j < n - 1; j++) if (pat[j % 7]) k.box(1.2, 1.4, 9, -kw / 2 + (j + 1) * 2.35, y + 2.4, z - 3, k.black);
  };
  if (/grand|harpsichord/i.test(name)) {
    const s = new THREE.Shape();
    // Outline seen from above (shape y = -z): keyboard edge at the front, curved tail at the back.
    s.moveTo(-hw, -(hd - 18)); s.lineTo(hw, -(hd - 18)); s.lineTo(hw, -(hd - D * 0.45));
    s.bezierCurveTo(hw, -(-hd + D * 0.25), -hw * 0.1, -(-hd + D * 0.2), -hw * 0.25, hd); s.lineTo(-hw, hd); s.closePath();
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 30, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 2 }), gloss);
    body.rotation.x = -Math.PI / 2; body.position.y = 62; body.castShadow = true; k.g.add(body);
    for (const [x, z] of [[-hw + 10, hd - 22], [hw - 10, hd - 22], [-hw * 0.2, -hd + 20]]) k.box(8, 62, 8, x, 0, z, gloss, 1);
    k.box(W - 10, 6, 18, 0, 64, hd - 9, gloss, 1);
    keys(70, hd - 10, W - 14);
    k.box(W * 0.5, 30, 1.5, 0, 92, hd - 26, gloss).rotation.x = -0.3;
    if (D > 100) { k.legs(60, 34, 46, 3, 4, gloss); k.box(60, 5, 34, 0, 46, hd + 23, k.black, 2); k.g.children.slice(-5, -1).forEach(m => m.position.z += hd + 23); }
    return;
  }
  if (/digital/i.test(name)) {
    for (const s of [-1, 1]) k.box(4, 74, D, s * (hw - 2), 0, 0, gloss);
    k.box(W, 10, D, 0, 70, 0, gloss, 1);
    keys(80, hd - 9, W - 10);
    k.box(W - 8, 40, 3, 0, 0, -hd + 6, gloss);
    return;
  }
  if (/organ/i.test(name)) { k.box(W, 110, D * 0.6, 0, 0, -hd + D * 0.3, k.woodDk, 2); keys(72, hd - D * 0.4 + 2, W - 20); keys(82, hd - D * 0.4 - 10, W - 20); return; }
  k.box(W, 125, D * 0.55, 0, 0, -hd + D * 0.275, gloss, 1.5);
  k.box(W, 10, D * 0.45, 0, 64, hd - D * 0.225, gloss, 1);
  for (const s of [-1, 1]) k.box(6, 64, 8, s * (hw - 6), 0, hd - 6, gloss);
  keys(74, hd - 9, W - 14);
  k.box(W - 20, 22, 2, 0, 86, -hd + D * 0.55 + 1, gloss).rotation.x = -0.2;
}

function equipment(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2, name = it.name, dark = k.mat('#2e3034', 0.5, 0.3), accent = k.metal;
  if (/treadmill/i.test(name)) {
    k.box(W, 18, D, 0, 0, 0, dark, 3);
    k.box(W - 14, 1, D - 30, 0, 18, 8, k.mat('#1b1c1e', 0.95));
    for (const s of [-1, 1]) k.box(5, 110, 6, s * (hw - 4), 18, -hd + 14, dark, 1);
    k.box(W, 18, 22, 0, 120, -hd + 16, dark, 3).rotation.x = 0.4;
    if (/desk/i.test(name)) k.box(W + 20, 3, 55, 0, 110, -hd + 20, k.wood, 1);
    return;
  }
  if (/bike|elliptical/i.test(name)) {
    k.box(W * 0.8, 6, D * 0.85, 0, 0, 0, dark, 2);
    k.axle(22, 8, 0, 25, hd - 30, accent, 'x');
    k.rod(new THREE.Vector3(0, 6, -hd + 25), new THREE.Vector3(0, 88, -hd + 30), 3, dark);
    k.rod(new THREE.Vector3(0, 6, hd - 20), new THREE.Vector3(0, 105, hd - 30), 3, dark);
    k.box(26, 6, 30, 0, 88, -hd + 30, k.black, 3);
    k.box(46, 4, 4, 0, 105, hd - 30, dark);
    return;
  }
  if (/rowing/i.test(name)) {
    k.box(14, 6, D - 20, 0, 20, 0, accent, 2);
    k.box(6, 20, 6, 0, 0, -hd + 20, dark); k.box(30, 4, 8, 0, 0, hd - 18, dark);
    k.axle(26, 14, 0, 27, hd - 22, dark, 'x');
    k.box(28, 6, 30, 0, 26, -hd * 0.2, k.black, 3);
    return;
  }
  if (/power rack|cable/i.test(name)) {
    for (const x of [-hw + 4, hw - 4]) for (const z of [-hd + 4, hd - 4]) k.box(7, 215, 7, x, 0, z, dark);
    for (const z of [-hd + 4, hd - 4]) k.box(W, 7, 7, 0, 208, z, dark);
    for (const x of [-hw + 4, hw - 4]) k.box(7, 7, D, x, 208, 0, dark);
    k.axle(1.5, W + 40, 0, 140, 0, accent, 'x', 10);
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) k.axle(22 - j * 4, 4, s * (hw + 10 + j * 5), 140, 0, k.black, 'x');
    return;
  }
  if (/weight bench|massage/i.test(name)) {
    k.legs(W, D, /massage/i.test(name) ? 70 : 38, 6, 5, dark);
    k.box(W, 10, D, 0, /massage/i.test(name) ? 70 : 38, 0, k.black, 4);
    return;
  }
  if (/yoga/i.test(name)) { k.box(W, 0.8, D, 0, 0, 0, k.mat('#7fb2a3', 1), 0.3); return; }
  if (/drum/i.test(name)) {
    k.axle(28, 40, 0, 28, -hd + 40, k.mat('#a8322d', 0.3), 'z');
    for (const [x, z, r, h] of [[-hw + 35, 0, 18, 55], [hw - 35, 0, 22, 45], [-20, -hd + 30, 14, 70], [20, -hd + 30, 14, 70]]) k.cyl(r, r, 18, x, h, z, k.mat('#a8322d', 0.3), 28);
    for (const [x, z] of [[-hw + 15, -hd + 20], [hw - 15, -hd + 20]]) { k.cyl(1, 1, 100, x, 0, z, accent, 8); k.cyl(22, 22, 0.6, x, 100, z, k.mat('#d4a73a', 0.25, 0.8), 32); }
    k.cyl(18, 18, 50, 0, 0, hd - 25, k.black, 24);
    return;
  }
  if (/hammock/i.test(name)) {
    k.rod(new THREE.Vector3(0, 0, -hd), new THREE.Vector3(0, 130, -hd + 25), 3, k.woodDk);
    k.rod(new THREE.Vector3(0, 0, hd), new THREE.Vector3(0, 130, hd - 25), 3, k.woodDk);
    k.box(10, 4, D, 0, 0, 0, k.woodDk);
    k.blob(W * 0.45, 12, D * 0.32, 0, 60, 0, k.mat('#e9dcc2', 1));
    return;
  }
  if (/easel/i.test(name)) { k.rod(new THREE.Vector3(-25, 0, 10), new THREE.Vector3(0, 170, 0), 2, k.wood); k.rod(new THREE.Vector3(25, 0, 10), new THREE.Vector3(0, 170, 0), 2, k.wood); k.rod(new THREE.Vector3(0, 0, -30), new THREE.Vector3(0, 165, 0), 2, k.wood); k.box(60, 50, 2, 0, 80, 8, k.white); return; }
  if (/whiteboard/i.test(name)) { k.legs(W, D * 0.5, 4, 4, 4, k.black); k.box(W, 90, 3, 0, 80, 0, k.white); for (const s of [-1, 1]) k.box(3, 180, 3, s * (hw - 2), 4, 0, accent); return; }
  if (/harp/i.test(name)) { k.rod(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 170, 0), 4, k.wood); k.rod(new THREE.Vector3(0, 4, hd - 10), new THREE.Vector3(0, 165, -hd + 10), 6, k.wood); k.rod(new THREE.Vector3(0, 170, 0), new THREE.Vector3(0, 160, -hd + 10), 3, k.wood); return; }
  if (/ironing|drying/i.test(name)) { k.box(W, 3, D, 0, 88, 0, /ironing/i.test(name) ? k.mat('#b9cfe0', 1) : k.white, 2); k.rod(new THREE.Vector3(-hw * 0.6, 0, -hd * 0.6), new THREE.Vector3(hw * 0.3, 88, hd * 0.3), 1, accent); k.rod(new THREE.Vector3(hw * 0.6, 0, -hd * 0.6), new THREE.Vector3(-hw * 0.3, 88, hd * 0.3), 1, accent); return; }
  if (/slide/i.test(name)) { k.box(W, 120, 30, 0, 0, -hd + 15, k.mat('#f5b841', 0.5), 4); const sl = k.box(W - 10, 4, D * 0.9, 0, 50, 10, k.mat('#e0523d', 0.4), 2); sl.rotation.x = 0.6; return; }
  if (/racing|sim/i.test(name)) { k.box(W, 8, D, 0, 0, 0, dark, 2); k.box(W * 0.8, 50, 40, 0, 8, hd - 30, k.black, 8); k.box(60, 36, 4, 0, 80, -hd + 10, k.black); k.axle(14, 4, 0, 65, -hd + 40, dark, 'z'); return; }
  k.box(W, 10, D, 0, 0, 0, dark, 2);
  k.box(W * 0.6, 90, D * 0.5, 0, 10, 0, accent, 4);
}

function game(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2, name = it.name;
  if (/foosball/i.test(name)) {
    k.legs(W - 10, D - 10, 60, 4, 8, k.woodDk);
    k.box(W - 30, 28, D, 0, 60, 0, k.woodDk, 2);
    k.box(W - 34, 1, D - 4, 0, 66, 0, k.felt);
    for (let j = 0; j < 8; j++) k.axle(0.8, D + 30, -hw + 22 + (j * (W - 44)) / 7, 80, 0, k.metal, 'z', 8);
    return;
  }
  if (/air hockey/i.test(name)) { k.legs(W, D, 70, 8, 8, k.black); k.box(W, 12, D, 0, 70, 0, k.mat('#2d4f9e', 0.4), 3); k.box(W - 12, 0.6, D - 12, 0, 82, 0, k.white); return; }
  if (/ping|table tennis/i.test(name)) {
    k.legs(W, D, 74, 30, 5, k.iron);
    k.box(W, 2.5, D, 0, 74, 0, k.mat('#2a5c8a', 0.6));
    for (const [x, z, w, d] of [[0, -hd + 1, W, 2], [0, hd - 1, W, 2], [-hw + 1, 0, 2, D], [hw - 1, 0, 2, D], [0, 0, W, 0.6]]) k.box(w, 0.4, d, x, 76.5, z, k.white);
    k.box(0.8, 15, D + 15, 0, 76.5, 0, k.mat('#f0f0f0', 1));
    return;
  }
  const poker = /poker/i.test(name);
  k.legs(W, D, 70, 12, 10, k.woodDk);
  if (poker) {
    const t = k.cyl(1, 1, 8, 0, 70, 0, k.woodDk, 48); t.scale.set(hw, 1, hd);
    const f = k.cyl(1, 1, 1, 0, 78, 0, k.felt, 48); f.scale.set(hw - 12, 1, hd - 12);
    return;
  }
  k.box(W, 12, D, 0, 70, 0, k.woodDk, 3);
  k.box(W - 18, 1, D - 18, 0, 82, 0, k.felt);
  for (const s of [-1, 1]) k.box(W - 18, 4, 9, 0, 82, s * (hd - 4.5), k.mat(darker(k.pal.felt, 0.2), 1));
  for (const s of [-1, 1]) k.box(9, 4, D - 18, s * (hw - 4.5), 82, 0, k.mat(darker(k.pal.felt, 0.2), 1));
  if (/pool|snooker/i.test(name)) {
    for (const [x, z] of [[-hw + 9, -hd + 9], [0, -hd + 7], [hw - 9, -hd + 9], [-hw + 9, hd - 9], [0, hd - 7], [hw - 9, hd - 9]]) k.cyl(5, 5, 1.5, x, 82.2, z, k.black, 16);
    const balls = ['#f4d35e', '#2f4858', '#d1495b', '#6b4e71', '#ee964b', '#1b998b', '#8c2f39', '#151518'];
    let j = 0;
    for (let row = 0; row < 4; row++) for (let c = 0; c <= row; c++) k.blob(2.8, 2.8, 2.8, W * 0.25 + row * 5, 85.8, (c - row / 2) * 5.8, k.mat(balls[j++ % balls.length], 0.2));
    k.blob(2.8, 2.8, 2.8, -W * 0.25, 85.8, 0, k.mat('#fbfaf6', 0.2));
  }
}

function appliance(k: Kit, it: Item) {
  const W = it.w, D = it.d, hd = D / 2, name = it.name, white = k.white;
  const H = /american|fridge freezer|server|sauna/i.test(name) ? (/sauna/i.test(name) ? 195 : 185) : /wine|kegerator/i.test(name) ? 85 : /mini fridge/i.test(name) ? 52 : /arcade|jukebox/i.test(name) ? 170 : /pinball/i.test(name) ? 130 : 85;
  if (/barbecue/i.test(name)) { k.legs(W, D, 80, 6, 4, k.iron); k.box(W, 25, D, 0, 80, 0, k.iron, 6); k.blob(W * 0.35, 18, hd * 0.9, 0, 105, 0, k.black); return; }
  if (/chest freezer/i.test(name)) { k.box(W, H, D, 0, 0, 0, white, 3); k.box(W * 0.3, 2, 3, 0, H - 8, hd + 1, k.metal); return; }
  if (/sauna/i.test(name)) { k.box(W, H, D, 0, 0, 0, k.mat('#c99a63', 0.7), 3); k.box(W * 0.45, H - 30, 1, -W * 0.2, 10, hd, k.glass); return; }
  if (/server/i.test(name)) { k.box(W, H, D, 0, 0, 0, k.black, 1.5); for (let y = 20; y < H - 20; y += 9) k.box(W - 10, 6, 0.5, 0, y, hd, k.mat('#2b2d31', 0.5, 0.3, '#33ff99', y % 27 ? 0 : 0.6)); return; }
  if (/pinball/i.test(name)) {
    k.legs(W, D, 80, 5, 5, k.black);
    const t = k.box(W, 20, D, 0, 80, 0, k.mat('#24304f', 0.4), 2); t.rotation.x = -0.12;
    k.box(W, 70, 14, 0, 95, -hd + 7, k.mat('#24304f', 0.4, 0, '#4a7bd8', 0.2), 2);
    return;
  }
  if (/arcade/i.test(name)) {
    k.box(W, H, D, 0, 0, 0, k.mat('#2a2b3a', 0.5), 2);
    k.box(W - 10, 40, 1, 0, 115, hd - 18, k.mat('#101820', 0.2, 0, '#2b6cff', 0.5)).rotation.x = -0.25;
    k.box(W, 10, 26, 0, 90, hd - 8, k.black, 2);
    k.box(W, 18, 1, 0, H - 22, hd, k.mat('#ffcc00', 0.4, 0, '#ffcc00', 0.6));
    return;
  }
  if (/jukebox/i.test(name)) {
    k.box(W, H - 30, D, 0, 0, 0, k.mat('#7a2e2e', 0.3), 3);
    k.axle(W / 2, D, 0, H - 30, 0, k.mat('#ffcf70', 0.3, 0, '#ffb347', 0.6), 'z');
    return;
  }
  k.box(W, H, D, 0, 0, 0, white, 2.5);
  if (/washing|dryer/i.test(name)) {
    k.box(W - 4, 12, 0.5, 0, H - 14, hd, k.mat('#e8eaed', 0.4));
    k.axle(W * 0.3, 3, 0, H * 0.45, hd + 1, k.metal, 'z');
    k.axle(W * 0.22, 3.5, 0, H * 0.45, hd + 1.2, k.mat('#3b4a5a', 0.05, 0.3), 'z');
    return;
  }
  if (/fridge|freezer|kegerator/i.test(name)) {
    if (/american/i.test(name)) { k.box(1, H - 6, 0.5, 0, 3, hd + 0.3, k.mat('#b7bcc2', 0.4)); for (const s of [-1, 1]) k.box(2, 60, 3, s * 5, H * 0.45, hd + 1.5, k.metal); return; }
    if (/wine/i.test(name)) { k.box(W - 8, H - 12, 0.8, 0, 6, hd + 0.4, k.mat('#2a2f36', 0.05, 0.4)); return; }
    if (H > 100) k.box(W - 1, 1, 0.5, 0, H * 0.38, hd + 0.3, k.mat('#b7bcc2', 0.4));
    k.box(2, Math.min(40, H * 0.3), 3, W / 2 - 6, H * 0.5, hd + 1.5, k.metal);
  }
}

function bath(k: Kit, it: Item) {
  const W = it.w, D = it.d, hw = W / 2, hd = D / 2, name = it.name, por = k.ceramic, water = k.mat('#b7dbe6', 0.05, 0.1);
  if (/hot tub/i.test(name)) { k.box(W, 90, D, 0, 0, 0, k.mat('#6d5544', 0.7), 6); k.box(W - 16, 1, D - 16, 0, 82, 0, k.mat('#4fb6d6', 0.05, 0.1, '#1f8fb8', 0.3)); return; }
  if (/shower/i.test(name)) {
    k.box(W, 5, D, 0, 0, 0, por, 1.5);
    k.box(W, 200, 1, 0, 5, hd - 0.5, k.glass); if (!/walk/i.test(name)) k.box(1, 200, D, hw - 0.5, 5, 0, k.glass);
    k.cyl(1, 1, 30, -hw + 10, 170, -hd + 4, k.metal, 8); k.cyl(8, 8, 1.5, -hw + 10, 198, -hd + 12, k.metal, 20);
    return;
  }
  if (/toilet|bidet/i.test(name)) {
    k.box(W - 4, 40, 18, 0, 38, -hd + 9, por, 4);
    k.cyl(W * 0.35, W * 0.28, 40, 0, 0, hd * 0.15, por, 24).scale.set(1, 1, 1.3);
    k.cyl(W * 0.42, W * 0.42, 3, 0, 40, hd * 0.15, por, 24).scale.set(1, 1, 1.3);
    return;
  }
  if (/vanity|sink/i.test(name)) {
    const ped = /pedestal/i.test(name);
    if (ped) k.cyl(8, 10, 80, 0, 0, -hd * 0.2, por, 20);
    else { k.box(W, 80, D, 0, 0, 0, k.wood, 1.5); for (let x = -hw + W / 4; x < hw; x += W / 2) k.box(W / 2 - 2, 70, 1.4, x, 5, hd, k.mat(lighter(k.pal.wood, 0.1), 0.5), 0.5); }
    k.box(W, 6, D, 0, 80, 0, por, 2);
    const basins = /double/i.test(name) ? [-W * 0.25, W * 0.25] : [0];
    for (const x of basins) { k.cyl(16, 14, 1, x, 85.6, 2, k.mat('#e6ecef', 0.1), 28).scale.set(1, 1, 0.8); k.cyl(1.2, 1.2, 14, x, 86, -hd + 6, k.metal, 8); }
    if (!ped) k.box(Math.min(W - 10, 80 * basins.length), 70, 2, 0, 110, -hd + 1, k.mat('#e8f1f4', 0.02, 1));
    return;
  }
  const corner = /corner/i.test(name), claw = /clawfoot/i.test(name), H = 58;
  if (claw) {
    for (const x of [-hw + 18, hw - 18]) for (const z of [-hd + 14, hd - 14]) k.blob(4, 8, 4, x, 8, z, k.mat('#c7a74a', 0.3, 0.8));
    k.blob(hw, H / 2, hd, 0, H / 2 + 10, 0, por).scale.set(hw, H / 2, hd);
    k.blob(hw - 6, 1, hd - 6, 0, H + 4, 0, water);
  } else {
    k.box(W, H, D, 0, 0, 0, por, corner ? 10 : 6);
    if (corner) k.cyl(W * 0.42, W * 0.42, 1, 0, H - 4, 0, water, 32);
    else k.box(W - 14, 1, D - 14, 0, H - 4, 0, water, 3);
  }
  k.cyl(1.4, 1.4, 16, corner ? 0 : -hw + 8, H, corner ? -hd + 8 : 0, k.metal, 10);
}

function tv(k: Kit, it: Item) {
  const W = it.w, D = it.d, hd = D / 2, name = it.name;
  if (/projector/i.test(name)) { k.box(W, 4, D, 0, 0, 0, k.black); for (const s of [-1, 1]) k.box(4, 200, 4, s * (W / 2 - 4), 0, 0, k.black); k.box(W, W * 0.56, 1, 0, 200 - W * 0.56, 0, k.mat('#f2f2f0', 0.9)); return; }
  const unitH = /stand/i.test(name) ? 0 : /media wall/i.test(name) ? 45 : 48;
  if (unitH) {
    k.legs(W, D, 8, 6, 4, k.woodDk, true);
    k.box(W, unitH - 8, D, 0, 8, 0, k.wood, 1.5);
    const n = Math.max(2, Math.round(W / 60));
    for (let j = 0; j < n; j++) k.box(W / n - 2, unitH - 14, 1.2, -W / 2 + (W / n) * (j + 0.5), 11, hd, k.mat(lighter(k.pal.wood, 0.1), 0.5), 0.5);
  } else {
    for (const s of [-1, 1]) k.box(5, 4, D, s * 30, 0, 0, k.iron, 1);
    k.box(6, 110, 6, 0, 0, -hd + 10, k.iron, 1);
  }
  const tw = Math.min(W - 12, /media wall/i.test(name) ? 165 : 145), th = tw * 0.5625, y = unitH ? unitH + 6 : 70;
  if (unitH) { k.box(30, 2, 18, 0, unitH, -hd * 0.2, k.iron, 0.5); k.box(5, 8, 3, 0, unitH, -hd * 0.2, k.iron); }
  k.box(tw, th, 3, 0, y, -hd * 0.2, k.black, 0.8);
  k.box(tw - 2, th - 2, 0.3, 0, y + 1, -hd * 0.2 + 1.6, k.mat('#1c2533', 0.08, 0.3, '#24395a', 0.25));
  if (/media wall/i.test(name)) for (const s of [-1, 1]) k.box(35, 180, D, s * (W / 2 - 17.5), 0, 0, k.wood, 1.5);
}

const BUILDERS: Record<string, Build> = {
  bed, bunk, crib, drawers, doors: wardrobe, shelf, desk, sofa, armchair: sofa, chair, cushion: pouf, bench,
  table, plain, lamp, plant, rug, piano, equipment, game, appliance, bath, tv,
};

/** A finished 3D piece, already moved and turned to its place in the room. */
export function buildPiece(it: Item, at: { x: number; y: number; r: number }, pal: Palette): THREE.Group {
  const k = new Kit(pal), look = (KINDS[it.kind] ?? KINDS.other).look;
  (BUILDERS[look] ?? plain)(k, it, rng(hash(it.name) ^ (it.id * 2654435761)));
  k.g.position.set(at.x, 0, at.y);
  k.g.rotation.y = ROT[at.r] ?? 0;
  return k.g;
}

/** Frees the GPU memory held by a group of meshes. */
export function disposeTree(o: THREE.Object3D) {
  o.traverse(n => {
    const m = n as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach(x => x.dispose()); else mat?.dispose();
  });
}
