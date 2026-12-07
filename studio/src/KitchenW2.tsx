import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, useCanvasTexture} from './three-parts';
import {NOINK} from './lib/ink';
import {baked, SmokePlume, HangingBulb} from './world';
import {Model} from './assets';
const F = (n: string) => `models/furniture/${n}.glb`;

// World 2.0 home kitchen (PBR) for the pressure-cooker analogy: x -4..4, back wall z -1.6, counter along it, gas stove at x 0
// with a pressure cooker on the front burner. Cooker top (whistle) at COOKER_TOP.
const CK = 1.55;   // cooker scale about its base on the burner (y 0.93)
export const COOKER: [number, number, number] = [0, 0.93 + 0.32 * CK, -0.95];
export const COOKER_TOP: [number, number, number] = [0, 0.93 + 0.58 * CK, -0.95];
const BW = -1.6, H = 3.0;

/** soft white steam puff sprite */
const Puff: React.FC<{p: [number, number, number]; s: number; a: number; cam: number[]; tex: THREE.Texture}> = ({p, s, a, cam, tex}) => (
  <mesh position={p} rotation={[0, Math.atan2(cam[0] - p[0], cam[2] - p[2]), 0]} scale={s} renderOrder={5} onUpdate={(m) => m.layers.set(NOINK)}>
    <planeGeometry args={[1, 1]} />
    <meshBasicMaterial map={tex} transparent opacity={a} depthWrite={false} toneMapped={false} />
  </mesh>
);

/** steam: `whistle` 0..1 jets up out of the whistle; `burst` 0..1 blows sideways out of the lid rim; t drives the drift */
// mom's hand pressing the whistle down ("Block the whistle"): round white hand + thin dark stick arm toward her
const HAND_TOP: [number, number, number] = [0, 1.585, 0];
const BlockingHand: React.FC = () => {
  const arm = useMemo(() => {
    const to = new THREE.Vector3(0.62, 0.42, 0.38), len = to.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().normalize());
    const mid = to.clone().multiplyScalar(0.5).add(new THREE.Vector3(...HAND_TOP));
    return {q, mid, len};
  }, []);
  return (
    <group>
      <mesh position={arm.mid} quaternion={arm.q} castShadow><cylinderGeometry args={[0.009, 0.009, arm.len, 10]} /><meshStandardMaterial color="#2a201d" roughness={0.6} /></mesh>
      <mesh position={HAND_TOP} scale={[1, 0.8, 1]} castShadow><sphereGeometry args={[0.05, 24, 16]} /><meshStandardMaterial color="#ffffff" roughness={0.5} /></mesh>
    </group>
  );
};

export const KitchenSet: React.FC<{t: number; cam: number[]; whistle: number; burst: number; plugged: boolean; shake: number}> = ({t, cam, whistle, burst, plugged, shake}) => {
  const T = {planks: baked('planks', [2.6, 2.1]), plaster: baked('plaster', [2.5, 1]), tiles: baked('tiles', [4, 0.5]), wood: baked('wood', [4, 1]), counter: baked('counter', [4, 0.4]), steel: baked('steel', [1, 1])};
  const tiles = useCanvasTexture(256, 256, (g) => {
    g.fillStyle = '#e9eef6'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#b8c3d8'; g.lineWidth = 4;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
    g.fillStyle = '#5d86c9'; for (const [x, y] of [[32, 32], [160, 96], [96, 160], [224, 224]]) { g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 14, y); g.lineTo(x, y + 14); g.lineTo(x - 14, y); g.fill(); }
  }, [], [6, 2]);
  const wall = useCanvasTexture(64, 64, (g) => { g.fillStyle = '#f2d9a8'; g.fillRect(0, 0, 64, 64); }, []);
  const floor = useCanvasTexture(256, 256, (g) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#c9a27a' : '#e6cfaa'; g.fillRect(i * 64, j * 64, 64, 64); }
  }, [], [5, 5]);
  const puff = useCanvasTexture(128, 128, (g) => {
    // cartoon steam: white puff with a cool grey rim so it reads against light tiles
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#aab6cc'; g.lineWidth = 7;
    for (const [x, y, r] of [[64, 70, 40], [40, 60, 26], [88, 58, 28], [64, 42, 28]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
    for (const [x, y, r] of [[64, 70, 40], [40, 60, 26], [88, 58, 28], [64, 42, 28]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  }, []);
  const sx = Math.sin(t * 55) * 0.012 * shake, sz = Math.cos(t * 47) * 0.01 * shake;
  // whistle weight jiggles while it screams
  const jig = whistle > 0 && !plugged ? Math.sin(t * 70) * 0.012 : 0;
  const puffs: React.ReactNode[] = [];
  if (whistle > 0 && !plugged) {
    for (let i = 0; i < 14; i++) {
      const age = ((t * 1.3 + i / 14) % 1);
      const y = COOKER_TOP[1] + 0.08 + age * 1.3;
      const x = COOKER_TOP[0] + Math.sin(i * 2.7 + age * 3) * 0.08 * (1 + age * 3);
      puffs.push(<Puff key={`w${i}`} tex={puff} cam={cam} p={[x, y, COOKER_TOP[2] + 0.05]} s={0.16 + age * 0.75} a={whistle * (1 - age)} />);
    }
  }
  if (burst > 0) {
    for (let i = 0; i < 22; i++) {
      const side = i % 2 ? 1 : -1, age = ((t * 1.6 + i / 22) % 1);
      const x = COOKER[0] + side * (0.38 + age * 1.7);
      const y = COOKER[1] + 0.12 + age * 0.4 + Math.sin(i * 1.7) * 0.06;
      puffs.push(<Puff key={`b${i}`} tex={puff} cam={cam} p={[x, y, COOKER[2] + 0.15 + Math.cos(i) * 0.1]} s={0.3 + age * 1.0} a={burst * (1 - age * 0.7)} />);
    }
  }
  return (
    <group>
      {/* Ricks Clips interior: one bare bulb over the stove and mom, dark walls, warm pool */}
      <hemisphereLight args={['#c9b8a0', '#2a1c14', 0.18]} />
      <HangingBulb p={[0.55, 2.35, -0.45]} ceil={H} power={1.0} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.5]} receiveShadow><planeGeometry args={[8, 6.5]} /><meshStandardMaterial map={T.planks.map} normalMap={T.planks.normal} roughness={0.55} /></mesh>
      <mesh position={[0, H / 2, BW]} receiveShadow><planeGeometry args={[8, H]} /><meshStandardMaterial map={T.plaster.map} normalMap={T.plaster.normal} color="#3f5258" roughness={0.92} /></mesh>
      <mesh position={[0, 1.45, BW + 0.01]} receiveShadow><planeGeometry args={[8, 1.0]} /><meshStandardMaterial map={T.tiles.map} normalMap={T.tiles.normal} roughness={0.25} /></mesh>
      <mesh position={[-4, H / 2, 1.5]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[6.5, H]} /><meshStandardMaterial map={T.plaster.map} normalMap={T.plaster.normal} color="#3f5258" /></mesh>
      <mesh position={[4, H / 2, 1.5]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[6.5, H]} /><meshStandardMaterial map={T.plaster.map} normalMap={T.plaster.normal} color="#3f5258" /></mesh>
      {/* counter */}
      <mesh position={[0, 0.42, BW + 0.35]} castShadow receiveShadow><boxGeometry args={[8, 0.84, 0.7]} /><meshStandardMaterial map={T.wood.map} normalMap={T.wood.normal} color="#7fa3d8" roughness={0.55} /></mesh>
      <mesh position={[0, 0.87, BW + 0.36]} castShadow receiveShadow><boxGeometry args={[8, 0.06, 0.74]} /><meshStandardMaterial map={T.counter.map} normalMap={T.counter.normal} roughness={0.22} metalness={0.05} /></mesh>
      {[-3, -1.8, 1.8, 3].map((x) => <Box key={x} p={[x, 0.45, BW + 0.71]} s={[1.1, 0.7, 0.02]} c="#7fa0d4" />)}
      {[-3, -1.8, 1.8, 3].map((x) => <Box key={`h${x}`} p={[x + 0.4, 0.62, BW + 0.73]} s={[0.04, 0.16, 0.03]} c="#e8c25a" shadow={false} />)}
      {/* gas stove */}
      <mesh position={[0, 0.93, -0.95]} castShadow receiveShadow><boxGeometry args={[1.1, 0.07, 0.55]} /><meshStandardMaterial map={T.steel.map} normalMap={T.steel.normal} color="#9aa0aa" metalness={0.9} roughness={0.32} /></mesh>
      <Box p={[0, 0.93, -0.66]} s={[1.1, 0.07, 0.03]} c="#c9ced8" />
      {[-0.2, 0.2].map((x) => <Cyl key={x} p={[x, 0.95, -0.66]} r1={0.025} h={0.02} c="#d9483b" rot={[Math.PI / 2, 0, 0]} />)}
      <Cyl p={[0.32, 0.975, -0.95]} r1={0.12} h={0.02} c="#3a3f52" />
      {/* blue flame ring under the cooker */}
      {Array.from({length: 10}, (_, i) => { const a = i * 0.628; return <mesh key={i} position={[COOKER[0] + Math.cos(a) * 0.14, 0.985 + Math.abs(Math.sin(t * 20 + i)) * 0.01, COOKER[2] + Math.sin(a) * 0.14]}><coneGeometry args={[0.025, 0.07, 8]} /><meshBasicMaterial color="#5aa8ff" /></mesh>; })}
      {/* pressure cooker */}
      <group position={[COOKER[0] + sx, 0.93 * (1 - CK), COOKER[2] + sz]} scale={CK}>
        <mesh position={[0, 1.15, 0]} castShadow receiveShadow><cylinderGeometry args={[0.24, 0.22, 0.36, 48]} /><meshStandardMaterial map={T.steel.map} color="#e2e6ee" metalness={0.95} roughness={0.22} /></mesh>
        <mesh position={[0, 1.345, 0]}><cylinderGeometry args={[0.236, 0.236, 0.04, 48]} /><meshStandardMaterial color="#c9ced8" metalness={0.95} roughness={0.25} /></mesh>
        <mesh position={[0, 1.3, 0]} scale={[1, 0.55, 1]}><sphereGeometry args={[0.24, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#eef1f6" metalness={0.95} roughness={0.2} /></mesh>
        <Cyl p={[0, 1.325, 0]} r1={0.245} h={0.025} c="#2b2026" />
        <Box p={[0.46, 1.36, 0]} s={[0.46, 0.06, 0.08]} c="#1f1a24" />
        <Box p={[-0.33, 1.33, 0]} s={[0.16, 0.06, 0.07]} c="#1f1a24" />
        <Cyl p={[0, 1.43, 0]} r1={0.025} h={0.06} c="#8a909c" />
        {plugged ? (
          <group>
            <Cyl p={[0, 1.5, 0]} r1={0.06} r2={0.05} h={0.09} c="#c08a55" />
            {burst < 0.3 ? <BlockingHand /> : null}
          </group>
        ) : (
          <group position={[0, 1.48 + jig, 0]}>
            <Cyl p={[0, 0, 0]} r1={0.06} r2={0.045} h={0.08} c="#2b2026" />
            <mesh position={[0, 0.04, 0]}><sphereGeometry args={[0.03, 12, 8]} /><meshStandardMaterial color="#2b2026" /></mesh>
          </group>
        )}
      </group>
      {/* steel shelf of dabbas + spice rack + window */}
      <Box p={[-1.8, 2.05, BW + 0.15]} s={[2.0, 0.05, 0.3]} c="#c9ced8" />
      {[-2.6, -2.2, -1.8, -1.4, -1.0].map((x, i) => <mesh key={x} position={[x, 2.2 + (i % 2) * 0.02, BW + 0.15]} castShadow><cylinderGeometry args={[0.12, 0.12, 0.26 + (i % 2) * 0.04, 40]} /><meshStandardMaterial color="#e6e9ef" metalness={0.95} roughness={0.2} /></mesh>)}
      <Box p={[1.9, 1.95, BW + 0.12]} s={[1.6, 0.05, 0.22]} c="#8a5a3a" />
      {['#d9483b', '#e8b93a', '#4f9a6a', '#c8643c', '#8a5ac9', '#e98a4a'].map((c, i) => (
        <group key={c} position={[1.3 + i * 0.24, 2.05, BW + 0.12]}>
          <Cyl p={[0, 0, 0]} r1={0.07} h={0.18} c="#f4efe6" />
          <Cyl p={[0, -0.03, 0]} r1={0.065} h={0.1} c={c} />
        </group>
      ))}
      <group position={[0, 2.35, BW + 0.02]}>
        <mesh><planeGeometry args={[1.2, 0.8]} /><meshBasicMaterial color="#1c2448" /></mesh>
        <Box p={[0, 0, 0.03]} s={[1.28, 0.06, 0.06]} c="#4a3426" />
        <Box p={[0, 0.42, 0.03]} s={[1.32, 0.06, 0.06]} c="#4a3426" />
        <Box p={[0, -0.42, 0.05]} s={[1.36, 0.06, 0.12]} c="#4a3426" />
        <Box p={[0, 0, 0.03]} s={[0.06, 0.84, 0.06]} c="#f6f3ec" />
      </group>
      {/* hanging ladles */}
      <Box p={[-0.95, 1.85, BW + 0.05]} s={[0.7, 0.03, 0.03]} c="#8a909c" />
      {[-1.2, -0.95, -0.7].map((x, i) => (
        <group key={x} position={[x, 1.62 - i * 0.03, BW + 0.08]}>
          <Box p={[0, 0, 0]} s={[0.025, 0.42, 0.02]} c="#aeb4c0" />
          <mesh position={[0, -0.24, 0.02]}><sphereGeometry args={[0.06, 12, 8]} /><meshStandardMaterial color="#c9ced8" /></mesh>
        </group>
      ))}
      {/* chopping board, onions, tomatoes, steel plate */}
      <Box p={[-1.1, 0.92, -1.0]} s={[0.55, 0.03, 0.35]} c="#c9955c" />
      {[[-1.25, '#d9483b'], [-1.05, '#d9483b'], [-0.92, '#b55a9a']].map(([x, c]) => <mesh key={String(x)} position={[x as number, 0.98, -1.0]}><sphereGeometry args={[0.055, 14, 10]} /><meshStandardMaterial color={c as string} /></mesh>)}
      <Cyl p={[1.1, 0.915, -1.0]} r1={0.2} h={0.02} c="#d6dae2" metal={0.2} />
      {/* fridge on the right */}
      <group position={[3.3, 0, -1.0]}>
        <Box p={[0, 0.95, 0]} s={[0.9, 1.9, 0.8]} c="#e9eef6" />
        <Box p={[-0.36, 1.2, 0.41]} s={[0.04, 0.5, 0.04]} c="#9aa3b5" />
        <Box p={[0, 1.55, 0.41]} s={[0.25, 0.18, 0.01]} c="#e8b93a" r={[0, 0, 0.1]} />
      </group>
      {whistle > 0 && !plugged ? <SmokePlume dark={false} t={t} cam={cam as [number, number, number]} n={24} life={0.9} rise={1.1} grow={2.2} size={0.14} emit={() => [COOKER_TOP[0], COOKER_TOP[1] + 0.06, COOKER_TOP[2]]} /> : null}
      {burst > 0 ? <SmokePlume dark={false} t={t} cam={cam as [number, number, number]} n={34} life={1.1} rise={0.55} grow={1.6} size={0.32} emit={(a) => [COOKER[0] + (Math.floor(a * 97) % 2 ? 1 : -1) * (0.4 + a * 1.4), COOKER[1] + 0.2, COOKER[2] + 0.1]} /> : null}
      <Model url={F('kitchenCoffeeMachine')} p={[1.6, 0.9, -1.25]} s={2.2} />
      <Model url={F('pottedPlant')} p={[-3.3, 0.9, -1.25]} s={1.2} />
      <Model url={F('plantSmall2')} p={[0.5, 1.95, BW + 0.12]} s={2.2} />
    </group>
  );
};
