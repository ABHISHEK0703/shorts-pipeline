import React from 'react';
import * as THREE from 'three';
import {Box, Crate, Cyl, Drum, useCanvasTexture} from './three-parts';
import {Bomber} from './Bomber';

// Hangar: 44 wide (x -22..22), 52 deep (z -40..12), 15 high. Big open door on the LEFT wall lets the low sun in.
export const SUN_DIR = new THREE.Vector3(-1, 0.62, 0.35).normalize();
export const PLANE_POS: [number, number, number] = [5.5, 0, -14];
export const BOARD = {x: -1.75, z: -0.4, w: 2.2, y0: 1.0};

const MAP_W = 1024, MAP_H = 740;
export const ENG_MAP = [[232, 320], [356, 306], [668, 306], [792, 320]];
type Dot = {x: number; y: number; g: string; r: number};
export const MAP_DOTS: Dot[] = (() => {
  let seed = 11;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const out: Dot[] = [];
  const onEng = (x: number, y: number) => ENG_MAP.some(([ex, ey]) => Math.abs(x - ex) < 46 && Math.abs(y - ey) < 72);
  const add = (n: number, f: () => [number, number], g: string) => {
    let k = 0;
    while (k < n) {
      const [x, y] = f();
      if (onEng(x, y)) continue;
      out.push({x, y, g, r: rnd()});
      k++;
    }
  };
  const wing = (): [number, number] => [rnd() < 0.5 ? 100 + rnd() * 350 : 574 + rnd() * 350, 340 + rnd() * 40];
  const fus = (): [number, number] => [492 + rnd() * 40, 130 + rnd() * 520];
  const tail = (): [number, number] => [rnd() < 0.5 ? 360 + rnd() * 120 : 544 + rnd() * 120, 618 + rnd() * 30];
  add(16, wing, 'a'); add(16, fus, 'a'); add(7, tail, 'a');
  add(24, wing, 'b');
  add(16, tail, 'c');
  return out;
})();

export function drawMap(ctx: CanvasRenderingContext2D, dotA: (g: string, r: number) => number, armor: number, glow: number, t: number) {
  ctx.fillStyle = '#f2e6c9';
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  ctx.strokeStyle = '#dccba7';
  ctx.lineWidth = 2;
  for (let x = 0; x < MAP_W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, MAP_H); ctx.stroke(); }
  for (let y = 0; y < MAP_H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP_W, y); ctx.stroke(); }
  const ink = '#2f2a4a';
  const shape = (pts: number[][]) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = '#e4e8f1'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke(); };
  shape([[80, 360], [480, 290], [544, 290], [944, 360], [944, 386], [544, 372], [480, 372], [80, 386]]);
  shape([[350, 632], [490, 606], [534, 606], [674, 632], [674, 652], [534, 646], [480, 646], [350, 652]]);
  ctx.beginPath(); ctx.roundRect(482, 70, 60, 600, [30, 30, 24, 24]); ctx.fillStyle = '#e4e8f1'; ctx.fill(); ctx.stroke();
  for (const [ex, ey] of ENG_MAP) {
    ctx.beginPath(); ctx.roundRect(ex - 26, ey - 76, 52, 116, 20); ctx.fillStyle = '#e4e8f1'; ctx.fill(); ctx.lineWidth = 7; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex - 44, ey - 82); ctx.lineTo(ex + 44, ey - 82); ctx.stroke();
    if (glow > 0) {
      ctx.save();
      ctx.shadowColor = '#ff5a3c'; ctx.shadowBlur = 26;
      ctx.strokeStyle = `rgba(255,80,50,${glow * (0.6 + 0.4 * Math.sin(t * 7))})`;
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.roundRect(ex - 32, ey - 84, 64, 132, 22); ctx.stroke();
      ctx.restore();
    }
    if (armor > 0) {
      const a = Math.min(1, armor);
      const dy = (1 - a) * -80;
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.roundRect(ex - 36, ey - 86 + dy, 72, 136, 12);
      ctx.fillStyle = '#8b93ab'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = '#1c1722'; ctx.stroke();
      ctx.fillStyle = '#dfe3ee';
      for (const yy of [-64, 26]) for (const xx of [-22, 22]) { ctx.beginPath(); ctx.arc(ex + xx, ey + yy + dy, 5, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
  }
  for (const d of MAP_DOTS) {
    const a = dotA(d.g, d.r);
    if (a <= 0) continue;
    const rad = 12 * (a < 1 ? 1 + (1 - a) * 0.8 : 1);
    ctx.globalAlpha = Math.min(1, a * 2);
    ctx.beginPath(); ctx.arc(d.x, d.y, rad, 0, 7); ctx.fillStyle = '#d8352a'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#7a1a1a'; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = ink;
  ctx.font = 'bold 40px Poppins, sans-serif';
  ctx.fillText('HITS ON RETURNING PLANES', 34, 52);
  // pinned corners
  for (const [x, y] of [[18, 18], [MAP_W - 18, 18], [18, MAP_H - 18], [MAP_W - 18, MAP_H - 18]]) { ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fillStyle = '#c0392b'; ctx.fill(); }
}

export const MapBoard: React.FC<{dotA: (g: string, r: number) => number; armor: number; glow: number; t: number; key2: string}> = ({dotA, armor, glow, t, key2}) => {
  const tex = useCanvasTexture(MAP_W, MAP_H, (ctx) => drawMap(ctx, dotA, armor, glow, t), [key2]);
  const {x, z, w, y0} = BOARD;
  const h = (w * MAP_H) / MAP_W;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, y0 + h / 2, 0.08]} receiveShadow>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={tex} roughness={0.85} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.25} />
      </mesh>
      <Box p={[0, y0 + h / 2, 0]} s={[w + 0.2, h + 0.2, 0.12]} c="#7b4f33" />
      {[-1, 1].map((s) => (
        <Box key={s} p={[s * (w / 2 - 0.25), y0 / 2, -0.15]} s={[0.12, y0 + 0.3, 0.12]} r={[0.12, 0, 0]} c="#5e3c27" />
      ))}
      <Box p={[0, y0 - 0.05, 0.12]} s={[w * 0.8, 0.08, 0.2]} c="#5e3c27" />
    </group>
  );
};

export const HangarSet: React.FC<{t: number; holes: number; holeSize?: number}> = ({t, holes, holeSize}) => {
  const floor = useCanvasTexture(1024, 1024, (ctx) => {
    ctx.fillStyle = '#c9b9a3';
    ctx.fillRect(0, 0, 1024, 1024);
    let s = 3;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++) {
      const g = ctx.createRadialGradient(r() * 1024, r() * 1024, 0, 0, 0, 0);
      void g;
      ctx.fillStyle = `rgba(${70 + r() * 30},${60 + r() * 25},${60 + r() * 30},${0.05 + r() * 0.08})`;
      ctx.beginPath(); ctx.ellipse(r() * 1024, r() * 1024, 20 + r() * 90, 10 + r() * 50, r() * 3, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(80,70,75,0.35)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 1024; x += 256) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1024); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, x); ctx.lineTo(1024, x); ctx.stroke(); }
  }, [], [6, 6]);
  const wall = useCanvasTexture(512, 512, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, '#c9bfa8'); g.addColorStop(0.5, '#e2d8c0'); g.addColorStop(1, '#b5aa92');
    for (let x = 0; x < 512; x += 64) { ctx.save(); ctx.translate(x, 0); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 512); ctx.restore(); }
    ctx.fillStyle = 'rgba(60,50,80,0.25)';
    for (let y = 0; y < 512; y += 128) ctx.fillRect(0, y, 512, 6);
  }, [], [10, 3]);
  const sky = useCanvasTexture(1024, 512, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#7fa6e0'); g.addColorStop(0.55, '#f6c79a'); g.addColorStop(0.78, '#ffe2b8'); g.addColorStop(0.8, '#c9a36f'); g.addColorStop(1, '#a98a5e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [x, y, r] of [[200, 120, 60], [260, 110, 70], [330, 130, 50], [700, 90, 55], [760, 80, 70], [820, 100, 45]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    // distant airfield: control tower and parked planes
    ctx.fillStyle = '#8a7a8f'; ctx.fillRect(600, 330, 40, 80); ctx.fillRect(585, 315, 70, 22);
    ctx.fillStyle = '#9b8ea6';
    for (const x of [150, 380, 820]) { ctx.fillRect(x, 392, 120, 10); ctx.fillRect(x + 50, 380, 18, 22); }
  }, []);
  const sign = useCanvasTexture(1024, 256, (ctx) => {
    ctx.clearRect(0, 0, 1024, 256);
    ctx.fillStyle = 'rgba(245,235,210,0.9)';
    ctx.font = 'bold 170px Poppins, sans-serif';
    ctx.fillText('HANGAR 7', 70, 190);
  }, []);
  const W = 22, D0 = -40, D1 = 12, HH = 15;
  const doorZ0 = -30, doorZ1 = -2, doorH = 11;
  return (
    <group>
      <hemisphereLight args={['#e6e2ff', '#c9a684', 1.5]} />
      <ambientLight intensity={0.35} color="#ffe9d6" />
      <directionalLight
        position={[SUN_DIR.x * 60, SUN_DIR.y * 60, SUN_DIR.z * 60 - 10]}
        intensity={2.6}
        color="#ffd2a0"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-near={1}
        shadow-camera-far={160}
        shadow-bias={-0.0008}
        shadow-normalBias={0.04}
      />
      {/* lamps */}
      {[[-6, -4], [8, -6], [0, -20], [12, -24]].map(([x, z], i) => (
        <group key={i} position={[x, HH - 3.2, z]}>
          <mesh><coneGeometry args={[0.9, 0.7, 20, 1, true]} /><meshStandardMaterial color="#3e3a52" side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, -0.3, 0]}><sphereGeometry args={[0.25, 12, 10]} /><meshBasicMaterial color="#fff1c9" /></mesh>
          <mesh position={[0, 1.7, 0]}><cylinderGeometry args={[0.02, 0.02, 3, 4]} /><meshStandardMaterial color="#222" /></mesh>
          <pointLight position={[0, -0.6, 0]} intensity={18} distance={16} decay={1.6} color="#ffd59a" />
        </group>
      ))}
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (D0 + D1) / 2]} receiveShadow>
        <planeGeometry args={[2 * W, D1 - D0]} />
        <meshStandardMaterial map={floor} roughness={0.92} />
      </mesh>
      {/* painted safety lines */}
      {[-9, 9].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, -14]} receiveShadow>
          <planeGeometry args={[0.25, 40]} />
          <meshStandardMaterial color="#e8bf45" roughness={0.8} />
        </mesh>
      ))}
      {/* back wall + right wall */}
      <mesh position={[0, HH / 2, D0]} receiveShadow><planeGeometry args={[2 * W, HH]} /><meshStandardMaterial map={wall} roughness={0.7} metalness={0.15} /></mesh>
      <mesh position={[0, 9.5, D0 + 0.05]}><planeGeometry args={[14, 3.5]} /><meshStandardMaterial map={sign} transparent /></mesh>
      <mesh position={[W, HH / 2, (D0 + D1) / 2]} rotation={[0, -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[D1 - D0, HH]} /><meshStandardMaterial map={wall} roughness={0.7} metalness={0.15} /></mesh>
      {/* left wall with a huge door opening */}
      {[[D0, doorZ0, 0, HH], [doorZ1, D1, 0, HH], [doorZ0, doorZ1, doorH, HH]].map(([za, zb, ya, yb], i) => (
        <mesh key={i} position={[-W, (ya + yb) / 2, (za + zb) / 2]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[zb - za, yb - ya]} />
          <meshStandardMaterial map={wall} roughness={0.7} metalness={0.15} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* slid-open door panels */}
      <Box p={[-W - 0.6, doorH / 2, doorZ1 + 3]} s={[0.3, doorH, 6]} c="#7c7fa2" />
      <Box p={[-W - 0.6, doorH / 2, doorZ0 - 3]} s={[0.3, doorH, 6]} c="#7c7fa2" />
      {/* outside: apron + sky */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-W - 30, -0.01, -16]} receiveShadow><planeGeometry args={[60, 80]} /><meshStandardMaterial color="#b59a73" roughness={1} /></mesh>
      <mesh position={[-W - 55, 18, -16]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[160, 60]} /><meshBasicMaterial map={sky} /></mesh>
      {/* roof + trusses */}
      <mesh position={[0, HH, (D0 + D1) / 2]} rotation={[Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[2 * W, D1 - D0]} /><meshStandardMaterial color="#a89a86" side={THREE.DoubleSide} /></mesh>
      {[-36, -28, -20, -12, -4, 4].map((z) => (
        <group key={z}>
          <Box p={[0, HH - 0.6, z]} s={[2 * W, 0.35, 0.35]} c="#7a5a44" />
          {[-16, -8, 0, 8, 16].map((x) => <Box key={x} p={[x, HH - 1.6, z]} s={[0.2, 2.0, 0.2]} c="#7a5a44" r={[0, 0, 0.5]} />)}
        </group>
      ))}
      {/* parked bomber */}
      <group position={PLANE_POS} rotation={[0, -1.98, 0]}>
        <Bomber t={t} holes={holes} holeSize={holeSize} />
      </group>
      {/* props */}
      <Crate p={[13, 0, 3]} s={1.4} rot={0.2} />
      <Crate p={[14.6, 0, 2.2]} s={1.1} rot={-0.15} />
      <Crate p={[13.8, 1.4, 2.8]} s={0.9} rot={0.4} />
      <Crate p={[-14, 0, -34]} s={1.6} />
      <Crate p={[-12.2, 0, -35]} s={1.2} rot={0.3} />
      <Drum p={[16, 0, -2]} c="#c0473a" />
      <Drum p={[16.9, 0, -1.2]} c="#3f6fb5" />
      <Drum p={[-15, 0, 6]} c="#c0473a" />
      {/* workbench with tools */}
      <group position={[18, 0, -10]}>
        <Box p={[0, 1.0, 0]} s={[1.4, 0.15, 5]} c="#9a6a48" />
        {[-2.2, 2.2].map((z) => [-0.55, 0.55].map((x) => <Box key={`${x}${z}`} p={[x, 0.5, z]} s={[0.12, 1.0, 0.12]} c="#6a4430" />))}
        <Box p={[0, 1.2, -1]} s={[0.6, 0.25, 0.8]} c="#c0392b" />
        <Cyl p={[0.1, 1.25, 1.2]} r1={0.15} h={0.3} c="#e8c25a" />
      </group>
      {/* spare propeller on the right wall */}
      <group position={[W - 0.2, 6, -22]} rotation={[0, -Math.PI / 2, 0.4]}>
        <Box p={[0, 0, 0]} s={[0.25, 4, 0.08]} c="#2a2430" />
        <Box p={[0, 0, 0]} s={[4, 0.25, 0.08]} c="#2a2430" r={[0, 0, 0.5]} />
      </group>
      {/* ladder */}
      <group position={[10, 0, -9]} rotation={[0, 0.5, 0]}>
        {[-0.4, 0.4].map((x) => <Box key={x} p={[x, 1.8, 0]} s={[0.08, 3.6, 0.08]} c="#d9b44a" r={[0.2, 0, 0]} />)}
        {[0.4, 1.0, 1.6, 2.2, 2.8].map((y) => <Box key={y} p={[0, y, -y * 0.2 + 0.36]} s={[0.8, 0.06, 0.06]} c="#d9b44a" />)}
      </group>
    </group>
  );
};
