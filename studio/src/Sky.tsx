import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCanvasTexture} from './three-parts';
import {Bomber} from './Bomber';

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const Cloud: React.FC<{p: number[]; s: number; seed: number; tint: string; shade: string}> = ({p, s, seed, tint, shade}) => {
  const blobs = useMemo(() => {
    const r = rng(seed + 1);
    return Array.from({length: 9}, () => [(r() - 0.5) * 6, (r() - 0.3) * 1.6, (r() - 0.5) * 3, 1.3 + r() * 1.6]);
  }, [seed]);
  return (
    <group position={p as [number, number, number]} scale={s}>
      {blobs.map((b, i) => (
        <mesh key={i} position={[b[0], b[1], b[2]]} castShadow={false}>
          <sphereGeometry args={[b[3], 20, 14]} />
          <meshStandardMaterial color={tint} emissive={shade} emissiveIntensity={0.55} roughness={1} />
        </mesh>
      ))}
    </group>
  );
};

/** Formation flying through sunset clouds. mode 'battle' = flak + one plane going down; 'lost' = dusk, damaged planes sinking away. */
export const SkySet: React.FC<{t: number; mode: 'battle' | 'lost'; camZ: number}> = ({t, mode, camZ}) => {
  const dusk = mode === 'lost';
  const bg = useCanvasTexture(512, 1024, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    if (!dusk) {
      g.addColorStop(0, '#3d4a9a'); g.addColorStop(0.42, '#8f7ac0'); g.addColorStop(0.62, '#f4a07a'); g.addColorStop(0.72, '#ffd9a0'); g.addColorStop(0.74, '#b88fa8'); g.addColorStop(1, '#4b3f7a');
    } else {
      g.addColorStop(0, '#221d52'); g.addColorStop(0.45, '#5b3f86'); g.addColorStop(0.64, '#d9707a'); g.addColorStop(0.72, '#f6a98a'); g.addColorStop(0.74, '#7d5a8a'); g.addColorStop(1, '#2c2552');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 1024);
  }, [dusk]);
  const clouds = useMemo(() => {
    const r = rng(dusk ? 31 : 9);
    return Array.from({length: 40}, (_, i) => {
      let x = (r() - 0.5) * 160; const y = -16 + r() * 20, z = -50 - r() * 230;
      if (Math.abs(x) < 18 && z > -110) x += x < 0 ? -18 : 18;           // keep the lens and the formation clear
      return {p: [x, y, z], s: 2 + r() * 3.5, seed: i};
    });
  }, [dusk]);
  const tint = dusk ? '#e9a6a0' : '#ffe3c4';
  const shade = dusk ? '#7d5a96' : '#e2a98a';
  const planes = mode === 'battle'
    ? [[-10, 2.5, -30], [-2, 4.5, -36], [7, 1.5, -42], [-17, 5, -46], [13, 3.5, -52]]
    : [[-12, 5, -32], [-1, 7, -42], [-8, 2, -54]];
  return (
    <group>
      <mesh scale={[-1, 1, 1]}>
        <sphereGeometry args={[400, 32, 24]} />
        <meshBasicMaterial map={bg} side={THREE.BackSide} fog={false} />
      </mesh>
      <mesh position={[-140, 40, -330]}>
        <circleGeometry args={[34, 40]} />
        <meshBasicMaterial color={dusk ? '#ffc29a' : '#fff4d6'} fog={false} />
      </mesh>
      <hemisphereLight args={[dusk ? '#8a78d0' : '#a9b8ff', dusk ? '#6a3f5a' : '#c7907a', 1.0]} />
      <directionalLight position={[-60, 30, -40]} intensity={2.6} color={dusk ? '#ffb38a' : '#ffd8a8'} />
      {clouds.map((c, i) => <Cloud key={i} p={[c.p[0], c.p[1], c.p[2] + ((camZ * 0.0) % 1)]} s={c.s} seed={c.seed} tint={tint} shade={shade} />)}
      {planes.map((p, i) => {
        let x = p[0] + t * 3.2, y = p[1] + Math.sin(t * 1.2 + i) * 0.25, z = p[2];
        let rz = 0, rx = 0;
        if (mode === 'lost') {
          const tt = Math.max(0, t - 0.3 * i);
          y = p[1] - tt * tt * 0.35;
          rz = -0.15 - tt * 0.05;
          rx = 0.2;
        }
        return (
          <group key={i} position={[x, y, z]} rotation={[rx, 0.45, rz]} scale={0.9}>
            <group position={[0, -2, 0]}><Bomber t={t} spin gear={false} /></group>
            {mode === 'lost' ? <Smoke t={t} seed={i} /> : null}
          </group>
        );
      })}
      {mode === 'battle' ? <Falling t={t} /> : null}
      {mode === 'battle' ? <Flak t={t} /> : null}
    </group>
  );
};

const Smoke: React.FC<{t: number; seed: number}> = ({t, seed}) => {
  const puffs = Array.from({length: 16}, (_, k) => k);
  return (
    <group>
      {puffs.map((k) => {
        const age = (t * 3 + k * 0.6 + seed) % 9.6;
        return (
          <mesh key={k} position={[-age * 1.6 + 2, 0.4 + age * 0.12, -3.1]}>
            <sphereGeometry args={[0.35 + age * 0.14, 10, 8]} />
            <meshStandardMaterial color="#3e3550" transparent opacity={Math.max(0, 0.75 - age * 0.075)} depthWrite={false} />
          </mesh>
        );
      })}
      <mesh position={[2.2, 0, -3.1]}><sphereGeometry args={[0.55, 12, 10]} /><meshBasicMaterial color="#ff8a3c" transparent opacity={0.75} /></mesh>
    </group>
  );
};

const Falling: React.FC<{t: number}> = ({t}) => {
  const tt = Math.max(0, t - 1.4);
  return (
    <group position={[-8 + t * 3, 7 - tt * tt * 0.9, -28]} rotation={[0.1 + tt * 0.06, 0.45, -0.15 - tt * 0.16]} scale={0.9}>
      <group position={[0, -2, 0]}><Bomber t={t} spin gear={false} /></group>
      {tt > 0 ? <Smoke t={t} seed={3} /> : null}
    </group>
  );
};

const Flak: React.FC<{t: number}> = ({t}) => {
  const bursts = useMemo(() => {
    const r = rng(4);
    return Array.from({length: 18}, () => ({t0: -0.4 + r() * 5, p: [(r() - 0.5) * 50, -1 + r() * 10, -24 - r() * 40]}));
  }, []);
  return (
    <group>
      {bursts.map((b, i) => {
        const age = t - b.t0;
        if (age < 0 || age > 2.4) return null;
        const a = 1 - age / 2.4;
        return (
          <group key={i} position={b.p as [number, number, number]}>
            {age < 0.15 ? <mesh><sphereGeometry args={[1.4, 12, 10]} /><meshBasicMaterial color="#ffc070" transparent opacity={0.9} /></mesh> : null}
            {[0, 1, 2, 3, 4].map((k) => (
              <mesh key={k} position={[Math.cos(k * 1.3) * (0.5 + age * 0.5), Math.sin(k * 1.9) * 0.4, Math.sin(k * 1.3) * 0.5]}>
                <sphereGeometry args={[0.7 + age * 0.7, 10, 8]} />
                <meshStandardMaterial color="#3a3148" transparent opacity={a * 0.85} depthWrite={false} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};
