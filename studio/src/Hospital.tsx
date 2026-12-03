import React from 'react';
import * as THREE from 'three';
import {Box, Character, useCanvasTexture} from './three-parts';
import {Kind} from './chars';
import {blinkAt} from './data';

// Waiting room: x -6..6, z -18..4, h 4. Windows on the left; patients with arm slings on a bench along the right wall.
export const PATIENTS: {kind: Kind; z: number}[] = [
  {kind: 'patient0', z: -3.8},
  {kind: 'patient1', z: -4.95},
  {kind: 'patient2', z: -6.1},
  {kind: 'patient3', z: -7.25},
  {kind: 'patient4', z: -8.4},
];
/** the empty seat at the end of the row: nobody shot in the heart */
export const HEART_POS: [number, number, number] = [4.85, 0.95, -9.6];

const WallPoster: React.FC<{p: number[]; kind: 'health' | 'quiet'}> = ({p, kind}) => {
  const tex = useCanvasTexture(400, 520, (g) => {
    g.fillStyle = kind === 'health' ? '#f6f3ec' : '#e8f0ff'; g.fillRect(0, 0, 400, 520);
    g.fillStyle = kind === 'health' ? '#d9483b' : '#3f6fd1'; g.fillRect(0, 0, 400, 110);
    g.fillStyle = '#ffffff'; g.font = 'bold 64px Poppins, sans-serif'; g.textAlign = 'center';
    g.fillText(kind === 'health' ? 'WASH UP' : 'QUIET', 200, 80);
    if (kind === 'health') { g.fillStyle = '#d9483b'; g.fillRect(160, 180, 80, 240); g.fillRect(80, 260, 240, 80); }
    else { g.fillStyle = '#2f2a4a'; g.font = 'bold 52px Poppins, sans-serif'; g.fillText('PLEASE', 200, 240); g.fillText('WAIT', 200, 310); g.fillText('YOUR', 200, 380); g.fillText('TURN', 200, 450); }
  }, []);
  return (
    <group position={p as [number, number, number]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 0, 0.02]}><planeGeometry args={[0.8, 1.04]} /><meshStandardMaterial map={tex} /></mesh>
      <Box p={[0, 0, 0]} s={[0.86, 1.1, 0.03]} c="#6a4430" shadow={false} />
    </group>
  );
};

export const HospitalSet: React.FC<{t: number; cam: number[]; heart: number; patients?: boolean}> = ({t, cam, heart, patients = true}) => {
  const floor = useCanvasTexture(512, 512, (ctx) => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { ctx.fillStyle = (i + j) % 2 ? '#a9b8e0' : '#f3e8d6'; ctx.fillRect(i * 64, j * 64, 64, 64); }
  }, [], [3, 5]);
  const wall = useCanvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#f0d3b8'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#7f95d4'; ctx.fillRect(0, 190, 256, 66);
    ctx.fillStyle = '#5f74b8'; ctx.fillRect(0, 186, 256, 6);
  }, [], [6, 1]);
  const sign = useCanvasTexture(1024, 220, (ctx) => {
    ctx.fillStyle = '#f6f2ea'; ctx.fillRect(0, 0, 1024, 220);
    ctx.fillStyle = '#2f2a4a'; ctx.font = 'bold 128px Poppins, sans-serif';
    const w = ctx.measureText('WAITING ROOM').width; ctx.fillText('WAITING ROOM', 512 - w / 2, 158);
  }, []);
  const heartTex = useCanvasTexture(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.beginPath(); ctx.moveTo(128, 214);
    ctx.bezierCurveTo(10, 140, 30, 30, 128, 80); ctx.bezierCurveTo(226, 30, 246, 140, 128, 214);
    ctx.fillStyle = '#e8455a'; ctx.fill(); ctx.lineWidth = 14; ctx.strokeStyle = '#1c1722'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(88, 98, 18, 10, -0.6, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  }, []);
  const X = 6, Z0 = -18, Z1 = 4, H = 4.2;
  const wins = [[-15, -12], [-9, -6], [-3, 0]];
  return (
    <group>
      <hemisphereLight args={['#f0ecff', '#d2ad8e', 1.4]} />
      <ambientLight intensity={0.25} color="#a99fd8" />
      <directionalLight position={[-40, 26, 12]} intensity={2.8} color="#ffd29a" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-camera-far={120} shadow-bias={-0.0008} shadow-normalBias={0.04} />
      <pointLight position={[0, 3.8, -6]} intensity={10} distance={14} color="#fff0d0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (Z0 + Z1) / 2]} receiveShadow><planeGeometry args={[2 * X, Z1 - Z0]} /><meshStandardMaterial map={floor} roughness={0.5} /></mesh>
      <mesh position={[0, H / 2, Z0]} receiveShadow><planeGeometry args={[2 * X, H]} /><meshStandardMaterial map={wall} /></mesh>
      <mesh position={[X, H / 2, (Z0 + Z1) / 2]} rotation={[0, -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[Z1 - Z0, H]} /><meshStandardMaterial map={wall} /></mesh>
      <mesh position={[0, H, (Z0 + Z1) / 2]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[2 * X, Z1 - Z0]} /><meshStandardMaterial color="#efe6da" side={THREE.DoubleSide} /></mesh>
      {/* left wall with window holes */}
      {(() => {
        const segs: number[][] = [];
        let z = Z0;
        for (const [a, b] of wins) { segs.push([z, a, 0, H]); segs.push([a, b, 0, 1.0]); segs.push([a, b, 2.9, H]); z = b; }
        segs.push([z, Z1, 0, H]);
        return segs.map(([za, zb, ya, yb], i) => (
          <mesh key={i} position={[-X, (ya + yb) / 2, (za + zb) / 2]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow>
            <planeGeometry args={[zb - za, yb - ya]} /><meshStandardMaterial map={wall} side={THREE.DoubleSide} />
          </mesh>
        ));
      })()}
      {wins.map(([a, b], i) => (
        <group key={i}>
          <mesh position={[-X - 3, 2, (a + b) / 2]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[8, 6]} /><meshBasicMaterial color="#ffe6c0" /></mesh>
          <Box p={[-X, 1.95, (a + b) / 2]} s={[0.12, 0.08, b - a]} c="#ffffff" />
          <Box p={[-X, 1.95, (a + b) / 2]} s={[0.12, 1.9, 0.08]} c="#ffffff" />
        </group>
      ))}
      {/* door + sign on back wall */}
      <Box p={[0, 1.3, Z0 + 0.05]} s={[2.4, 2.6, 0.1]} c="#7f95d4" />
      <Box p={[0, 1.3, Z0 + 0.12]} s={[0.05, 2.6, 0.05]} c="#2f2a4a" />
      {[-0.35, 0.35].map((x) => <Box key={x} p={[x, 1.6, Z0 + 0.14]} s={[0.4, 0.5, 0.02]} c="#cfe3ff" />)}
      <mesh position={[0, 3.25, Z0 + 0.08]}><planeGeometry args={[3.2, 0.69]} /><meshStandardMaterial map={sign} emissive="#ffffff" emissiveMap={sign} emissiveIntensity={0.3} /></mesh>
      {/* wall decor behind the bench */}
      <WallPoster p={[X - 0.02, 2.25, -5.0]} kind="health" />
      <WallPoster p={[X - 0.02, 2.25, -8.3]} kind="quiet" />
      <group position={[X - 0.05, 2.7, -6.65]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh><cylinderGeometry args={[0.32, 0.32, 0.06, 32]} /><meshStandardMaterial color="#f6f3ec" /></mesh>
        <mesh position={[0, 0, 0.035]} rotation={[Math.PI / 2, 0, 0]}><boxGeometry args={[0.03, 0.02, 0.22]} /><meshStandardMaterial color="#2f2a4a" /></mesh>
        <mesh position={[0.08, 0.05, 0.035]} rotation={[Math.PI / 2, 0, 0.9]}><boxGeometry args={[0.03, 0.02, 0.16]} /><meshStandardMaterial color="#2f2a4a" /></mesh>
      </group>
      {/* bench along the right wall */}
      <Box p={[X - 0.75, 0.25, -7]} s={[0.8, 0.1, 13]} c="#c08a55" />
      <Box p={[X - 0.3, 0.7, -7]} s={[0.12, 0.8, 13]} c="#b07a48" />
      {[-0.8, -4.5, -8.5, -12.8].map((z) => <Box key={z} p={[X - 0.75, 0.1, z]} s={[0.7, 0.2, 0.12]} c="#6a4430" />)}
      {/* small table + magazines + water cooler */}
      <Box p={[-4.5, 0.4, -7]} s={[1.2, 0.08, 2]} c="#c08a55" />
      <Box p={[-4.5, 0.2, -7]} s={[1.0, 0.4, 1.8]} c="#a36c48" />
      <Box p={[-4.4, 0.47, -7.3]} s={[0.6, 0.04, 0.45]} c="#e74c3c" r={[0, 0.3, 0]} />
      <Box p={[-4.6, 0.5, -6.6]} s={[0.55, 0.04, 0.4]} c="#3f6fd1" r={[0, -0.2, 0]} />
      <group position={[-5.2, 0, -16.5]}>
        <Box p={[0, 0.6, 0]} s={[0.6, 1.2, 0.6]} c="#e9edf5" />
        <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[0.26, 0.26, 0.6, 18]} /><meshStandardMaterial color="#9fd0ff" transparent opacity={0.75} roughness={0.1} /></mesh>
      </group>
      {patients && PATIENTS.map((p, i) => (
        <Character key={p.kind} kind={p.kind} pos={[X - 0.85, 0, p.z]} cam={cam} scale={0.95}
          st={{t: t + i, expr: i === 3 ? 'worried' : 'neutral', pose: 'sling', mouth: 'X', blink: blinkAt(t, i + 3), look: -0.5, sit: true}} />
      ))}
      {heart > 0 ? (
        <mesh position={[HEART_POS[0], HEART_POS[1] + Math.sin(t * 2.4) * 0.06, HEART_POS[2]]} rotation={[0, Math.atan2(cam[0] - HEART_POS[0], cam[2] - HEART_POS[2]), 0]} scale={0.5 + 0.5 * heart}>
          <planeGeometry args={[0.9, 0.9]} />
          <meshBasicMaterial map={heartTex} transparent opacity={heart} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  );
};
