import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { rectOf, wallPoint } from '../geometry';
import type { Floor } from '../settings';
import { buildPiece, disposeTree, type Palette } from '../three/furniture3d';
import type { Ctx, Placement } from '../types';

const WALL_H = 250, WALL_T = 12, DOOR_H = 210, SILL = 90, WIN_TOP = 215;

export interface View3DProps {
  C: Ctx;
  P: Placement[] | null;
  palette: Palette;
  floor: Floor;
  accent: string;
  selected?: number;
  bad?: Set<number>;
  onSelect?: (i: number) => void;
}

type Preset = 'corner' | 'top' | 'eye';

/** A floor texture drawn on a canvas: planks, tiles, checkerboard or plain. */
function floorTexture(W: number, H: number, floor: Floor) {
  const ppc = Math.min(4, 2048 / Math.max(W, H)), cv = document.createElement('canvas');
  cv.width = Math.ceil(W * ppc); cv.height = Math.ceil(H * ppc);
  const g = cv.getContext('2d')!, [a, b] = floor.light;
  g.scale(ppc, ppc);
  g.fillStyle = a; g.fillRect(0, 0, W, H);
  const base = new THREE.Color(a);
  const vary = (t: number) => '#' + base.clone().offsetHSL(0, 0, t).getHexString();
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (floor.pattern === 'planks') {
    for (let y = 0, row = 0; y < H; y += 18, row++) {
      let x = -((row * 67) % 120);
      while (x < W) {
        const len = 90 + rand() * 60;
        g.fillStyle = vary((rand() - 0.5) * 0.12); g.fillRect(x, y, len, 18);
        g.strokeStyle = vary(-0.09); g.globalAlpha = 0.45; g.lineWidth = 0.3;
        for (let k = 0; k < 4; k++) { const gy = y + 2 + rand() * 14; g.beginPath(); g.moveTo(x, gy); g.bezierCurveTo(x + len * 0.3, gy + 1.5, x + len * 0.6, gy - 1.5, x + len, gy); g.stroke(); }
        g.globalAlpha = 1; g.strokeStyle = vary(-0.16); g.lineWidth = 0.5; g.strokeRect(x, y, len, 18);
        x += len;
      }
    }
  } else if (floor.pattern === 'tile' || floor.pattern === 'checker') {
    for (let y = 0; y < H; y += 40) for (let x = 0; x < W; x += 40) {
      const odd = (x / 40 + y / 40) % 2 === 1;
      g.fillStyle = floor.pattern === 'checker' ? (odd ? b : a) : vary((rand() - 0.5) * 0.04);
      g.fillRect(x, y, 40, 40);
      g.strokeStyle = floor.pattern === 'checker' ? vary(-0.1) : b; g.lineWidth = 0.8; g.strokeRect(x, y, 40, 40);
    }
  } else {
    for (let k = 0; k < (W * H) / 40; k++) { g.fillStyle = vary((rand() - 0.5) * 0.05); g.globalAlpha = 0.25; g.fillRect(rand() * W, rand() * H, 2, 2); }
    g.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Floor, walls with door and window openings, an open door, skirting. */
function buildRoom(C: Ctx, floor: Floor) {
  const { W, H } = C, room = new THREE.Group(), walls: THREE.Group[] = [];
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: floorTexture(W, H, floor), roughness: 0.65 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(W / 2, 0, H / 2); fl.receiveShadow = true;
  room.add(fl);

  const wallMat = new THREE.MeshStandardMaterial({ color: '#e9e2d7', roughness: 0.92 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#d9d2c6', roughness: 0.9 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#cfe8f5', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.3 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#efe9df', roughness: 0.6 });

  for (let s = 0; s < 4; s++) {
    const g = new THREE.Group(), L = s % 2 ? H : W, ext = s % 2 ? 0 : WALL_T;
    // Local frame for this wall: x along it, z = 0 on the room side, wall behind it.
    const toWorld = (t: number, y: number, depth: number) => {
      const [x, z] = wallPoint(s, t, -depth, W, H);
      return new THREE.Vector3(x, y, z);
    };
    const seg = (t0: number, t1: number, y0: number, y1: number, m: THREE.Material, depth = WALL_T, inset = 0) => {
      if (t1 - t0 < 0.5 || y1 - y0 < 0.5) return;
      const a = toWorld(t0, y0, inset), b = toWorld(t1, y1, inset + depth);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(b.x - a.x) || 0.5, y1 - y0, Math.abs(b.z - a.z) || 0.5), m);
      mesh.position.set((a.x + b.x) / 2, (y0 + y1) / 2, (a.z + b.z) / 2);
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
    };
    type Op = { off: number; w: number; door: boolean };
    const ops: Op[] = [
      ...C.doors.filter(d => d.wall === s).map(d => ({ off: d.off, w: d.w, door: true })),
      ...C.wins.filter(w => w.wall === s).map(w => ({ off: w.off, w: w.w, door: false })),
    ].sort((a, b) => a.off - b.off);
    let t = -ext;
    for (const o of ops) {
      seg(t, o.off, 0, WALL_H, wallMat);
      const top = o.door ? DOOR_H : WIN_TOP;
      seg(o.off, o.off + o.w, top, WALL_H, wallMat);
      if (!o.door) {
        seg(o.off, o.off + o.w, 0, SILL, wallMat);
        seg(o.off - 4, o.off + o.w + 4, SILL - 3, SILL, frameMat, WALL_T + 6, -4);
        seg(o.off, o.off + o.w, SILL, top, glassMat, 1, WALL_T / 2);
        for (const ft of [o.off, o.off + o.w - 4, o.off + o.w / 2 - 2]) seg(ft, ft + 4, SILL, top, frameMat, 5, WALL_T / 2 - 2);
        seg(o.off, o.off + o.w, top - 4, top, frameMat, 5, WALL_T / 2 - 2);
      } else {
        seg(o.off - 5, o.off, 0, DOOR_H + 5, frameMat, WALL_T + 2, -1);
        seg(o.off + o.w, o.off + o.w + 5, 0, DOOR_H + 5, frameMat, WALL_T + 2, -1);
        seg(o.off - 5, o.off + o.w + 5, DOOR_H, DOOR_H + 5, frameMat, WALL_T + 2, -1);
      }
      t = Math.max(t, o.off + o.w);
    }
    seg(t, L + ext, 0, WALL_H, wallMat);
    seg(-ext, L + ext, WALL_H - 1, WALL_H, edgeMat, WALL_T);
    // Skirting on the room side, broken at doors.
    let st = 0;
    for (const o of ops.filter(o => o.door)) { seg(st, o.off - 5, 0, 9, skirtMat, 1.5, -1.5); st = o.off + o.w + 5; }
    seg(st, L, 0, 9, skirtMat, 1.5, -1.5);
    g.userData.wall = s;
    walls.push(g);
    room.add(g);
  }

  // Open door leaves, swung into the room.
  for (const d of C.doors) {
    const h = wallPoint(d.wall, d.off, 0, W, H), l = wallPoint(d.wall, d.off, d.w - 2, W, H);
    const len = Math.hypot(l[0] - h[0], l[1] - h[1]);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(4, DOOR_H - 2, len), doorMat);
    leaf.position.set((h[0] + l[0]) / 2, (DOOR_H - 2) / 2, (h[1] + l[1]) / 2);
    leaf.rotation.y = Math.atan2(l[0] - h[0], l[1] - h[1]);
    leaf.castShadow = true; leaf.receiveShadow = true;
    // Part of its wall, so it lowers with the wall when that wall is cut away.
    walls[d.wall].add(leaf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8), new THREE.MeshStandardMaterial({ color: '#b9a37a', metalness: 0.8, roughness: 0.3 }));
    knob.position.set(l[0] - (l[0] - h[0]) * 0.08, 100, l[1] - (l[1] - h[1]) * 0.08);
    walls[d.wall].add(knob);
  }
  return { room, walls };
}

/** How far the camera is outside wall s (positive means the wall stands between it and the room). */
const outside = (s: number, x: number, z: number, W: number, H: number) => (s === 0 ? -z : s === 1 ? x - W : s === 2 ? z - H : -x);

export default function View3D({ C, P, palette, floor, accent, selected = -1, bad, onSelect }: View3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{
    scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: OrbitControls; renderer: THREE.WebGLRenderer;
    sun: THREE.DirectionalLight; pieces: THREE.Group; marks: THREE.Group; room: THREE.Group | null; walls: THREE.Group[]; W: number; H: number;
    render: () => void;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Set up the renderer, camera and controls once.
  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); }
    catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Neutral tone mapping keeps the palette's colours instead of washing them out.
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.92;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.45;
    scene.add(new THREE.HemisphereLight('#f4f7ff', '#9c8a70', 0.95));
    const sun = new THREE.DirectionalLight('#fff1d6', 3.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.6;
    sun.shadow.radius = 4;
    scene.add(sun, sun.target);

    const camera = new THREE.PerspectiveCamera(38, 1, 5, 20000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;

    const pieces = new THREE.Group(), marks = new THREE.Group();
    scene.add(pieces, marks);

    let raf = 0;
    const render = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const tick = () => {
      raf = 0;
      controls.update();
      const a = api.current;
      // Lower the walls between the camera and the room; a short stub keeps the outline.
      if (a) for (const w of a.walls) w.scale.y = outside(w.userData.wall, camera.position.x, camera.position.z, a.W, a.H) > 0 ? 0.05 : 1;
      renderer.render(scene, camera);
    };
    controls.addEventListener('change', render);

    const size = () => {
      const w = el.clientWidth, h = Math.max(340, Math.min(w * 0.68, window.innerHeight * 0.74));
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(size);
    ro.observe(el);

    // Click (not drag) to select a piece.
    let down: [number, number] | null = null;
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const onDown = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) { down = null; return; }
      down = null;
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(pieces.children, true);
      // Prefer a standing piece over a rug.
      const ids = hits.map(h => { let o: THREE.Object3D | null = h.object; while (o && o.userData.i === undefined) o = o.parent; return o; }).filter(Boolean) as THREE.Object3D[];
      const pick = ids.find(o => !o.userData.flat) ?? ids[0];
      onSelectRef.current?.(pick ? pick.userData.i : -1);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    api.current = { scene, camera, controls, renderer, sun, pieces, marks, room: null, walls: [], W: 0, H: 0, render };
    size();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      disposeTree(scene);
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, []);

  const placeCamera = (preset: Preset) => {
    const a = api.current;
    if (!a) return;
    const { W, H } = C, span = Math.max(W, H), cx = W / 2, cz = H / 2;
    a.controls.target.set(cx, preset === 'eye' ? 100 : 40, cz);
    if (preset === 'top') a.camera.position.set(cx, span * 1.9, cz + 1);
    else if (preset === 'eye') a.camera.position.set(cx - W * 0.42, 160, cz + H * 0.62);
    else a.camera.position.set(cx - span * 0.75, span * 1.05, cz + span * 1.1);
    // Narrow screens (phones) see less from side to side, so step back to fit the room.
    const fit = Math.max(1, 1.3 / a.camera.aspect);
    if (preset !== 'eye') a.camera.position.sub(a.controls.target).multiplyScalar(fit).add(a.controls.target);
    a.controls.minDistance = 80;
    a.controls.maxDistance = span * 4;
    a.controls.update();
    a.render();
  };

  // The room, and the camera when the room's size changes.
  const roomKey = `${C.W}x${C.H}|${JSON.stringify(C.doors.map(d => [d.wall, d.off, d.w]))}|${JSON.stringify(C.wins)}|${floor.id}`;
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    if (a.room) { a.scene.remove(a.room); disposeTree(a.room); }
    const { room, walls } = buildRoom(C, floor);
    a.room = room; a.walls = walls; a.W = C.W; a.H = C.H;
    a.scene.add(room);
    const span = Math.max(C.W, C.H);
    // Low enough to cast visible shadows, from the top-left (where windows usually are in presets).
    a.sun.position.set(C.W * -0.35, 330, C.H * -0.25);
    a.sun.target.position.set(C.W / 2, 0, C.H / 2);
    const cam = a.sun.shadow.camera;
    cam.left = -span; cam.right = span; cam.top = span; cam.bottom = -span; cam.near = 10; cam.far = 2000;
    cam.updateProjectionMatrix();
    a.render();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomKey]);
  useEffect(() => { placeCamera('corner'); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [C.W, C.H]);

  // Furniture.
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    for (const c of [...a.pieces.children]) { a.pieces.remove(c); disposeTree(c); }
    if (P) P.forEach((p, i) => {
      const it = C.its[i];
      if (!it) return;
      const g = buildPiece(it, p, palette);
      g.userData = { i, flat: !!it.flat };
      a.pieces.add(g);
    });
    a.render();
  }, [P, C.its, palette]);

  // Selection and clash markers on the floor.
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    for (const c of [...a.marks.children]) { a.marks.remove(c); disposeTree(c); }
    const mark = (i: number, color: string) => {
      if (!P?.[i] || !C.its[i]) return;
      const r = rectOf(C.its[i], P[i]), w = r[2] - r[0] + 10, d = r[3] - r[1] + 10;
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2, -d / 2); shape.lineTo(w / 2, -d / 2); shape.lineTo(w / 2, d / 2); shape.lineTo(-w / 2, d / 2); shape.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-w / 2 + 4, -d / 2 + 4); hole.lineTo(-w / 2 + 4, d / 2 - 4); hole.lineTo(w / 2 - 4, d / 2 - 4); hole.lineTo(w / 2 - 4, -d / 2 + 4); hole.closePath();
      shape.holes.push(hole);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set((r[0] + r[2]) / 2, 2, (r[1] + r[3]) / 2);
      a.marks.add(m);
    };
    bad?.forEach(i => mark(i, '#e0245e'));
    if (selected >= 0) mark(selected, accent);
    a.render();
  }, [P, C.its, selected, bad, accent]);

  if (failed) return <div className="view3d-fail">3D view needs WebGL, which this browser has turned off. The 2D plan still works.</div>;
  return (
    <div className="view3d">
      <div ref={host} className="view3d-canvas" aria-label="3D view of the room. Drag to orbit, scroll or pinch to zoom, right-drag to pan." role="img" />
      <div className="view3d-bar" role="group" aria-label="Camera">
        <button className="btn sm" onClick={() => placeCamera('corner')}>Corner</button>
        <button className="btn sm" onClick={() => placeCamera('top')}>Top</button>
        <button className="btn sm" onClick={() => placeCamera('eye')}>Eye level</button>
      </div>
    </div>
  );
}
