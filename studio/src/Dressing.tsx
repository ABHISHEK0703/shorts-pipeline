// Set dressing for the hangar: the reference packs every frame with story props, so every corner the camera
// can see gets something a WWII repair hangar would have. All original props; painted canvas textures.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, Crate, Drum, useCanvasTexture} from './three-parts';
import {Bomber} from './Bomber';

const Poster: React.FC<{p: number[]; ry: number; w: number; h: number; draw: (g: CanvasRenderingContext2D) => void}> = ({p, ry, w, h, draw}) => {
  const tex = useCanvasTexture(512, Math.round((512 * h) / w), draw, []);
  return (
    <group position={p as [number, number, number]} rotation={[0, ry, 0]}>
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      <Box p={[0, 0, 0]} s={[w + 0.08, h + 0.08, 0.04]} c="#3b2a24" shadow={false} />
    </group>
  );
};

const posterA = (g: CanvasRenderingContext2D) => {
  const W = g.canvas.width, H = g.canvas.height;
  g.fillStyle = '#e8d8b0'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c0392b'; g.fillRect(0, 0, W, H * 0.22);
  g.fillStyle = '#fff6e0'; g.font = `bold ${W * 0.13}px Poppins, sans-serif`; g.textAlign = 'center';
  g.fillText('FIX IT RIGHT', W / 2, H * 0.15);
  g.fillStyle = '#2f4a8f';
  g.beginPath(); g.ellipse(W / 2, H * 0.55, W * 0.32, H * 0.06, 0, 0, 7); g.fill();
  g.fillRect(W * 0.12, H * 0.53, W * 0.76, H * 0.04);
  g.fillRect(W * 0.47, H * 0.35, W * 0.06, H * 0.42);
  g.fillStyle = '#1c1722'; g.font = `bold ${W * 0.09}px Poppins, sans-serif`;
  g.fillText('EVERY BOLT', W / 2, H * 0.86); g.fillText('COUNTS', W / 2, H * 0.95);
};
const posterB = (g: CanvasRenderingContext2D) => {
  const W = g.canvas.width, H = g.canvas.height;
  g.fillStyle = '#2f4a8f'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f2c14e'; g.font = `bold ${W * 0.15}px Poppins, sans-serif`; g.textAlign = 'center';
  g.fillText('SAFETY', W / 2, H * 0.2); g.fillText('FIRST', W / 2, H * 0.36);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(W / 2, H * 0.45); g.lineTo(W * 0.78, H * 0.88); g.lineTo(W * 0.22, H * 0.88); g.closePath(); g.fill();
  g.fillStyle = '#c0392b'; g.font = `bold ${W * 0.3}px Poppins, sans-serif`; g.fillText('!', W / 2, H * 0.84);
};
const posterC = (g: CanvasRenderingContext2D) => {
  const W = g.canvas.width, H = g.canvas.height;
  g.fillStyle = '#f3ead2'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#2f2a4a'; g.lineWidth = W * 0.012;
  for (let i = 0; i < 6; i++) { g.strokeRect(W * 0.08, H * (0.1 + i * 0.14), W * 0.84, H * 0.1); }
  g.fillStyle = '#2f2a4a'; g.font = `bold ${W * 0.07}px Poppins, sans-serif`;
  ['MISSIONS', 'FLOWN: 112', 'RETURNED: 96', 'REPAIRED: 88', 'PARTS: LOW', 'COFFEE: OUT'].forEach((t, i) => g.fillText(t, W * 0.12, H * (0.175 + i * 0.14)));
};

const Engine: React.FC<{p: number[]; ry?: number}> = ({p, ry = 0}) => (
  <group position={p as [number, number, number]} rotation={[0, ry, 0]}>
    {/* yellow stand */}
    <Box p={[0, 0.55, 0]} s={[1.3, 0.12, 0.9]} c="#e5b53a" />
    {[-0.55, 0.55].map((x) => [-0.35, 0.35].map((z) => <Box key={`${x}${z}`} p={[x, 0.28, z]} s={[0.08, 0.56, 0.08]} c="#c99a2e" />))}
    {[-0.55, 0.55].map((x) => [-0.35, 0.35].map((z) => (
      <mesh key={`w${x}${z}`} position={[x, 0.07, z]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.07, 0.07, 0.06, 14]} /><meshStandardMaterial color="#2b2530" /></mesh>
    )))}
    {/* radial engine: crankcase + 9 cylinders + prop hub */}
    <group position={[0, 1.15, 0]} rotation={[0, Math.PI / 2, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.32, 0.32, 0.4, 24]} /><meshStandardMaterial color="#8d93a6" metalness={0.3} roughness={0.5} /></mesh>
      {Array.from({length: 9}, (_, i) => {
        const a = (i / 9) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0]} rotation={[0, 0, a - Math.PI / 2]}>
            <mesh castShadow><cylinderGeometry args={[0.11, 0.11, 0.34, 14]} /><meshStandardMaterial color="#5b5f70" roughness={0.6} /></mesh>
            {[-0.1, 0, 0.1].map((y) => <mesh key={y} position={[0, y, 0]}><torusGeometry args={[0.115, 0.018, 6, 16]} /><meshStandardMaterial color="#3d4050" /></mesh>)}
          </group>
        );
      })}
      <mesh position={[0, 0, 0.32]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.12, 0.18, 0.3, 18]} /><meshStandardMaterial color="#c3c8d4" metalness={0.4} roughness={0.3} /></mesh>
    </group>
  </group>
);

const ToolCart: React.FC<{p: number[]; ry?: number}> = ({p, ry = 0}) => (
  <group position={p as [number, number, number]} rotation={[0, ry, 0]}>
    <Box p={[0, 0.5, 0]} s={[0.9, 0.8, 0.55]} c="#c0392b" />
    {[0.25, 0.45, 0.65].map((y) => <Box key={y} p={[0, y + 0.02, 0.28]} s={[0.78, 0.14, 0.02]} c="#a5302a" />)}
    {[0.25, 0.45, 0.65].map((y) => <Box key={`h${y}`} p={[0, y + 0.02, 0.3]} s={[0.22, 0.03, 0.03]} c="#d9dde6" />)}
    <Box p={[0, 0.93, 0]} s={[0.95, 0.06, 0.6]} c="#8f2a24" />
    <Box p={[0.15, 0.99, 0.05]} s={[0.4, 0.05, 0.08]} c="#bfc4cf" r={[0, 0.4, 0]} />
    <Box p={[-0.2, 0.99, -0.1]} s={[0.3, 0.05, 0.06]} c="#bfc4cf" r={[0, -0.3, 0]} />
    <Cyl p={[-0.3, 1.05, 0.12]} r1={0.06} h={0.18} c="#e8c25a" />
    {[-0.38, 0.38].map((x) => <mesh key={x} position={[x, 0.07, 0.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 0.05, 12]} /><meshStandardMaterial color="#2b2530" /></mesh>)}
  </group>
);

const Tires: React.FC<{p: number[]; n?: number}> = ({p, n = 3}) => (
  <group position={p as [number, number, number]}>
    {Array.from({length: n}, (_, i) => (
      <mesh key={i} position={[(i % 2) * 0.06, 0.16 + i * 0.3, 0]} rotation={[Math.PI / 2, 0, i * 0.3]} castShadow receiveShadow>
        <torusGeometry args={[0.42, 0.16, 12, 28]} />
        <meshStandardMaterial color="#2e2833" roughness={0.95} />
      </mesh>
    ))}
  </group>
);

const Extinguisher: React.FC<{p: number[]}> = ({p}) => (
  <group position={p as [number, number, number]}>
    <Cyl p={[0, 0.35, 0]} r1={0.12} h={0.7} c="#d23b2f" rough={0.4} />
    <mesh position={[0, 0.72, 0]}><sphereGeometry args={[0.12, 12, 10]} /><meshStandardMaterial color="#d23b2f" /></mesh>
    <Box p={[0.05, 0.86, 0]} s={[0.14, 0.05, 0.05]} c="#2b2530" />
  </group>
);

const Sandbags: React.FC<{p: number[]}> = ({p}) => (
  <group position={p as [number, number, number]}>
    {[[0, 0], [0.62, 0], [1.24, 0], [0.31, 1], [0.93, 1], [0.62, 2]].map(([x, row], i) => (
      <mesh key={i} position={[x - 0.62, 0.15 + row * 0.27, 0]} scale={[1, 0.55, 0.7]} castShadow receiveShadow>
        <sphereGeometry args={[0.33, 14, 10]} />
        <meshStandardMaterial color="#b99d6e" roughness={1} />
      </mesh>
    ))}
  </group>
);

const Bunting: React.FC<{a: number[]; b: number[]; sag?: number}> = ({a, b, sag = 1.2}) => {
  const flags = useMemo(() => {
    const out: {p: THREE.Vector3; c: string; ry: number}[] = [];
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const n = Math.round(A.distanceTo(B) / 0.7);
    const cols = ['#d9483b', '#f3efe6', '#2f4a8f'];
    const ry = Math.atan2(-(B.z - A.z), B.x - A.x);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const p = A.clone().lerp(B, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      out.push({p, c: cols[i % 3], ry});
    }
    return out;
  }, [a, b, sag]);
  const tri = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.22, 0); s.lineTo(0.22, 0); s.lineTo(0, -0.42); s.closePath();
    return new THREE.ShapeGeometry(s);
  }, []);
  return (
    <group>
      {flags.map((f, i) => (
        <mesh key={i} geometry={tri} position={f.p} rotation={[0, f.ry, 0]}>
          <meshStandardMaterial color={f.c} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

const Mug: React.FC<{p: number[]; c: string}> = ({p, c}) => (
  <group position={p as [number, number, number]}>
    <Cyl p={[0, 0.06, 0]} r1={0.05} h={0.12} c={c} />
    <mesh position={[0.06, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.03, 0.01, 6, 12, Math.PI]} /><meshStandardMaterial color={c} /></mesh>
  </group>
);

const Hose: React.FC<{pts: number[][]; c?: string}> = ({pts, c = '#3a3f55'}) => {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 60, 0.045, 8, false), [pts]);
  return <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial color={c} roughness={0.8} /></mesh>;
};

/** High clerestory windows: bright panes high on the back and right walls */
const Windows: React.FC = () => (
  <group>
    {[-16, -10, -4, 2, 8, 14].map((x) => (
      <group key={x} position={[x, 12.2, -39.9]}>
        <mesh><planeGeometry args={[4.2, 1.6]} /><meshBasicMaterial color="#ffe7bf" /></mesh>
        <Box p={[0, 0, 0.03]} s={[0.08, 1.6, 0.04]} c="#4f4d6c" shadow={false} />
        <Box p={[0, 0, 0.03]} s={[4.2, 0.08, 0.04]} c="#4f4d6c" shadow={false} />
      </group>
    ))}
    {[-30, -22, -14, -6].map((z) => (
      <group key={z} position={[21.9, 12.2, z]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh><planeGeometry args={[4.2, 1.6]} /><meshBasicMaterial color="#ffe7bf" /></mesh>
        <Box p={[0, 0, 0.03]} s={[0.08, 1.6, 0.04]} c="#4f4d6c" shadow={false} />
      </group>
    ))}
  </group>
);

export const Dressing: React.FC<{t: number}> = ({t}) => (
  <group>
    <Windows />
    {/* near the board / characters (z -1 .. -6) */}
    <Engine p={[-5.6, 0, -2.4]} ry={0.5} />
    <ToolCart p={[-1.2, 0, -2.6]} ry={-0.2} />
    <Tires p={[-0.6, 0, -4.6]} n={4} />
    <Tires p={[-1.6, 0, -5.2]} n={2} />
    <Extinguisher p={[-6.9, 0, -1.2]} />
    <Extinguisher p={[3.6, 0, -0.6]} />
    <Sandbags p={[6.2, 0, 1.6]} />
    <Crate p={[-7.2, 0, 0.8]} s={1.0} rot={0.3} />
    <Crate p={[-7.6, 1.0, 0.9]} s={0.7} rot={-0.2} />
    <Drum p={[-13.5, 0, -1.0]} c="#3f6fb5" />
    <Drum p={[-14.2, 0, -0.3]} c="#c0473a" />
    {/* small coffee table with mugs + clipboard by the board */}
    <group position={[2.3, 0, 2.6]} rotation={[0, 0.4, 0]}>
      <Box p={[0, 0.72, 0]} s={[0.8, 0.05, 0.55]} c="#9a6a48" />
      {[-0.32, 0.32].map((x) => [-0.2, 0.2].map((z) => <Box key={`${x}${z}`} p={[x, 0.36, z]} s={[0.05, 0.72, 0.05]} c="#6a4430" />))}
      <Mug p={[-0.2, 0.75, 0.05]} c="#f3efe6" />
      <Mug p={[-0.05, 0.75, -0.12]} c="#d9483b" />
      <Box p={[0.18, 0.76, 0.02]} s={[0.25, 0.02, 0.34]} c="#f3efe6" r={[0, 0.2, 0]} />
      <Box p={[0.18, 0.775, -0.12]} s={[0.12, 0.02, 0.04]} c="#8a6a4a" r={[0, 0.2, 0]} />
    </group>
    <Hose pts={[[2.6, 0.04, -2.0], [2.0, 0.04, -0.8], [2.8, 0.04, 0.4], [3.8, 0.04, 1.0], [4.6, 0.04, 0.2]]} />
    {/* wall posters (back wall + right wall) and a mission tally board */}
    <Poster p={[-12, 4.2, -39.8]} ry={0} w={2.4} h={3.2} draw={posterA} />
    <Poster p={[-8.5, 4.2, -39.8]} ry={0} w={2.4} h={3.2} draw={posterB} />
    <Poster p={[21.8, 4.0, -6]} ry={-Math.PI / 2} w={2.6} h={3.4} draw={posterC} />
    <Poster p={[21.8, 4.0, -12]} ry={-Math.PI / 2} w={2.4} h={3.2} draw={posterA} />
    {/* bunting across the hangar */}
    <Bunting a={[-21.5, 11, -6]} b={[21.5, 11, -6]} sag={1.6} />
    <Bunting a={[-21.5, 11, -20]} b={[21.5, 11, -20]} sag={1.6} />
    {/* a second bomber under repair: nose section on trestles, engine cowl off */}
    <group position={[-11, 0, -24]} rotation={[0, -0.7, 0]}>
      <Bomber t={t} holes={0.4} />
      <Box p={[-1.2, 0.6, 3.3]} s={[0.6, 1.2, 0.6]} c="#e5b53a" />
    </group>
    {/* workbench with vise along the right wall */}
    <group position={[17.5, 0, 0]}>
      <Box p={[0, 1.0, 0]} s={[1.4, 0.12, 4]} c="#9a6a48" />
      {[-1.8, 1.8].map((z) => [-0.55, 0.55].map((x) => <Box key={`${x}${z}`} p={[x, 0.5, z]} s={[0.1, 1.0, 0.1]} c="#6a4430" />))}
      <Box p={[0, 1.18, 1.2]} s={[0.3, 0.25, 0.4]} c="#3f6fb5" />
      <Box p={[0.1, 1.12, -0.8]} s={[0.5, 0.14, 0.35]} c="#c0392b" />
      <Box p={[-0.6, 2.2, 0]} s={[0.05, 1.6, 3.6]} c="#c8b28a" />
    </group>
  </group>
);
