import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, useCanvasTexture} from './three-parts';

// Therapist's office: x -5..5, z -3.2 (back wall) .. 5, h 3.2. Family couch against the back wall, the son on his own
// chair to the right, the therapist in an armchair front-left. Warm window light from the left.
export const COUCH = {x: -0.35, z: -2.2, w: 2.7, seat: 0.45, d: 0.9};
export const SON_CHAIR = {x: 1.6, z: -1.55, seat: 0.47};
export const T_CHAIR = {x: -2.35, z: 0.55, seat: 0.45};
export const TABLE = {x: -0.35, z: -0.75};
export const CAL = {x: 1.8, y: 2.05, z: -3.17};
const BW = -3.2, H = 3.2;

const Frame: React.FC<{p: [number, number, number]; w: number; h: number; draw: (g: CanvasRenderingContext2D) => void; k: string; frame?: string}> = ({p, w, h, draw, k, frame = '#6a4430'}) => {
  const tex = useCanvasTexture(Math.round(w * 400), Math.round(h * 400), draw, [k]);
  return (
    <group position={p}>
      <Box p={[0, 0, 0]} s={[w + 0.08, h + 0.08, 0.04]} c={frame} />
      <mesh position={[0, 0, 0.025]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} /></mesh>
    </group>
  );
};

const Books: React.FC<{x: number; y: number; z: number; n: number; seed: number}> = ({x, y, z, n, seed}) => {
  const cols = ['#d9483b', '#3f6fd1', '#e8b93a', '#4f9a6a', '#8a5ac9', '#e98a4a', '#2f2a4a', '#c25a7a'];
  let cx = x;
  return (
    <>
      {Array.from({length: n}, (_, i) => {
        const r = Math.abs(Math.sin(seed * 12.9 + i * 78.2)) ;
        const w = 0.06 + 0.04 * r, h = 0.26 + 0.12 * Math.abs(Math.sin(seed + i * 3.1));
        const b = <Box key={i} p={[cx + w / 2, y + h / 2, z]} s={[w, h, 0.22]} c={cols[(i + seed) % cols.length]} r={[0, 0, i % 7 === 5 ? 0.18 : 0]} />;
        cx += w + 0.008;
        return b;
      })}
    </>
  );
};

const Plant: React.FC<{p: [number, number, number]; s?: number}> = ({p, s = 1}) => (
  <group position={p} scale={s}>
    <Cyl p={[0, 0.22, 0]} r1={0.2} r2={0.15} h={0.44} c="#c8643c" />
    {[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const a = i * 0.9, l = 0.55 + 0.25 * Math.sin(i * 2.3);
      return (
        <mesh key={i} position={[Math.cos(a) * 0.14, 0.44 + l * 0.5, Math.sin(a) * 0.14]} rotation={[Math.sin(a) * 0.5, a, Math.cos(a) * 0.5]} castShadow>
          <sphereGeometry args={[0.13, 12, 10]} />
          <meshStandardMaterial color={i % 2 ? '#4f9a5a' : '#5fae66'} />
        </mesh>
      );
    })}
    <mesh position={[0, 1.0, 0]} castShadow><sphereGeometry args={[0.2, 14, 12]} /><meshStandardMaterial color="#4a8f55" /></mesh>
  </group>
);

/** report card on the coffee table: grade letter switches F -> A */
export const ReportCard: React.FC<{grade: string}> = ({grade}) => {
  const tex = useCanvasTexture(300, 400, (g) => {
    g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, 300, 400);
    g.fillStyle = '#3f6fd1'; g.fillRect(0, 0, 300, 60);
    g.fillStyle = '#ffffff'; g.font = 'bold 34px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('REPORT', 150, 44);
    g.fillStyle = '#b9b3a6'; for (let i = 0; i < 5; i++) g.fillRect(30, 90 + i * 34, 140, 10);
    g.fillStyle = grade === 'F' ? '#d9302b' : '#2e9a4e'; g.font = 'bold 190px Poppins, sans-serif'; g.fillText(grade, 205, 330);
    g.lineWidth = 10; g.strokeStyle = g.fillStyle; g.beginPath(); g.ellipse(205, 268, 92, 104, 0, 0, 7); g.stroke();
  }, [grade]);
  return (
    <mesh position={[TABLE.x + 0.35, 0.448, TABLE.z + 0.05]} rotation={[-Math.PI / 2, 0, -0.25]}>
      <planeGeometry args={[0.3, 0.4]} /><meshStandardMaterial map={tex} />
    </mesh>
  );
};

export const OfficeSet: React.FC<{t: number; week: number; grade: string; sonChair?: boolean}> = ({t, week, grade}) => {
  const floor = useCanvasTexture(512, 512, (g) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#b98552' : '#c48f5b'; g.fillRect(0, i * 64, 512, 64); g.fillStyle = '#9c6c40'; g.fillRect(0, i * 64, 512, 3); g.fillRect(((i * 197) % 512), i * 64, 3, 64); }
  }, [], [5, 5]);
  const wall = useCanvasTexture(256, 256, (g) => {
    g.fillStyle = '#ecd9bd'; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 32) { g.fillStyle = 'rgba(200,170,130,0.18)'; g.fillRect(x, 0, 14, 256); }
  }, [], [6, 1]);
  const rug = useCanvasTexture(512, 360, (g) => {
    g.fillStyle = '#b5474a'; g.fillRect(0, 0, 512, 360);
    g.strokeStyle = '#f1d48a'; g.lineWidth = 14; g.strokeRect(24, 24, 464, 312);
    g.strokeStyle = '#2f3a6a'; g.lineWidth = 10; g.strokeRect(54, 54, 404, 252);
    g.fillStyle = '#f1d48a'; for (const [x, y] of [[256, 180], [150, 180], [362, 180]]) { g.beginPath(); g.moveTo(x, y - 50); g.lineTo(x + 40, y); g.lineTo(x, y + 50); g.lineTo(x - 40, y); g.fill(); }
  }, []);
  const cal = useCanvasTexture(300, 360, (g) => {
    g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, 300, 360);
    g.fillStyle = '#d9483b'; g.fillRect(0, 0, 300, 90);
    g.fillStyle = '#fff'; g.font = 'bold 50px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('WEEK', 150, 66);
    g.fillStyle = '#2f2a4a'; g.font = 'bold 190px Poppins, sans-serif'; g.fillText(String(week), 150, 300);
  }, [week]);
  const C = COUCH;
  return (
    <group>
      <hemisphereLight args={['#fff0dc', '#c89a72', 1.3]} />
      <ambientLight intensity={0.25} color="#b8a0d8" />
      <directionalLight position={[-14, 11, 7]} intensity={3} color="#ffc98a" castShadow />
      <pointLight position={[1.6, 1.9, -2.5]} intensity={5} distance={5} color="#ffd59a" />
      {/* room shell */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} receiveShadow><planeGeometry args={[10, 9]} /><meshStandardMaterial map={floor} roughness={0.6} /></mesh>
      <mesh position={[0, H / 2, BW]} receiveShadow><planeGeometry args={[10, H]} /><meshStandardMaterial map={wall} /></mesh>
      <mesh position={[5, H / 2, 1]} rotation={[0, -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[9, H]} /><meshStandardMaterial map={wall} /></mesh>
      <mesh position={[-5, H / 2, 1]} rotation={[0, Math.PI / 2, 0]} receiveShadow><planeGeometry args={[9, H]} /><meshStandardMaterial map={wall} /></mesh>
      <mesh position={[0, H, 1]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[10, 9]} /><meshStandardMaterial color="#f3e7d6" side={THREE.DoubleSide} /></mesh>
      <Box p={[0, 0.55, BW + 0.02]} s={[10, 0.06, 0.04]} c="#a87650" shadow={false} />
      <Box p={[0, 0.06, BW + 0.02]} s={[10, 0.12, 0.04]} c="#8a5a3a" shadow={false} />
      {/* window with blinds, back-left */}
      <group position={[-3.4, 1.75, BW + 0.03]}>
        <mesh position={[0, 0, -0.01]}><planeGeometry args={[1.5, 1.4]} /><meshBasicMaterial color="#ffe3b0" /></mesh>
        {Array.from({length: 9}, (_, i) => <Box key={i} p={[0, 0.6 - i * 0.15, 0.03]} s={[1.5, 0.05, 0.02]} c="#f6efe2" r={[0.5, 0, 0]} shadow={false} />)}
        <Box p={[0, 0.74, 0.04]} s={[1.62, 0.08, 0.08]} c="#f6f3ec" />
        <Box p={[0, -0.74, 0.06]} s={[1.7, 0.08, 0.14]} c="#f6f3ec" />
        <Box p={[-0.78, 0, 0.04]} s={[0.07, 1.5, 0.08]} c="#f6f3ec" />
        <Box p={[0.78, 0, 0.04]} s={[0.07, 1.5, 0.08]} c="#f6f3ec" />
      </group>
      {/* diplomas + clock above the couch */}
      <Frame k="d1" p={[-1.3, 1.95, BW + 0.03]} w={0.6} h={0.45} draw={(g) => { g.fillStyle = '#fbf3df'; g.fillRect(0, 0, 240, 180); g.fillStyle = '#2f2a4a'; g.font = 'bold 26px serif'; g.textAlign = 'center'; g.fillText('DIPLOMA', 120, 50); g.fillStyle = '#b9a98a'; g.fillRect(40, 80, 160, 8); g.fillRect(60, 104, 120, 8); g.fillStyle = '#d9483b'; g.beginPath(); g.arc(190, 145, 18, 0, 7); g.fill(); }} />
      <Frame k="d2" p={[-0.35, 2.0, BW + 0.03]} w={0.5} h={0.5} frame="#2f2a4a" draw={(g) => { g.fillStyle = '#cfe3f0'; g.fillRect(0, 0, 200, 200); g.fillStyle = '#7fbf7a'; g.beginPath(); g.moveTo(0, 200); g.lineTo(80, 90); g.lineTo(140, 150); g.lineTo(200, 70); g.lineTo(200, 200); g.fill(); g.fillStyle = '#f2c84b'; g.beginPath(); g.arc(150, 50, 22, 0, 7); g.fill(); }} />
      <Frame k="d3" p={[0.6, 1.95, BW + 0.03]} w={0.6} h={0.45} draw={(g) => { g.fillStyle = '#fbf3df'; g.fillRect(0, 0, 240, 180); g.fillStyle = '#2f2a4a'; g.font = 'bold 22px serif'; g.textAlign = 'center'; g.fillText('CERTIFICATE', 120, 50); g.fillStyle = '#b9a98a'; g.fillRect(40, 80, 160, 8); g.fillRect(60, 104, 120, 8); g.fillStyle = '#e8b93a'; g.beginPath(); g.arc(190, 145, 18, 0, 7); g.fill(); }} />
      <group position={[-0.35, 2.75, BW + 0.04]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.2, 0.2, 0.05, 32]} /><meshStandardMaterial color="#f6f3ec" /></mesh>
        <Box p={[0, 0.06, 0.03]} s={[0.02, 0.13, 0.01]} c="#2f2a4a" shadow={false} />
        <Box p={[0.04, 0, 0.03]} s={[0.1, 0.02, 0.01]} c="#2f2a4a" r={[0, 0, (t * 0.5) % 6.28]} shadow={false} />
      </group>
      {/* wall calendar over the son's chair */}
      <group position={[CAL.x, CAL.y, CAL.z]}>
        <Box p={[0, 0, 0]} s={[0.62, 0.74, 0.02]} c="#2f2a4a" />
        <mesh position={[0, 0, 0.015]}><planeGeometry args={[0.58, 0.7]} /><meshStandardMaterial map={cal} /></mesh>
      </group>
      {/* bookshelf, back-right corner */}
      <group position={[3.95, 0, BW + 0.3]}>
        <Box p={[0, 1.2, 0]} s={[1.5, 2.4, 0.5]} c="#7a4e32" />
        <Box p={[0, 1.2, 0.18]} s={[1.38, 2.28, 0.2]} c="#4a2f22" />
        {[0.25, 0.85, 1.45, 2.05].map((y, i) => (
          <group key={y}>
            <Box p={[0, y - 0.03, 0.2]} s={[1.4, 0.05, 0.3]} c="#8a5a3a" />
            <Books x={-0.66} y={y} z={0.2} n={i === 2 ? 7 : 11} seed={i + 2} />
          </group>
        ))}
        <Plant p={[0.45, 1.45, 0.2]} s={0.45} />
      </group>
      {/* couch */}
      <group position={[C.x, 0, C.z]}>
        <Box p={[0, C.seat / 2 - 0.05, 0]} s={[C.w, C.seat - 0.1, C.d]} c="#3f7f74" />
        {[-1, 0, 1].map((i) => <Box key={i} p={[i * (C.w / 3), C.seat - 0.06, 0.05]} s={[C.w / 3 - 0.04, 0.14, C.d - 0.1]} c="#4f9486" />)}
        <Box p={[0, 0.72, -C.d / 2 + 0.12]} s={[C.w, 0.62, 0.24]} c="#3f7f74" />
        {[-1, 0, 1].map((i) => <Box key={i} p={[i * (C.w / 3), 0.72, -C.d / 2 + 0.28]} s={[C.w / 3 - 0.06, 0.5, 0.14]} c="#4f9486" />)}
        {[-1, 1].map((s) => <Box key={s} p={[s * (C.w / 2 + 0.1), 0.42, 0]} s={[0.2, 0.62, C.d]} c="#36706a" />)}
        {[-1, 1].map((s) => [-1, 1].map((q) => <Box key={`${s}${q}`} p={[s * (C.w / 2 - 0.05), 0.04, q * (C.d / 2 - 0.08)]} s={[0.08, 0.08, 0.08]} c="#2b2026" />))}
        <Box p={[-1.2, 0.7, -0.1]} s={[0.36, 0.36, 0.12]} c="#e8b93a" r={[-0.25, 0.2, 0.15]} />
      </group>
      {/* side table + lamp at the couch end */}
      <group position={[C.x - C.w / 2 - 0.55, 0, C.z]}>
        <Box p={[0, 0.28, 0]} s={[0.5, 0.56, 0.5]} c="#8a5a3a" />
        <Cyl p={[0, 0.62, 0]} r1={0.09} r2={0.11} h={0.12} c="#e8e2d6" />
        <Cyl p={[0, 0.85, 0]} r1={0.02} h={0.35} c="#3a2a22" />
        <Cyl p={[0, 1.1, 0]} r1={0.14} r2={0.24} h={0.24} c="#f6e1a8" />
      </group>
      {/* son's lone wooden chair */}
      <group position={[SON_CHAIR.x, 0, SON_CHAIR.z]}>
        <Box p={[0, SON_CHAIR.seat - 0.03, 0]} s={[0.5, 0.06, 0.48]} c="#a86b3f" />
        {[-1, 1].map((s) => [-1, 1].map((q) => <Box key={`${s}${q}`} p={[s * 0.21, (SON_CHAIR.seat - 0.06) / 2, q * 0.2]} s={[0.05, SON_CHAIR.seat - 0.06, 0.05]} c="#7a4a2a" />))}
        <Box p={[0, 0.78, -0.22]} s={[0.5, 0.6, 0.05]} c="#a86b3f" />
      </group>
      <Plant p={[2.75, 0, -2.5]} s={0.9} />
      <Plant p={[-4.4, 0, -2.6]} s={1.3} />
      {/* rug + coffee table */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[TABLE.x, 0.006, TABLE.z + 0.2]} receiveShadow><planeGeometry args={[3.4, 2.4]} /><meshStandardMaterial map={rug} /></mesh>
      <group position={[TABLE.x, 0, TABLE.z]}>
        <Box p={[0, 0.41, 0]} s={[1.3, 0.06, 0.7]} c="#9a6440" />
        {[-1, 1].map((s) => [-1, 1].map((q) => <Box key={`${s}${q}`} p={[s * 0.58, 0.19, q * 0.28]} s={[0.06, 0.38, 0.06]} c="#6a4430" />))}
        <Box p={[-0.4, 0.51, -0.05]} s={[0.24, 0.14, 0.14]} c="#7fb5e0" />
        <Box p={[-0.4, 0.6, -0.05]} s={[0.1, 0.06, 0.02]} c="#ffffff" shadow={false} />
        <Cyl p={[-0.05, 0.52, 0.12]} r1={0.045} r2={0.04} h={0.16} c="#cfe8ff" />
      </group>
      <ReportCard grade={grade} />
      {/* therapist's armchair + side table with mug and notepad */}
      <group position={[T_CHAIR.x, 0, T_CHAIR.z]} rotation={[0, 0.5, 0]}>
        <Box p={[0, 0.2, -0.05]} s={[0.8, 0.4, 0.7]} c="#b5654a" />
        <Box p={[0, T_CHAIR.seat - 0.04, -0.05]} s={[0.76, 0.1, 0.66]} c="#c8765a" />
        <Box p={[0, 0.8, -0.36]} s={[0.9, 0.8, 0.16]} c="#b5654a" />
              </group>
      <group position={[T_CHAIR.x - 0.9, 0, T_CHAIR.z - 0.6]}>
        <Cyl p={[0, 0.3, 0]} r1={0.25} h={0.04} c="#8a5a3a" />
        <Cyl p={[0, 0.15, 0]} r1={0.03} h={0.3} c="#5a3a28" />
        <Cyl p={[0.06, 0.37, 0]} r1={0.05} h={0.1} c="#e8edf5" />
        <Box p={[-0.08, 0.33, 0.04]} s={[0.18, 0.02, 0.24]} c="#f6e7a0" r={[0, 0.4, 0]} />
      </group>
      <Plant p={[-4.3, 0, 2.2]} s={1.1} />
    </group>
  );
};
