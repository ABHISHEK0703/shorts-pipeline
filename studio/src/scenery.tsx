// Scenery kit for production backgrounds: painted sky + clouds, layered hazy mountains, textured ground,
// telegraph poles with sagging wires, deterministic scatter of real tree/rock/bush models.
// Goal: no empty frame. Foreground detail, a busy mid-ground, and depth layers fading into haze.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCanvasTexture, Box, Cyl} from './three-parts';
import {Model, M} from './assets';
import {NOINK} from './lib/ink';

type V3 = [number, number, number];
const rand = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** gradient sky dome with a soft sun glow; `top`/`horizon` colours set the time of day */
export const SkyDome: React.FC<{top?: string; horizon?: string; sunDir?: V3; sun?: string}> = ({top = '#5fa8e6', horizon = '#ffe1b0', sunDir = [-0.55, 0.28, -0.8], sun = '#fff2c8'}) => {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {top: {value: new THREE.Color(top)}, hor: {value: new THREE.Color(horizon)}, sunC: {value: new THREE.Color(sun)}, sunD: {value: new THREE.Vector3(...sunDir).normalize()}},
    vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunC; uniform vec3 sunD; varying vec3 vd;
      void main(){ float h = clamp(vd.y, -0.1, 1.0); vec3 c = mix(hor, top, pow(clamp(h*1.6,0.0,1.0), 0.7));
      float s = max(dot(normalize(vd), sunD), 0.0); c += sunC * (pow(s, 40.0) * 0.9 + pow(s, 6.0) * 0.25);
      gl_FragColor = vec4(c, 1.0); }`,
  }), [top, horizon, sun, sunDir]);
  return <mesh material={mat} onUpdate={(m) => m.layers.set(NOINK)}><sphereGeometry args={[300, 32, 16]} /></mesh>;
};

/** painted cumulus clouds as camera-facing sprites far away */
export const Clouds: React.FC<{n?: number; cam: V3; seed?: number; drift?: number; t?: number; wispy?: boolean}> = ({n = 9, cam, seed = 1, drift = 0.6, t = 0, wispy = false}) => {
  const tex = useCanvasTexture(512, 320, (g) => {
    // soft volumetric cumulus: many overlapping puffs, lit from the top, shaded lavender underneath, feathered edges
    g.clearRect(0, 0, 512, 320);
    for (let k = 0; k < 46; k++) {
      const x = 80 + rand(k, 41) * 350, y = 120 + rand(k, 42) * 130 - Math.sin(((x - 80) / 350) * Math.PI) * 70, r = 28 + rand(k, 43) * 52;
      const gr = g.createRadialGradient(x - r * 0.2, y - r * 0.35, r * 0.1, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(246,240,244,0.85)'); gr.addColorStop(0.85, 'rgba(214,204,224,0.45)'); gr.addColorStop(1, 'rgba(214,204,224,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'destination-in'; const fade = g.createLinearGradient(0, 230, 0, 300); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fade; g.fillRect(0, 0, 512, 320);
  }, []);
  return (
    <>
      {Array.from({length: n}, (_, i) => {
        const a = (rand(i, seed) - 0.5) * 2.6 - Math.PI / 2 - 0.2, d = 120 + rand(i, seed + 1) * 60;
        const p: V3 = [cam[0] + Math.cos(a) * d + t * drift, 26 + rand(i, seed + 2) * 30, cam[2] + Math.sin(a) * d];
        const sc = 30 + rand(i, seed + 3) * 30;
        return (
          <mesh key={i} position={p} rotation={[0, Math.atan2(cam[0] - p[0], cam[2] - p[2]), 0]} scale={wispy ? [sc * 2.4, sc * 0.3, 1] : [sc, sc * 0.625, 1]} onUpdate={(m) => m.layers.set(NOINK)} renderOrder={-1}>
            <planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent depthWrite={false} fog={false} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
};

/** layered mountain ridges: each layer lighter + bluer (aerial perspective) */
export const Mountains: React.FC<{center?: V3; radius?: number; colors?: string[]; seed?: number}> = ({center = [0, 0, 0], radius = 140, colors = ['#7d93b8', '#93a7c6', '#b1c0d6'], seed = 3}) => {
  const geos = useMemo(() => colors.map((_, li) => {
    const R = radius + li * 35, pts: number[] = [], idx: number[] = [], N = 160;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      let h = 0; for (let o = 1; o <= 5; o++) h += Math.sin(a * (3 + o * 2.3) + seed * o + li * 1.7) / o;
      h = 10 + li * 6 + Math.abs(h) * (16 + li * 8);
      pts.push(Math.cos(a) * R, -2, Math.sin(a) * R, Math.cos(a) * R, h, Math.sin(a) * R);
      if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); return g;
  }), [radius, colors, seed]);
  return (
    <group position={center}>
      {geos.map((g, i) => <mesh key={i} geometry={g} renderOrder={-1 - i} onUpdate={(m) => m.layers.set(NOINK)}><meshBasicMaterial color={colors[i]} side={THREE.DoubleSide} fog={false} toneMapped={false} /></mesh>)}
    </group>
  );
};

/** grass ground with painted variation (patches, blade strokes) and an optional dirt band */
export const Ground: React.FC<{size?: number; grass?: string; repeat?: number}> = ({size = 400, grass = '#7fb85a', repeat = 60}) => {
  const tex = useCanvasTexture(512, 512, (g) => {
    g.fillStyle = grass; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) { const x = rand(i, 1) * 512, y = rand(i, 2) * 512, r = 20 + rand(i, 3) * 60; g.fillStyle = rand(i, 4) > 0.5 ? 'rgba(60,110,40,0.14)' : 'rgba(200,220,120,0.12)'; g.beginPath(); g.ellipse(x, y, r, r * 0.6, rand(i, 5) * 3, 0, 7); g.fill(); }
    g.lineWidth = 2;
    for (let i = 0; i < 1400; i++) { const x = rand(i, 6) * 512, y = rand(i, 7) * 512; g.strokeStyle = rand(i, 8) > 0.5 ? 'rgba(50,95,35,0.35)' : 'rgba(190,225,120,0.35)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand(i, 9) - 0.5) * 6, y - 6 - rand(i, 10) * 8); g.stroke(); }
  }, [grass], [repeat, repeat]);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[size, size]} /><meshStandardMaterial map={tex} /></mesh>;
};

/** gravel railway bed under a path (wider than the sleepers, darker edges) */
export const Ballast: React.FC<{pts: V3[]; width?: number}> = ({pts, width = 2.4}) => {
  const tex = useCanvasTexture(256, 256, (g) => {
    g.fillStyle = '#9b9187'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) { const x = rand(i, 11) * 256, y = rand(i, 12) * 256, r = 1 + rand(i, 13) * 3.5; const v = 110 + rand(i, 14) * 90; g.fillStyle = `rgb(${v},${v - 8},${v - 16})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  }, [], [1, 20]);
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const N = 200, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = curve.getPointAt(u), t = curve.getTangentAt(u), n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      for (const [s, h] of [[-1, 0.0], [-0.72, 0.09], [0.72, 0.09], [1, 0.0]] as const) { pos.push(p.x + n.x * s * width, h + 0.005, p.z + n.z * s * width); uv.push((s + 1) / 2, u * 20); }
      if (i < N) for (let k = 0; k < 3; k++) { const a = i * 4 + k, b = a + 4; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }, [pts, width]);
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial map={tex} /></mesh>;
};

/** telegraph poles along a path with sagging wires between them */
export const TelegraphLine: React.FC<{pts: V3[]; offset?: number; every?: number}> = ({pts, offset = 3.2, every = 9}) => {
  const poles = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const L = curve.getLength(), out: V3[] = [];
    for (let s = 0; s <= L; s += every) { const u = s / L, p = curve.getPointAt(u), t = curve.getTangentAt(u); out.push([p.x + t.z * offset, 0, p.z - t.x * offset]); }
    return out;
  }, [pts, offset, every]);
  const wires = useMemo(() => {
    const segs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < poles.length - 1; i++) for (const dx of [-0.35, 0.35]) {
      const a = poles[i], b = poles[i + 1], arr: number[] = [];
      for (let k = 0; k <= 12; k++) { const u = k / 12; arr.push(a[0] + (b[0] - a[0]) * u + dx * 0, 4.55 - Math.sin(u * Math.PI) * 0.45, a[2] + (b[2] - a[2]) * u + dx); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); segs.push(g);
    }
    return segs;
  }, [poles]);
  return (
    <group>
      {poles.map((p, i) => (
        <group key={i} position={p}>
          <Cyl p={[0, 2.4, 0]} r1={0.09} r2={0.11} h={4.8} c="#6a4a33" />
          <Box p={[0, 4.55, 0]} s={[0.12, 0.1, 1.0]} c="#5a3d2a" />
          {[-0.4, -0.15, 0.15, 0.4].map((z) => <Cyl key={z} p={[0, 4.65, z]} r1={0.04} h={0.12} c="#dfe7ef" />)}
        </group>
      ))}
      {wires.map((g, i) => <primitive key={i} object={new THREE.Line(g, new THREE.LineBasicMaterial({color: '#2b2630'}))} />)}
    </group>
  );
};

/** deterministic scatter of real models in a ring/box, keeping a clear corridor (e.g. the track) */
export const Scatter: React.FC<{items: {url: string; fit: number; w?: number; tint?: string}[]; n: number; area: [number, number, number, number]; avoid?: (x: number, z: number) => boolean; seed?: number}> =
  ({items, n, area, avoid, seed = 7}) => {
  const placed = useMemo(() => {
    const out: {url: string; p: V3; ry: number; fit: number; tint?: string}[] = [];
    const W = items.reduce((a, b) => a + (b.w ?? 1), 0);
    for (let i = 0; out.length < n && i < n * 6; i++) {
      const x = area[0] + rand(i, seed) * (area[1] - area[0]), z = area[2] + rand(i, seed + 1) * (area[3] - area[2]);
      if (avoid && avoid(x, z)) continue;
      let r = rand(i, seed + 2) * W, k = 0; while (r > (items[k].w ?? 1)) { r -= items[k].w ?? 1; k++; }
      out.push({url: items[k].url, tint: items[k].tint, p: [x, 0, z], ry: rand(i, seed + 3) * 6.28, fit: items[k].fit * (0.75 + rand(i, seed + 4) * 0.5)});
    }
    return out;
  }, [items, n, area, avoid, seed]);
  return <>{placed.map((o, i) => <Model key={i} url={o.url} p={o.p} r={[0, o.ry, 0]} fit={o.fit} tint={o.tint} />)}</>;
};

export const NATURE = [
  {url: M.prop('tree_oak'), fit: 5.5, w: 3}, {url: M.prop('tree_pine'), fit: 6.5, w: 3}, {url: M.prop('tree_pine_tall'), fit: 8, w: 2},
  {url: M.prop('tree_fat'), fit: 4.5, w: 2}, {url: M.prop('bush'), fit: 0.9, w: 4}, {url: M.prop('bush_large'), fit: 1.4, w: 3},
  {url: M.prop('rock_large'), fit: 1.2, w: 1.5}, {url: M.prop('rock_small'), fit: 0.4, w: 2}, {url: M.prop('flower_red'), fit: 0.35, w: 3}, {url: M.prop('stump'), fit: 0.4, w: 1},
];
