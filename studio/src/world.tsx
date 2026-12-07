// World 2.0: physically-lit, textured, detail-dense environments (the Ricks look: game-engine render, not toon).
// Environment meshes here are NOT toonified and NOT inked; only the 2D character cards keep their drawn outlines.
// Everything is deterministic (seeded) so re-renders and spliced frames match exactly.
import React, {useLayoutEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {EXRLoader} from 'three/examples/jsm/loaders/EXRLoader.js';
import {continueRender, delayRender, staticFile} from 'remotion';
import type {Path} from './motion';
import {loadTex, useRedrawHook, markReady as markEnvReady} from './assets';

type V3 = [number, number, number];
export const rand = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------------------------------------------------------------- procedural textures (albedo + normal from height)
const texCache = new Map<string, {map: THREE.Texture; normal: THREE.Texture; rough?: THREE.Texture}>();
const mkCanvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** value noise 0..1 (tileable on w,h) */
const vnoise = (w: number, h: number, cell: number, seed: number) => {
  const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell), g: number[] = [];
  for (let i = 0; i < gw * gh; i++) g.push(rand(i, seed));
  const at = (x: number, y: number) => g[((y % gh) + gh) % gh * gw + ((x % gw) + gw) % gw];
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    out[y * w + x] = (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
  }
  return out;
};
const fbm = (w: number, h: number, base: number, oct: number, seed: number) => {
  const o = new Float32Array(w * h); let amp = 1, tot = 0;
  for (let k = 0; k < oct; k++) { const n = vnoise(w, h, Math.max(1, base / 2 ** k), seed + k * 13); for (let i = 0; i < o.length; i++) o[i] += n[i] * amp; tot += amp; amp *= 0.5; }
  for (let i = 0; i < o.length; i++) o[i] /= tot;
  return o;
};
const normalFromHeight = (hgt: Float32Array, w: number, h: number, strength: number) => {
  const c = mkCanvas(w, h), g = c.getContext('2d')!, img = g.createImageData(w, h);
  const H = (x: number, y: number) => hgt[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const n = new THREE.Vector3(-dx, -dy, 1).normalize(), i = (y * w + x) * 4;
    img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
};
const finish = (c: HTMLCanvasElement, srgb: boolean, rep: [number, number]) => {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 16;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};
type Kind = 'wood' | 'sand' | 'rockStrata' | 'grass' | 'planks' | 'plaster' | 'metal';
/** cached procedural PBR texture set */
const BAKED: Partial<Record<Kind, string>> = {rockStrata: 'strata', sand: 'sand', wood: 'wood'};
/** baked 2048 px texture pair (see stages/bake_textures.py), cloned per repeat */
export const baked = (name: string, rep: [number, number]) => {
  const key = 'baked:' + name + rep.join(',');
  if (texCache.has(key)) return texCache.get(key)!;
  const m = loadTex(`tex/${name}_albedo.png`, true, rep), n = loadTex(`tex/${name}_normal.png`, false, rep);
  const res = {map: m, normal: n}; texCache.set(key, res); return res;
};
export const surface = (kind: Kind, rep: [number, number] = [1, 1], palette?: string[]) => {
  if (!palette && BAKED[kind]) return baked(BAKED[kind]!, rep);
  const key = kind + rep.join(',') + (palette ?? []).join(',');
  if (texCache.has(key)) return texCache.get(key)!;
  const W = 512, Hh = 512, c = mkCanvas(W, Hh), g = c.getContext('2d')!, img = g.createImageData(W, Hh);
  let hgt = new Float32Array(W * Hh);
  const put = (i: number, col: THREE.Color) => { img.data[i * 4] = col.r * 255; img.data[i * 4 + 1] = col.g * 255; img.data[i * 4 + 2] = col.b * 255; img.data[i * 4 + 3] = 255; };
  const P = (palette ?? []).map((x) => new THREE.Color(x));
  if (kind === 'wood' || kind === 'planks') {
    const n = fbm(W, Hh, 64, 4, 3), fine = fbm(W, Hh, 8, 2, 9);
    const a = P[0] ?? new THREE.Color('#8a5a3a'), b = P[1] ?? new THREE.Color('#5e3a24');
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, plank = kind === 'planks' ? Math.floor(y / 64) : 0;
      const grain = 0.5 + 0.5 * Math.sin((x * 0.06 + n[i] * 9 + plank * 3.1) * 3.0);
      const seam = kind === 'planks' && y % 64 < 3 ? 0.35 : 1;
      const col = a.clone().lerp(b, grain * 0.55 + fine[i] * 0.25 + rand(plank, 5) * 0.2).multiplyScalar(seam * (0.92 + rand(plank, 6) * 0.16));
      put(i, col); hgt[i] = grain * 0.4 + fine[i] * 0.4 + (seam < 1 ? -1 : 0);
    }
  } else if (kind === 'sand' || kind === 'grass') {
    const n = fbm(W, Hh, 128, 5, 21), fine = fbm(W, Hh, 4, 2, 23);
    const a = P[0] ?? new THREE.Color(kind === 'sand' ? '#e0a066' : '#6ea84a'), b = P[1] ?? new THREE.Color(kind === 'sand' ? '#c07a45' : '#4c7d35');
    for (let i = 0; i < W * Hh; i++) { put(i, a.clone().lerp(b, n[i] * 0.8 + fine[i] * 0.3).multiplyScalar(0.9 + fine[i] * 0.2)); hgt[i] = n[i] * 0.6 + fine[i] * 0.6; }
    if (kind === 'sand') for (let k = 0; k < 5000; k++) { const x = Math.floor(rand(k, 31) * W), y = Math.floor(rand(k, 32) * Hh), r = Math.floor(rand(k, 33) * 2); for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r) continue; const i = ((y + dy + Hh) % Hh) * W + ((x + dx + W) % W); hgt[i] += 0.25; const base = new THREE.Color(img.data[i * 4] / 255, img.data[i * 4 + 1] / 255, img.data[i * 4 + 2] / 255); put(i, base.multiplyScalar(0.8 + rand(k, 34) * 0.4)); } }
  } else if (kind === 'rockStrata') {
    const n = fbm(W, Hh, 128, 4, 41), fine = fbm(W, Hh, 4, 2, 43), streak = fbm(W, Hh, 64, 3, 47);
    const bands = P.length ? P : ['#e0662e', '#c8442a', '#f08a3c', '#f2b04e', '#d95a2c', '#b8382a', '#f59c48'].map((x) => new THREE.Color(x));
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, yy = y + n[i] * 22, bw = Hh / 14, b = Math.floor(yy / bw), f = (yy / bw) % 1;
      const vs = Math.sin(x * 0.25 + streak[i] * 14) * 0.5 + 0.5;            // fine vertical erosion streaks
      const ca = bands[((b % bands.length) + bands.length) % bands.length], cb = bands[(((b + 1) % bands.length) + bands.length) % bands.length];
      const col = ca.clone().lerp(cb, Math.max(0, f - 0.7) / 0.3).multiplyScalar(0.93 + fine[i] * 0.06 + vs * 0.05);
      put(i, col); hgt[i] = vs * 0.35 + fine[i] * 0.25 + (f > 0.92 ? -0.4 : 0);
    }
  } else if (kind === 'plaster') {
    const n = fbm(W, Hh, 64, 5, 51); const a = P[0] ?? new THREE.Color('#e9dcc4');
    for (let i = 0; i < W * Hh; i++) { put(i, a.clone().multiplyScalar(0.9 + n[i] * 0.15)); hgt[i] = n[i]; }
  } else {
    const n = fbm(W, Hh, 32, 4, 61); const a = P[0] ?? new THREE.Color('#9aa1ab');
    for (let i = 0; i < W * Hh; i++) { put(i, a.clone().multiplyScalar(0.85 + n[i] * 0.25)); hgt[i] = n[i] * 0.3; }
  }
  g.putImageData(img, 0, 0);
  const res = {map: finish(c, true, rep), normal: finish(normalFromHeight(hgt, W, Hh, kind === 'rockStrata' ? 6 : 3.5), false, rep)};
  texCache.set(key, res);
  return res;
};

// ---------------------------------------------------------------- HDRI image-based lighting
const envCache = new Map<string, Promise<THREE.Texture>>();
/** real-world sky light + reflections from a CC0 HDRI (public/hdri/*.exr). Sets scene.environment only (background stays ours). */
export const HDRI: React.FC<{name?: string; intensity?: number; rotation?: number}> = ({name = 'sky', intensity = 1, rotation = 0}) => {
  const {gl, scene} = useThree();
  useRedrawHook();
  useLayoutEffect(() => {
    let live = true;
    const h = delayRender('hdri ' + name, {timeoutInMilliseconds: 200000});
    if (!envCache.has(name)) envCache.set(name, new Promise((res) => new EXRLoader().load(staticFile(`hdri/${name}.exr`), (t) => { t.mapping = THREE.EquirectangularReflectionMapping; res(t); }, undefined, (e) => { console.error('hdri', e); res(new THREE.Texture()); })));
    envCache.get(name)!.then((t) => {
      if (live) {
        try { const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromEquirectangular(t).texture; pm.dispose(); } catch (e) { console.error('pmrem', e); }
        scene.environmentIntensity = intensity; scene.environmentRotation.set(0, rotation, 0);
      }
      markEnvReady(h);
    });
    return () => { live = false; };
  }, [name, gl, scene, intensity, rotation]);
  return null;
};

// ---------------------------------------------------------------- railway (PBR)
const offsetCurve = (path: Path, off: number, y: number, s0: number, s1: number, step = 0.4) => {
  const pts: THREE.Vector3[] = [];
  for (let s = s0; s <= s1; s += step) { const a = path.at(s); pts.push(new THREE.Vector3(a.p[0] + Math.cos(a.yaw) * off, y, a.p[2] - Math.sin(a.yaw) * off)); }
  return new THREE.CatmullRomCurve3(pts);
};
/** steel rails (real I-profile, polished head), wooden sleepers with grain, tie plates + spike heads, from s0 to s1 */
export const RailwayPBR: React.FC<{path: Path; s0: number; s1: number; gauge?: number; rust?: boolean}> = ({path, s0, s1, gauge = 1.5, rust = true}) => {
  const rails = useMemo(() => {
    const prof = new THREE.Shape();
    const p: [number, number][] = [[-0.1, 0], [0.1, 0], [0.1, 0.025], [0.028, 0.04], [0.022, 0.14], [0.055, 0.155], [0.055, 0.215], [-0.055, 0.215], [-0.055, 0.155], [-0.022, 0.14], [-0.028, 0.04], [-0.1, 0.025]];
    prof.moveTo(...p[0]); p.slice(1).forEach((q) => prof.lineTo(...q)); prof.closePath();
    return [-1, 1].map((sd) => {
      const curve = offsetCurve(path, sd * gauge / 2, 0.27, s0, Math.min(s1, path.len - 0.5));
      const steps = Math.ceil((s1 - s0) / 0.5);
      // ExtrudeGeometry extrudes the XY shape along the path; shape y should become world up
      const g = new THREE.ExtrudeGeometry(prof, {steps, bevelEnabled: false, extrudePath: curve});
      return g;
    });
  }, [path, s0, s1, gauge]);
  const wood = surface('wood', [1, 1]);
  const sleepers = useMemo(() => {
    const out: THREE.Matrix4[] = [];
    for (let s = s0, i = 0; s <= s1; s += 0.62, i++) {
      const a = path.at(s), m = new THREE.Matrix4();
      m.compose(new THREE.Vector3(a.p[0], 0.16, a.p[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a.yaw + (rand(i, 3) - 0.5) * 0.04, (rand(i, 4) - 0.5) * 0.02)), new THREE.Vector3(1, 1, 1));
      out.push(m);
    }
    return out;
  }, [path, s0, s1]);
  const plates = useMemo(() => {
    const out: THREE.Matrix4[] = [];
    sleepers.forEach((m) => { const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); m.decompose(pos, q, sc);
      for (const sd of [-1, 1]) { const off = new THREE.Vector3(sd * gauge / 2, 0.105, 0).applyQuaternion(q); const mm = new THREE.Matrix4().compose(pos.clone().add(off), q, sc); out.push(mm); } });
    return out;
  }, [sleepers, gauge]);
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[]) => {
    const im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.receiveShadow = true; return im;
  };
  const sleeperMesh = useMemo(() => inst(new THREE.BoxGeometry(gauge + 0.9, 0.2, 0.3), new THREE.MeshStandardMaterial({map: wood.map, normalMap: wood.normal, roughness: 0.9}), sleepers), [sleepers, wood, gauge]);
  const plateMesh = useMemo(() => inst(new THREE.BoxGeometry(0.26, 0.025, 0.2), new THREE.MeshStandardMaterial({color: '#3d3532', roughness: 0.6, metalness: 0.6}), plates), [plates]);
  const headMat = useMemo(() => new THREE.MeshStandardMaterial({color: '#e9e4de', metalness: 1, roughness: 0.18}), []);
  const heads = useMemo(() => [-1, 1].map((sd) => {
    const sh = new THREE.Shape(); sh.moveTo(-0.045, 0); sh.lineTo(0.045, 0); sh.lineTo(0.045, 0.012); sh.lineTo(-0.045, 0.012); sh.closePath();
    return new THREE.ExtrudeGeometry(sh, {steps: Math.ceil((s1 - s0) / 0.5), bevelEnabled: false, extrudePath: offsetCurve(path, sd * gauge / 2, 0.482, s0, Math.min(s1, path.len - 0.5))});
  }), [path, s0, s1, gauge]);
  const railMat = useMemo(() => new THREE.MeshStandardMaterial({color: rust ? '#8c7a72' : '#c4c9d0', metalness: 0.8, roughness: 0.32}), [rust]);
  return (
    <group>
      <primitive object={sleeperMesh} />
      <primitive object={plateMesh} />
      {rails.map((g, i) => <mesh key={i} geometry={g} material={railMat} castShadow receiveShadow />)}
      {heads.map((g, i) => <mesh key={`h${i}`} geometry={g} material={headMat} />)}
    </group>
  );
};

/** continuous gravel bed (trapezoid berm) textured with packed stones; the instanced stones sit on top of it */
export const BallastBed: React.FC<{path: Path; s0: number; s1: number; width?: number; height?: number}> = ({path, s0, s1, width = 2.4, height = 0.14}) => {
  const tex = baked('ballast', [1.5, (s1 - s0) / 2.2]);
  const geo = useMemo(() => {
    const N = Math.ceil((s1 - s0) / 0.5), pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const s = s0 + (i / N) * (s1 - s0), a = path.at(s), nx = Math.cos(a.yaw), nz = -Math.sin(a.yaw);
      for (const [o, h] of [[-width, -0.02], [-width * 0.72, height], [width * 0.72, height], [width, -0.02]] as const) { pos.push(a.p[0] + nx * o, h, a.p[2] + nz * o); uv.push((o / width + 1) / 2, i / N); }
      if (i < N) for (let k = 0; k < 3; k++) { const q = i * 4 + k, r = q + 4; idx.push(q, r, q + 1, q + 1, r, r + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }, [path, s0, s1, width, height]);
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial map={tex.map} normalMap={tex.normal} roughness={0.95} side={THREE.DoubleSide} /></mesh>;
};

/** thousands of real stones on the track bed (instanced irregular rocks, varied size/colour) */
export const Gravel: React.FC<{path: Path; s0: number; s1: number; width?: number; perMetre?: number; colors?: string[]; seed?: number}> =
  ({path, s0, s1, width = 2.3, perMetre = 260, colors = ['#7a3a26', '#94482e', '#5e2e22', '#a85a3a', '#4a2a20', '#86503a', '#9a6a52'], seed = 5}) => {
  const mesh = useMemo(() => {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * (0.8 + rand(i, 2) * 0.4), pos.getY(i) * (0.55 + rand(i, 3) * 0.3), pos.getZ(i) * (0.8 + rand(i, 4) * 0.4));
    geo.computeVertexNormals();
    const n = Math.floor((s1 - s0) * perMetre);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({roughness: 0.92}), n);
    const m = new THREE.Matrix4(), col = new THREE.Color(), cols = colors.map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const s = s0 + rand(i, seed) * (s1 - s0), a = path.at(s), side = (rand(i, seed + 1) * 2 - 1);
      const w = side * width, edge = Math.abs(side);
      const r = 0.016 + rand(i, seed + 2) ** 2 * 0.03;
      const y = Math.max(0.0, 0.2 * (1 - Math.max(0, edge - 0.62) / 0.38)) + r * 0.3;
      m.compose(new THREE.Vector3(a.p[0] + Math.cos(a.yaw) * w, y, a.p[2] - Math.sin(a.yaw) * w), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(i, 7) * 6, rand(i, 8) * 6, rand(i, 9) * 6)), new THREE.Vector3(r, r, r));
      im.setMatrixAt(i, m);
      col.copy(cols[Math.floor(rand(i, seed + 3) * cols.length)]).multiplyScalar(0.8 + rand(i, seed + 4) * 0.35); im.setColorAt(i, col);
    }
    im.castShadow = true; im.receiveShadow = true;
    return im;
  }, [path, s0, s1, width, perMetre, colors, seed]);
  return <primitive object={mesh} />;
};

// ---------------------------------------------------------------- terrain, canyon walls, grass
/** big ground with gentle noise hills, PBR sand/grass, flattened near a corridor (the track) */
export const Terrain: React.FC<{kind?: 'sand' | 'grass'; size?: number; hills?: number; flat?: (x: number, z: number) => number; palette?: string[]}> = ({kind = 'sand', size = 400, hills = 4, flat, palette}) => {
  useRedrawHook();
  const tex = surface(kind, [size / 6, size / 6], palette);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size, 220, 220); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      let h = Math.sin(x * 0.045) * Math.cos(z * 0.038) * hills + Math.sin(x * 0.11 + z * 0.07) * hills * 0.35;
      const k = flat ? flat(x, z) : 1; p.setY(i, Math.max(-0.2, h) * k - 0.02);
    }
    g.computeVertexNormals(); return g;
  }, [size, hills, flat]);
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial map={tex.map} normalMap={tex.normal} normalScale={new THREE.Vector2(1.2, 1.2)} roughness={0.95} /></mesh>;
};

/** towering canyon wall along a line with striated rock and big displaced relief */
export const CanyonWall: React.FC<{from: V3; to: V3; height?: number; depth?: number; seed?: number; palette?: string[]}> = ({from, to, height = 40, depth = 6, seed = 1, palette}) => {
  const L = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const tex = surface('rockStrata', [L / 60, height / 48], palette);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(L, height, Math.ceil(L * 2), Math.ceil(height * 2));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i) + height / 2;
      const d = (Math.sin(x * 0.12 + seed) * 0.6 + Math.sin(x * 0.45 + seed * 2) * 0.25 + Math.sin(x * 1.7 + y * 0.05) * 0.06) * depth * 0.3;
      p.setZ(i, d + Math.max(0, 1 - y / 3) * depth * 0.4);
      p.setY(i, y);
    }
    g.computeVertexNormals(); return g;
  }, [L, height, depth, seed]);
  const yaw = Math.atan2(to[0] - from[0], to[2] - from[2]) - Math.PI / 2;
  return (
    <mesh geometry={geo} position={[(from[0] + to[0]) / 2, 0, (from[2] + to[2]) / 2]} rotation={[0, yaw, 0]} receiveShadow castShadow>
      <meshStandardMaterial map={tex.map} normalMap={tex.normal} normalScale={new THREE.Vector2(0.9, 0.9)} roughness={0.9} side={THREE.DoubleSide} />
    </mesh>
  );
};

/** instanced grass tufts / dry desert scrub */
export const Tufts: React.FC<{n: number; area: [number, number, number, number]; avoid?: (x: number, z: number) => boolean; color?: string; dry?: boolean; seed?: number}> = ({n, area, avoid, color, dry = false, seed = 9}) => {
  const mesh = useMemo(() => {
    const blade = new THREE.ConeGeometry(0.025, 0.45, 3, 1); blade.translate(0, 0.22, 0);
    const geos: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 7; k++) { const b = blade.clone(); b.rotateZ((rand(k, 1) - 0.5) * 0.9); b.rotateY(k * 0.9); b.translate((rand(k, 2) - 0.5) * 0.12, 0, (rand(k, 3) - 0.5) * 0.12); geos.push(b); }
    const merged = mergeGeos(geos);
    const im = new THREE.InstancedMesh(merged, new THREE.MeshStandardMaterial({roughness: 0.9}), n);
    const m = new THREE.Matrix4(), col = new THREE.Color(); let placed = 0;
    for (let i = 0; placed < n && i < n * 4; i++) {
      const x = area[0] + rand(i, seed) * (area[1] - area[0]), z = area[2] + rand(i, seed + 1) * (area[3] - area[2]);
      if (avoid && avoid(x, z)) continue;
      const s = 0.6 + rand(i, seed + 2) * 1.2;
      m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand(i, seed + 3) * 6, 0)), new THREE.Vector3(s, s, s)); im.setMatrixAt(placed, m);
      col.set(color ?? (dry ? '#b8935a' : '#6aa84a')).multiplyScalar(0.75 + rand(i, seed + 4) * 0.45); im.setColorAt(placed, col); placed++;
    }
    im.count = placed; im.castShadow = true; im.receiveShadow = true;
    return im;
  }, [n, area, avoid, color, dry, seed]);
  return <primitive object={mesh} />;
};
const mergeGeos = (geos: THREE.BufferGeometry[]) => {
  const pos: number[] = [], nor: number[] = [], idx: number[] = []; let off = 0;
  for (const g of geos) { const gg = g.index ? g.toNonIndexed() : g; gg.computeVertexNormals(); const p = gg.attributes.position, n = gg.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); idx.push(off + i); } off += p.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx); return out;
};

/** a PBR material from a procedural surface, for building props by hand */
export const pbr = (kind: Kind, rep: [number, number] = [1, 1], opts: THREE.MeshStandardMaterialParameters = {}, palette?: string[]) => {
  const t = surface(kind, rep, palette);
  return new THREE.MeshStandardMaterial({map: t.map, normalMap: t.normal, roughness: 0.85, ...opts});
};

/** distant flat-topped mesa / butte with striated sides (sits in the haze, sells the scale) */
export const Mesa: React.FC<{p: V3; r?: number; h?: number; seed?: number; ry?: number}> = ({p, r = 30, h = 35, seed = 1, ry = 0}) => {
  const tex = surface('rockStrata', [r / 14, h / 40]);
  const geo = useMemo(() => {
    const N = 40, shape = new THREE.Shape();
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, rr = r * (0.75 + 0.25 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(a * 7 + seed * 2)); const x = Math.cos(a) * rr, z = Math.sin(a) * rr * 0.7; i ? shape.lineTo(x, z) : shape.moveTo(x, z); }
    const g = new THREE.ExtrudeGeometry(shape, {depth: h, bevelEnabled: true, bevelThickness: h * 0.12, bevelSize: r * 0.12, bevelSegments: 2, steps: 6});
    g.rotateX(-Math.PI / 2);
    const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); const k = 1 + Math.sin(y * 0.4 + seed) * 0.03 + (rand(Math.floor(y), seed) - 0.5) * 0.05; pp.setX(i, pp.getX(i) * k); pp.setZ(i, pp.getZ(i) * k); }
    g.computeVertexNormals();
    // cylindrical UVs so the strata wrap horizontally
    const uv = g.attributes.uv; for (let i = 0; i < pp.count; i++) uv.setXY(i, Math.atan2(pp.getZ(i), pp.getX(i)) / Math.PI * 4, pp.getY(i) / h);
    return g;
  }, [r, h, seed]);
  return <mesh geometry={geo} position={p} rotation={[0, ry, 0]} receiveShadow><meshStandardMaterial map={tex.map} normalMap={tex.normal} roughness={0.95} /></mesh>;
};

/** billowing locomotive smoke plume (his look): big soft self-shadowed puffs, dense near the stack, rising,
 *  spreading and trailing back along the route. `emit(age)` returns where a puff born `age` s ago left the chimney. */
export const SmokePlume: React.FC<{emit: (age: number) => V3; t: number; cam: V3; n?: number; life?: number; rise?: number; grow?: number; dark?: boolean; size?: number}> =
  ({emit, t, cam, n = 56, life = 3.4, rise = 2.2, grow = 2.4, dark = true, size = 1}) => {
  const tex = useMemo(() => {
    const c = mkCanvas(256, 256), g = c.getContext('2d')!;
    for (let k = 0; k < 26; k++) {
      const x = 70 + rand(k, 1) * 116, y = 70 + rand(k, 2) * 116, r = 30 + rand(k, 3) * 46;
      const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.05, x, y, r);
      if (dark) { gr.addColorStop(0, 'rgba(168,150,140,0.95)'); gr.addColorStop(0.45, 'rgba(110,94,88,0.9)'); gr.addColorStop(0.85, 'rgba(70,58,56,0.55)'); gr.addColorStop(1, 'rgba(60,50,48,0)'); }
      else { gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.5, 'rgba(232,228,232,0.85)'); gr.addColorStop(1, 'rgba(200,196,210,0)'); }
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    const t2 = new THREE.CanvasTexture(c); t2.colorSpace = THREE.SRGBColorSpace; return t2;
  }, [dark]);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const age = ((t / life + i / n) % 1) * life;
    const e = emit(age), k = age / life;
    const sp = Math.min(1, size * 1.6);                      // small plumes (steam jets) spread proportionally less
    const p: V3 = [e[0] + Math.sin(i * 2.3) * k * 1.6 * sp, e[1] + rise * age + Math.sin(i * 1.1) * k * sp, e[2] + Math.cos(i * 1.7) * k * 1.2 * sp];
    const sc = size * (0.8 + grow * age + rand(i, 9) * 0.6);
    out.push(
      <mesh key={i} position={p} rotation={[0, Math.atan2(cam[0] - p[0], cam[2] - p[2]), rand(i, 4) * 6.28 + age * 0.4]} scale={sc} renderOrder={5 + i} onUpdate={(m) => m.layers.set(3)}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={tex} transparent opacity={Math.min(1, (1 - k) * 1.3) * (age < 0.12 * Math.min(1, size * 3) ? age / (0.12 * Math.min(1, size * 3)) : 1) * (size < 0.5 ? 0.75 : 1)} depthWrite alphaTest={0.3} fog />   {/* dense core writes depth so the ink pass never draws window/frame lines THROUGH the steam (they flickered) */}
      </mesh>,
    );
  }
  return <>{out}</>;
};

// ---------------------------------------------------------------- Ricks Clips interior key light
// His interiors (Brain's Idea Zone, Thomas's study, elevator): one bare bulb on a cord, a visible soft cone of light,
// a warm pool on the floor, dark walls falling into vignette. Characters stand inside the pool.
export const HangingBulb: React.FC<{p: [number, number, number]; ceil: number; power?: number; cone?: boolean; angle?: number; color?: string}> = ({p, ceil, power = 1, cone = true, angle = 0.62, color = '#ffd08a'}) => {
  const tgt = React.useMemo(() => { const o = new THREE.Object3D(); o.position.set(p[0], 0, p[2]); return o; }, [p[0], p[2]]);
  const coneH = p[1] - 0.05;
  // soft volumetric cone: opacity fades with height AND toward the silhouette edges (fresnel), so it never shows a
  // hard wedge outline, even when the camera is close (his cones are a faint haze, not a shape)
  const coneMat = React.useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: {col: {value: new THREE.Color('#ffd696')}, k: {value: 0.10}},
    vertexShader: `varying float vy; varying vec3 vN; varying vec3 vV;
      void main(){ vy = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 col; uniform float k; varying float vy; varying vec3 vN; varying vec3 vV;
      void main(){ float f = clamp(abs(dot(normalize(vN + 1e-5), normalize(vV + 1e-5))), 1e-3, 1.0); float edge = pow(f, 2.2); float h = pow(clamp(vy, 1e-3, 1.0), 1.6);
        vec3 c = col * k * edge * h; gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
  }), []);
  return (
    <group>
      <mesh position={[p[0], (ceil + p[1] + 0.1) / 2, p[2]]}><cylinderGeometry args={[0.006, 0.006, ceil - p[1] - 0.1, 6]} /><meshStandardMaterial color="#1a1512" /></mesh>
      <mesh position={[p[0], p[1] + 0.09, p[2]]}><cylinderGeometry args={[0.022, 0.026, 0.06, 16]} /><meshStandardMaterial color="#6b5a3e" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[p[0], p[1], p[2]]}><sphereGeometry args={[0.055, 24, 16]} /><meshStandardMaterial color="#fff1cf" emissive="#ffe2a8" emissiveIntensity={6} toneMapped={false} /></mesh>
      <primitive object={tgt} />
      <spotLight position={p} target={tgt} angle={angle} penumbra={0.75} decay={1.6} distance={9} intensity={14 * power} color={color} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={6} />
      <pointLight position={[p[0], p[1] - 0.12, p[2]]} intensity={1.1 * power} distance={4.5} decay={1.6} color={color} />
      {cone ? <mesh position={[p[0], p[1] - coneH / 2, p[2]]} material={coneMat} renderOrder={5} onUpdate={(m) => m.layers.set(3)}><cylinderGeometry args={[0.04, Math.tan(angle) * coneH * 0.82, coneH, 48, 1, true]} /></mesh> : null}
    </group>
  );
};
