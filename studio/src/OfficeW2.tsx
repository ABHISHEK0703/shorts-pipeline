// World 2.0 therapist office (same layout constants as Office.tsx so staging carries over).
// PBR: oak plank floor, plaster walls + wood wainscot, sunlit window with sheer curtains, full bookshelf,
// rounded fabric couch, leather armchair, real lamps (warm practicals), plants, rug, framed diplomas.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {useCanvasTexture} from './three-parts';
import {baked, rand} from './world';
import {Model} from './assets';

export const COUCH = {x: -0.35, z: -2.2, w: 2.7, seat: 0.45, d: 0.9};
export const SON_CHAIR = {x: 1.6, z: -1.55, seat: 0.47};
export const T_CHAIR = {x: -2.35, z: 0.55, seat: 0.45};
export const TABLE = {x: -0.35, z: -0.75};
export const CAL = {x: 1.8, y: 2.05, z: -3.17};
const BW = -3.2, H = 3.2;
type V3 = [number, number, number];
const F = (n: string) => `models/furniture/${n}.glb`;

// ---------------------------------------------------------------- material helpers
const useMats = () => useMemo(() => {
  const pl = baked('planks', [9, 9]), wl = baked('plaster', [3, 1.2]), wd = baked('wood', [1, 1]), fb = baked('fabric', [3, 2]), fb2 = baked('fabric', [1.5, 1.5]);
  return {
    floor: new THREE.MeshStandardMaterial({map: pl.map, normalMap: pl.normal, roughness: 0.55, metalness: 0}),
    wall: new THREE.MeshStandardMaterial({map: wl.map, normalMap: wl.normal, roughness: 0.92, color: '#f1e4c6'}),
    panel: new THREE.MeshStandardMaterial({map: wd.map, normalMap: wd.normal, roughness: 0.5, color: '#3f7480'}),
    trim: new THREE.MeshStandardMaterial({color: '#f7f1e6', roughness: 0.45}),
    darkwood: new THREE.MeshStandardMaterial({map: wd.map, normalMap: wd.normal, roughness: 0.45, color: '#8a6a52'}),
    couch: new THREE.MeshStandardMaterial({map: fb.map, normalMap: fb.normal, roughness: 0.95, color: '#3f8a7c'}),
    cushion: new THREE.MeshStandardMaterial({map: fb2.map, normalMap: fb2.normal, roughness: 0.95, color: '#4f9c8c'}),
    leather: new THREE.MeshStandardMaterial({color: '#8a3f2a', roughness: 0.38, metalness: 0.05}),
    brass: new THREE.MeshStandardMaterial({color: '#d9a94a', roughness: 0.25, metalness: 1}),
    black: new THREE.MeshStandardMaterial({color: '#221c20', roughness: 0.5}),
    glass: new THREE.MeshStandardMaterial({color: '#dff0ff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.25}),
  };
}, []);
const rbox = (w: number, h: number, d: number, r = 0.04) => new RoundedBoxGeometry(w, h, d, 4, r);

const M: React.FC<{g: THREE.BufferGeometry; m: THREE.Material; p: V3; r?: V3}> = ({g, m, p, r = [0, 0, 0]}) => <mesh geometry={g} material={m} position={p} rotation={r} castShadow receiveShadow />;

// ---------------------------------------------------------------- pieces
const Couch: React.FC<{mt: ReturnType<typeof useMats>}> = ({mt}) => {
  const C = COUCH;
  const g = useMemo(() => ({base: rbox(C.w + 0.3, 0.34, C.d, 0.06), seat: rbox(C.w / 3 - 0.03, 0.16, C.d - 0.12, 0.07), back: rbox(C.w / 3 - 0.05, 0.5, 0.22, 0.09), arm: rbox(0.2, 0.62, C.d, 0.08), backbase: rbox(C.w + 0.3, 0.55, 0.22, 0.06), pillow: rbox(0.42, 0.4, 0.13, 0.08), leg: new THREE.CylinderGeometry(0.03, 0.02, 0.12, 10)}), []);
  return (
    <group position={[C.x, 0, C.z]}>
      <M g={g.base} m={mt.couch} p={[0, 0.27, 0]} />
      {[-1, 0, 1].map((i) => <M key={i} g={g.seat} m={mt.cushion} p={[i * (C.w / 3), C.seat - 0.06, 0.05]} r={[0.02, 0, 0]} />)}
      <M g={g.backbase} m={mt.couch} p={[0, 0.62, -C.d / 2 + 0.11]} />
      {[-1, 0, 1].map((i) => <M key={i} g={g.back} m={mt.cushion} p={[i * (C.w / 3), 0.78, -C.d / 2 + 0.28]} r={[-0.12, 0, 0]} />)}
      {[-1, 1].map((s) => <M key={s} g={g.arm} m={mt.couch} p={[s * (C.w / 2 + 0.1), 0.46, 0]} />)}
      <M g={g.pillow} m={new THREE.MeshStandardMaterial({color: '#e8b93a', roughness: 0.9})} p={[-C.w / 2 + 0.25, 0.72, -0.12]} r={[-0.3, 0.35, 0.2]} />
      <M g={g.pillow} m={new THREE.MeshStandardMaterial({color: '#d9614a', roughness: 0.9})} p={[C.w / 2 - 0.25, 0.72, -0.12]} r={[-0.3, -0.3, -0.18]} />
      {[-1, 1].map((s) => [-1, 1].map((q) => <M key={`${s}${q}`} g={g.leg} m={mt.darkwood} p={[s * (C.w / 2 + 0.12), 0.06, q * (C.d / 2 - 0.1)]} />))}
    </group>
  );
};

const Armchair: React.FC<{mt: ReturnType<typeof useMats>}> = ({mt}) => {
  const g = useMemo(() => ({base: rbox(0.85, 0.32, 0.8, 0.06), seat: rbox(0.66, 0.14, 0.64, 0.06), back: rbox(0.85, 0.72, 0.18, 0.08), arm: rbox(0.14, 0.32, 0.8, 0.06), leg: new THREE.CylinderGeometry(0.025, 0.018, 0.14, 10)}), []);
  return (
    <group position={[T_CHAIR.x, 0, T_CHAIR.z]} rotation={[0, 0.5, 0]}>
      <M g={g.base} m={mt.leather} p={[0, 0.3, -0.05]} />
      <M g={g.seat} m={mt.leather} p={[0, T_CHAIR.seat - 0.04, -0.02]} />
      <M g={g.back} m={mt.leather} p={[0, 0.8, -0.38]} r={[-0.1, 0, 0]} />
      {[-1, 1].map((s) => <M key={s} g={g.arm} m={mt.leather} p={[s * 0.4, 0.58, -0.05]} />)}
      {[-1, 1].map((s) => [-1, 1].map((q) => <M key={`${s}${q}`} g={g.leg} m={mt.brass} p={[s * 0.36, 0.07, q * 0.33 - 0.05]} />))}
    </group>
  );
};

const WoodChair: React.FC<{mt: ReturnType<typeof useMats>}> = ({mt}) => {
  const g = useMemo(() => ({seat: rbox(0.5, 0.06, 0.48, 0.02), leg: new THREE.CylinderGeometry(0.025, 0.022, SON_CHAIR.seat - 0.06, 10), post: new THREE.CylinderGeometry(0.022, 0.022, 0.62, 10), rail: rbox(0.5, 0.07, 0.04, 0.015)}), []);
  const oak = useMemo(() => new THREE.MeshStandardMaterial({color: '#c08a56', roughness: 0.55}), []);   // light oak: the kid's dark stick legs read clearly against it
  return (
    <group position={[SON_CHAIR.x, 0, SON_CHAIR.z]}>
      <M g={g.seat} m={oak} p={[0, SON_CHAIR.seat - 0.03, 0]} />
      {[-1, 1].map((s) => [-1, 1].map((q) => <M key={`${s}${q}`} g={g.leg} m={oak} p={[s * 0.21, (SON_CHAIR.seat - 0.06) / 2, q * 0.2]} />))}
      {[-1, 1].map((s) => <M key={s} g={g.post} m={oak} p={[s * 0.21, SON_CHAIR.seat + 0.28, -0.21]} />)}
      {[0.75, 0.95, 1.05].map((y) => <M key={y} g={g.rail} m={oak} p={[0, y, -0.21]} />)}
    </group>
  );
};

const Bookshelf: React.FC<{p: V3; mt: ReturnType<typeof useMats>}> = ({p, mt}) => {
  const W = 1.5, Hs = 2.4, D = 0.38, shelves = [0.12, 0.62, 1.12, 1.62, 2.12];
  const books = useMemo(() => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const cols = ['#b8413a', '#2f5d9a', '#d8a83a', '#3f7f5a', '#6a4a8a', '#c86a3a', '#2a2a3a', '#a83a5a', '#e8e0cc', '#4a8a9a'].map((c) => new THREE.Color(c));
    const ms: THREE.Matrix4[] = [], cs: THREE.Color[] = [];
    shelves.slice(0, 4).forEach((y, si) => {
      let x = -W / 2 + 0.06; let i = 0;
      while (x < W / 2 - 0.12) {
        const k = si * 100 + i, gap = rand(k, 1) > 0.9;
        if (gap && si === 2) { x += 0.3; i++; continue; }
        const w = 0.035 + rand(k, 2) * 0.03, h = 0.26 + rand(k, 3) * 0.14, lean = rand(k, 4) > 0.93 ? 0.25 : 0;
        ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x + w / 2, y + 0.03 + h / 2, 0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -lean)), new THREE.Vector3(w, h, 0.24 + rand(k, 5) * 0.04)));
        cs.push(cols[Math.floor(rand(k, 6) * cols.length)].clone().multiplyScalar(0.8 + rand(k, 7) * 0.3));
        x += w + 0.004 + lean * 0.1; i++;
      }
    });
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({roughness: 0.7}), ms.length);
    ms.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, cs[i]); }); im.castShadow = true; im.receiveShadow = true;
    return im;
  }, []);
  const g = useMemo(() => ({side: rbox(0.05, Hs, D, 0.01), shelf: rbox(W, 0.04, D, 0.01), back: new THREE.PlaneGeometry(W, Hs)}), []);
  return (
    <group position={p}>
      {[-1, 1].map((s) => <M key={s} g={g.side} m={mt.darkwood} p={[s * W / 2, Hs / 2, 0]} />)}
      {shelves.map((y) => <M key={y} g={g.shelf} m={mt.darkwood} p={[0, y, 0]} />)}
      <mesh geometry={g.back} material={mt.panel} position={[0, Hs / 2, -D / 2 + 0.005]} receiveShadow />
      <primitive object={books} />
      <Model url={F('pottedPlant')} p={[0.45, 2.15, 0]} s={1.1} />
      <Model url={F('radio')} p={[0.35, 1.15, 0.02]} s={1.2} />
      <mesh position={[-0.4, 2.3, 0]} castShadow><sphereGeometry args={[0.13, 24, 16]} /><meshStandardMaterial color="#3f7fb8" roughness={0.4} /></mesh>
      <mesh position={[-0.4, 2.16, 0]}><cylinderGeometry args={[0.03, 0.08, 0.05, 16]} /><primitive object={mt.brass} attach="material" /></mesh>
    </group>
  );
};

const WindowWithLight: React.FC<{mt: ReturnType<typeof useMats>}> = ({mt}) => {
  const view = useCanvasTexture(512, 512, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#5aa8ec'); sky.addColorStop(0.6, '#bfe0f6'); sky.addColorStop(1, '#e6f2dc');
    g.fillStyle = sky; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 14; k++) { const x = rand(k, 1) * 512, r = 40 + rand(k, 2) * 70; g.fillStyle = k % 2 ? '#5f9e52' : '#79b664'; g.beginPath(); g.arc(x, 430 + rand(k, 3) * 40, r, 0, 7); g.fill(); }
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(150, 120, 90, 26, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(360, 80, 70, 20, 0, 0, 7); g.fill();
  }, []);
  const curtain = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.6, 2.2, 48, 1); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 30) * 0.035);
    g.computeVertexNormals(); return g;
  }, []);
  const cmat = useMemo(() => new THREE.MeshStandardMaterial({color: '#fbf3e4', roughness: 0.9, side: THREE.DoubleSide}), []);   // opaque: a translucent sheer over the glass shimmered (fine fold stripes + self-shadow grid)
  const g = useMemo(() => ({frameV: new THREE.BoxGeometry(0.08, 1.75, 0.12), frameH: new THREE.BoxGeometry(1.6, 0.08, 0.12), sill: new THREE.BoxGeometry(1.85, 0.06, 0.26), /* square edges: rounded bevels inked as dashes */ rod: new THREE.CylinderGeometry(0.018, 0.018, 2.4, 10)}), []);
  return (
    <group position={[-3.4, 0.15, BW + 0.02]}>   {/* raised clear of the wainscot cap (it cut through the lower pane) */}
      <mesh position={[0, 1.8, 0.0]}><planeGeometry args={[1.6, 1.75]} /><meshBasicMaterial map={view} toneMapped={false} /></mesh>   {/* 2 cm off the wall: at -0.02 it was coplanar with the wall -> z-fighting shimmer */}
      {[-0.8, 0, 0.8].map((x) => <mesh key={x} geometry={g.frameV} material={mt.trim} position={[x, 1.8, 0.075]} />)}
      {[0.93, 1.8, 2.67].map((y) => <mesh key={y} geometry={g.frameH} material={mt.trim} position={[0, y, 0.075]} />)}   {/* bars fully in front of the glass picture (intersection was jagged); no shadow on the bars: acne scalloped their undersides */}
      <M g={g.sill} m={mt.trim} p={[0, 0.9, 0.1]} />
      <mesh geometry={g.rod} material={mt.brass} position={[0, 2.85, 0.16]} rotation={[0, 0, Math.PI / 2]} />
      {[-1, 1].map((s) => <mesh key={s} geometry={curtain} material={cmat} position={[s * 1.14, 1.75, 0.16]} onUpdate={(m) => { m.receiveShadow = false; }} />)}   {/* beside the glass, never over it */}
      <Model url={F('plantSmall1')} p={[-0.5, 0.93, 0.1]} s={2.4} />
      <Model url={F('plantSmall2')} p={[0.45, 0.93, 0.1]} s={2.4} />
    </group>
  );
};

const Framed: React.FC<{p: V3; w: number; h: number; k: string; draw: (g: CanvasRenderingContext2D) => void; mt: ReturnType<typeof useMats>; gold?: boolean}> = ({p, w, h, k, draw, mt, gold}) => {
  const tex = useCanvasTexture(Math.round(w * 400), Math.round(h * 400), draw, [k]);
  const fr = useMemo(() => rbox(w + 0.08, h + 0.08, 0.04, 0.01), [w, h]);
  return (
    <group position={p}>
      <mesh geometry={fr} material={gold ? mt.brass : mt.black} castShadow />
      <mesh position={[0, 0, 0.022]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} roughness={0.6} /></mesh>
    </group>
  );
};

// ---------------------------------------------------------------- the set
export const ReportCard: React.FC<{grade: string}> = ({grade}) => {
  const tex = useCanvasTexture(300, 400, (g) => {
    g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, 300, 400); g.fillStyle = '#3f6fd1'; g.fillRect(0, 0, 300, 60);
    g.fillStyle = '#ffffff'; g.font = 'bold 34px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('REPORT', 150, 44);
    g.fillStyle = '#b9b3a6'; for (let i = 0; i < 5; i++) g.fillRect(30, 90 + i * 34, 140, 10);
    g.fillStyle = grade === 'F' ? '#d9302b' : '#2e9a4e'; g.font = 'bold 190px Poppins, sans-serif'; g.fillText(grade, 205, 330);
    g.lineWidth = 10; g.strokeStyle = g.fillStyle; g.beginPath(); g.ellipse(205, 268, 92, 104, 0, 0, 7); g.stroke();
  }, [grade]);
  return <mesh position={[TABLE.x + 0.35, 0.475, TABLE.z + 0.05]} rotation={[-Math.PI / 2, 0, -0.25]} receiveShadow><planeGeometry args={[0.3, 0.4]} /><meshStandardMaterial map={tex} roughness={0.8} /></mesh>;
};

// soft daylight beams slanting in from the window (additive haze slabs, fade at their edges)
const SunShafts: React.FC = () => {
  const mat = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 4; const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, 'rgba(255,244,214,0)'); gr.addColorStop(0.5, 'rgba(255,244,214,0.10)'); gr.addColorStop(1, 'rgba(255,244,214,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 4); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({map: tx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false});
  }, []);
  return <group position={[-3.4, 2.0, BW + 0.1]} rotation={[0.62, 0.55, 0]}>{[-0.45, 0, 0.45].map((x) => <mesh key={x} position={[x, -1.4, 0]} material={mat} onUpdate={(m) => m.layers.set(3)}><planeGeometry args={[0.42, 3.4]} /></mesh>)}</group>;
};
// ceiling fan, slowly turning (every Indian school office has one)
const CeilingFan: React.FC<{t: number}> = ({t}) => (
  <group position={[-0.6, H, -0.4]}>
    <mesh position={[0, -0.18, 0]}><cylinderGeometry args={[0.015, 0.015, 0.36, 8]} /><meshStandardMaterial color="#d8d4cc" /></mesh>
    <group position={[0, -0.4, 0]} rotation={[0, t * 5.5, 0]}>
      <mesh castShadow><cylinderGeometry args={[0.1, 0.12, 0.1, 24]} /><meshStandardMaterial color="#e9e5dc" roughness={0.4} metalness={0.3} /></mesh>
      {[0, 1, 2].map((k) => <mesh key={k} rotation={[0, (k * 2 * Math.PI) / 3, 0.06]} position={[Math.cos((k * 2 * Math.PI) / 3) * 0.45, 0, -Math.sin((k * 2 * Math.PI) / 3) * 0.45]} castShadow><boxGeometry args={[0.7, 0.012, 0.13]} /><meshStandardMaterial color="#efe9dd" roughness={0.5} /></mesh>)}
    </group>
  </group>
);
// principal's office cues: notice board with pinned sheets, globe, desk nameplate
const SchoolDetails: React.FC<{mt: ReturnType<typeof useMats>}> = ({mt}) => {
  const board = useCanvasTexture(512, 360, (g) => {
    g.fillStyle = '#b98a5a'; g.fillRect(0, 0, 512, 360); g.fillStyle = 'rgba(80,50,20,0.25)'; for (let i = 0; i < 2500; i++) g.fillRect(rand(i, 7) * 512, rand(i, 8) * 360, 2, 2);
    const sheets: [number, number, string, string][] = [[30, 30, '#fbf7ee', 'TIMETABLE'], [200, 50, '#fff3a8', 'SPORTS DAY'], [350, 30, '#d9ecff', 'EXAMS'], [60, 190, '#ffd9d9', 'PTM'], [240, 200, '#fbf7ee', 'NOTICE']];
    for (const [x, y, c, txt] of sheets) { g.fillStyle = c; g.fillRect(x, y, 130, 140); g.fillStyle = '#2f2a4a'; g.font = 'bold 18px sans-serif'; g.fillText(txt, x + 10, y + 30); g.fillStyle = '#b9b2a2'; for (let r = 0; r < 4; r++) g.fillRect(x + 10, y + 50 + r * 18, 100 - r * 12, 6); g.fillStyle = '#d9483b'; g.beginPath(); g.arc(x + 65, y + 8, 7, 0, 7); g.fill(); }
  }, []);
  const plate = useCanvasTexture(256, 64, (g) => { g.fillStyle = '#2b2620'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#e8c25a'; g.font = 'bold 30px serif'; g.textAlign = 'center'; g.fillText('PRINCIPAL', 128, 44); }, []);
  const globe = useCanvasTexture(256, 128, (g) => { g.fillStyle = '#3f86c9'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#6fb35a'; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(rand(k, 3) * 256, 20 + rand(k, 4) * 88, 14 + rand(k, 5) * 26, 10 + rand(k, 6) * 18, 0, 0, 7); g.fill(); } }, []);
  return (
    <group>
      <group position={[4.97, 1.6, -1.6]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh><boxGeometry args={[1.5, 1.05, 0.04]} /><meshStandardMaterial color="#4a3020" roughness={0.6} /></mesh>   {/* plain: wood grain streaked on the thin edge */}
        <mesh position={[0, 0, 0.022]}><planeGeometry args={[1.4, 0.96]} /><meshStandardMaterial map={board} roughness={0.95} /></mesh>
      </group>
      <group position={[-3.22, 0.53, -0.1]}>
        <mesh position={[0, 0, 0]} rotation={[0, 0.4, 0.35]} castShadow><sphereGeometry args={[0.13, 32, 20]} /><meshStandardMaterial map={globe} roughness={0.4} /></mesh>
        <mesh position={[0, -0.16, 0]}><cylinderGeometry args={[0.02, 0.07, 0.09, 16]} /><meshStandardMaterial color="#d9a94a" metalness={1} roughness={0.3} /></mesh>
      </group>
      <mesh position={[-2.98, 0.37, 0.1]} rotation={[-0.25, 0.7, 0]}><boxGeometry args={[0.3, 0.075, 0.02]} /><meshStandardMaterial map={plate} roughness={0.35} /></mesh>
    </group>
  );
};

export const OfficeSet: React.FC<{t: number; week: number; grade: string; table?: boolean}> = ({t, week, grade, table = false}) => {
  const mt = useMats();
  const cal = useCanvasTexture(300, 360, (g) => {
    g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, 300, 360); g.fillStyle = '#d9483b'; g.fillRect(0, 0, 300, 90);
    g.fillStyle = '#fff'; g.font = 'bold 50px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('WEEK', 150, 66);
    g.fillStyle = '#2f2a4a'; g.font = 'bold 190px Poppins, sans-serif'; g.fillText(String(week), 150, 300);
  }, [week]);
  const rug = useCanvasTexture(1024, 720, (g) => {
    g.fillStyle = '#9a3a3e'; g.fillRect(0, 0, 1024, 720);
    g.strokeStyle = '#e8c27a'; g.lineWidth = 26; g.strokeRect(40, 40, 944, 640); g.strokeStyle = '#2a3560'; g.lineWidth = 16; g.strokeRect(96, 96, 832, 528);
    g.fillStyle = '#e8c27a'; for (const [x, y] of [[512, 360], [300, 360], [724, 360]]) { g.beginPath(); g.moveTo(x, y - 100); g.lineTo(x + 80, y); g.lineTo(x, y + 100); g.lineTo(x - 80, y); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < 4000; i++) g.fillRect(rand(i, 1) * 1024, rand(i, 2) * 720, 2, 2);
  }, []);
  const fbN = baked('fabric', [8, 6]).normal;
  const tableG = useMemo(() => ({top: rbox(1.3, 0.06, 0.7, 0.02), leg: new THREE.CylinderGeometry(0.03, 0.025, 0.42, 10), tissue: rbox(0.24, 0.13, 0.13, 0.015), glassG: new THREE.CylinderGeometry(0.045, 0.04, 0.15, 20), mag: rbox(0.28, 0.012, 0.36, 0.004)}), []);
  const room = useMemo(() => ({wain: rbox(10, 1.0, 0.04, 0.005), cap: rbox(10, 0.05, 0.07, 0.01), base: rbox(10, 0.12, 0.03, 0.005), crown: rbox(10, 0.1, 0.08, 0.02), panelInset: rbox(0.9, 0.7, 0.02, 0.01)}), []);
  return (
    <group>
      {/* light: warm sun through the window + a soft interior fill + warm lamp practicals */}
      {/* Ricks Clips interior: bare bulbs on cords over each character group, dark walls, warm pools on the floor */}
      {/* late-morning school day: sun pouring through the big window, bright sky bounce, warm floor bounce */}
      <directionalLight position={[-9, 6.5, -6]} intensity={3.0} color="#fff0d6" castShadow shadow-intensity={0.5} shadow-normalBias={0.035} shadow-mapSize={[2048, 2048]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-bias={-0.0004} />
      <hemisphereLight args={['#dfefff', '#a07a58', 0.5]} />
      <pointLight position={[0.5, 1.7, 1.6]} intensity={1.1} distance={6} color="#fff6e8" />
      <SunShafts />
      <CeilingFan t={t} />
      <SchoolDetails mt={mt} />
      {/* shell */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} material={mt.floor} receiveShadow><planeGeometry args={[10, 9]} /></mesh>
      <mesh position={[0, H / 2, BW]} material={mt.wall} receiveShadow><planeGeometry args={[10, H]} /></mesh>
      <mesh position={[5, H / 2, 1]} rotation={[0, -Math.PI / 2, 0]} material={mt.wall} receiveShadow><planeGeometry args={[9, H]} /></mesh>
      <mesh position={[-5, H / 2, 1]} rotation={[0, Math.PI / 2, 0]} material={mt.wall} receiveShadow><planeGeometry args={[9, H]} /></mesh>
      <mesh position={[0, H, 1]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[10, 9]} /><meshStandardMaterial color="#fbf6ec" side={THREE.DoubleSide} /></mesh>
      {/* wainscot panelling, chair rail, baseboard, crown */}
      <mesh geometry={room.wain} material={mt.panel} position={[0, 0.5, BW + 0.02]} receiveShadow />
      {Array.from({length: 10}, (_, i) => <mesh key={i} geometry={room.panelInset} material={mt.panel} position={[-4.5 + i, 0.52, BW + 0.05]} castShadow />)}
      <mesh geometry={room.cap} material={mt.trim} position={[0, 1.02, BW + 0.04]} castShadow />
      <mesh geometry={room.base} material={mt.trim} position={[0, 0.06, BW + 0.05]} />
      <mesh geometry={room.crown} material={mt.trim} position={[0, H - 0.05, BW + 0.04]} />
      <WindowWithLight mt={mt} />
      <Bookshelf p={[3.95, 0, BW + 0.22]} mt={mt} />
      {/* diplomas, art, clock, calendar */}
      <Framed mt={mt} gold k="d1" p={[-1.3, 1.95, BW + 0.03]} w={0.6} h={0.45} draw={(g) => { g.fillStyle = '#fbf3df'; g.fillRect(0, 0, 240, 180); g.fillStyle = '#2f2a4a'; g.font = 'bold 26px serif'; g.textAlign = 'center'; g.fillText('DIPLOMA', 120, 50); g.fillStyle = '#b9a98a'; g.fillRect(40, 80, 160, 8); g.fillRect(60, 104, 120, 8); g.fillStyle = '#d9483b'; g.beginPath(); g.arc(190, 145, 18, 0, 7); g.fill(); }} />
      <Framed mt={mt} k="d2" p={[-0.35, 2.0, BW + 0.03]} w={0.6} h={0.6} draw={(g) => { g.fillStyle = '#123b5a'; g.fillRect(0, 0, 240, 240); g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(120, 30); g.lineTo(200, 60); g.lineTo(190, 150); g.lineTo(120, 210); g.lineTo(50, 150); g.lineTo(40, 60); g.closePath(); g.fill(); g.fillStyle = '#123b5a'; g.beginPath(); g.arc(120, 110, 34, Math.PI, 0); g.fill(); for (let k = 0; k < 7; k++) { const a = Math.PI + (k + 0.5) * Math.PI / 7; g.fillRect(120 + Math.cos(a) * 44 - 3, 110 + Math.sin(a) * 44 - 3, 6, 6); } g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.fillText('SUNRISE', 120, 160); g.font = 'bold 12px sans-serif'; g.fillText('PUBLIC SCHOOL', 120, 180); }} />
      <Framed mt={mt} gold k="d3" p={[0.6, 1.95, BW + 0.03]} w={0.6} h={0.45} draw={(g) => { g.fillStyle = '#fbf3df'; g.fillRect(0, 0, 240, 180); g.fillStyle = '#2f2a4a'; g.font = 'bold 22px serif'; g.textAlign = 'center'; g.fillText('CERTIFICATE', 120, 50); g.fillStyle = '#b9a98a'; g.fillRect(40, 80, 160, 8); g.fillRect(60, 104, 120, 8); g.fillStyle = '#e8b93a'; g.beginPath(); g.arc(190, 145, 18, 0, 7); g.fill(); }} />
      <group position={[-0.35, 2.75, BW + 0.04]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.2, 0.2, 0.05, 40]} /><primitive object={mt.brass} attach="material" /></mesh>
        <mesh position={[0, 0, 0.027]}><circleGeometry args={[0.175, 40]} /><meshStandardMaterial color="#fbf7ee" /></mesh>
        <mesh position={[0, 0.06, 0.03]}><boxGeometry args={[0.012, 0.12, 0.005]} /><meshStandardMaterial color="#221c20" /></mesh>
        <mesh position={[0.04, 0, 0.032]} rotation={[0, 0, (t * 0.5) % 6.28]}><boxGeometry args={[0.1, 0.012, 0.005]} /><meshStandardMaterial color="#221c20" /></mesh>
      </group>
      <group position={[CAL.x, CAL.y, CAL.z]}>
        <mesh castShadow><boxGeometry args={[0.62, 0.74, 0.02]} /><meshStandardMaterial color="#2f2a4a" /></mesh>
        <mesh position={[0, 0, 0.012]}><planeGeometry args={[0.58, 0.7]} /><meshStandardMaterial map={cal} roughness={0.7} /></mesh>
      </group>
      <Couch mt={mt} />
      <Armchair mt={mt} />
      <WoodChair mt={mt} />
      {/* side table + lamp at couch end, floor lamp by the window */}
      <group position={[COUCH.x - COUCH.w / 2 - 0.55, 0, COUCH.z]}>
        <mesh geometry={rbox(0.5, 0.56, 0.5, 0.02)} material={mt.darkwood} position={[0, 0.28, 0]} castShadow receiveShadow />
        <Model url={F('lampRoundTable')} p={[0, 0.56, 0]} s={2.3} />
        <Model url={F('books')} p={[0.12, 0.56, 0.1]} s={1.8} />
      </group>
      <Model url={F('lampRoundFloor')} p={[2.6, 0, -2.6]} s={2.2} />
      <Model url={F('pottedPlant')} p={[-4.3, 0, -2.6]} s={2.6} />
      <Model url={F('pottedPlant')} p={[2.75, 0, -2.3]} s={2.0} r={[0, 1.4, 0]} />
      <Model url={F('pottedPlant')} p={[-4.3, 0, 2.2]} s={2.3} r={[0, 2.2, 0]} />
      {/* rug + coffee table dressing */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[TABLE.x, 0.008, TABLE.z + 0.2]} receiveShadow><planeGeometry args={[3.4, 2.4]} /><meshStandardMaterial map={rug} normalMap={fbN} roughness={0.98} /></mesh>
      {/* coffee table ONLY for the report-card close-up: in every other shot it hid the seated family's legs */}
      {table ? <group position={[TABLE.x, 0, TABLE.z]}>
        <mesh geometry={tableG.top} material={mt.darkwood} position={[0, 0.44, 0]} castShadow receiveShadow />
        {[-1, 1].map((s) => [-1, 1].map((q) => <mesh key={`${s}${q}`} geometry={tableG.leg} material={mt.darkwood} position={[s * 0.56, 0.21, q * 0.27]} castShadow />))}
        <mesh geometry={tableG.tissue} position={[-0.42, 0.535, -0.05]} castShadow><meshStandardMaterial color="#7fb5e0" roughness={0.6} /></mesh>
        <mesh position={[-0.42, 0.62, -0.05]}><boxGeometry args={[0.08, 0.06, 0.03]} /><meshStandardMaterial color="#ffffff" roughness={0.9} /></mesh>
        <mesh geometry={tableG.glassG} material={mt.glass} position={[-0.05, 0.55, 0.14]} />
        <mesh geometry={tableG.mag} position={[0.05, 0.476, -0.18]} rotation={[0, 0.3, 0]} castShadow><meshStandardMaterial color="#d9614a" roughness={0.5} /></mesh>
      </group> : null}
      {table ? <ReportCard grade={grade} /> : null}
      {/* therapist's side table: mug + notepad */}
      <group position={[T_CHAIR.x - 0.75, 0, T_CHAIR.z - 0.55]}>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow><cylinderGeometry args={[0.26, 0.26, 0.04, 40]} /><primitive object={mt.darkwood} attach="material" /></mesh>
        <mesh position={[0, 0.15, 0]} castShadow><cylinderGeometry args={[0.03, 0.05, 0.3, 12]} /><primitive object={mt.brass} attach="material" /></mesh>
        <mesh position={[0.07, 0.37, 0]} castShadow><cylinderGeometry args={[0.045, 0.04, 0.1, 20]} /><meshStandardMaterial color="#f2efe8" roughness={0.35} /></mesh>
        <mesh position={[-0.09, 0.326, 0.05]} rotation={[0, 0.4, 0]} castShadow><boxGeometry args={[0.18, 0.012, 0.24]} /><meshStandardMaterial color="#f6e7a0" roughness={0.8} /></mesh>
      </group>
    </group>
  );
};
