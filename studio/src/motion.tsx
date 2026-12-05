// Motion kit: things that MOVE and must read as moving, with a clear direction, in a single frame.
// Rule of thumb (Ricks grammar): a moving object always carries 2+ cues — something it moves ON or THROUGH (rails,
// road, air rings), something it leaves BEHIND (smoke, tracer, dust, speed lines), and the camera either tracks it
// or lets it cross the frame. Nothing teleports: show the path, the travel, then the arrival/impact.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, useCanvasTexture} from './three-parts';
import {NOINK} from './lib/ink';

type V3 = [number, number, number];
const noInk = (m: THREE.Object3D) => m.layers.set(NOINK);

// ---------------------------------------------------------------- paths
/** a ground path (y = 0) through control points; `at(s)` gives position + heading at distance s (metres) */
export const makePath = (pts: V3[]) => {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const len = curve.getLength();
  // precomputed table every 0.2 m: at() is a cheap lerp (scenes call it hundreds of thousands of times)
  const STEP = 0.2, n = Math.ceil(len / STEP) + 1, P = new Float32Array(n * 3), T = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = Math.min(1, (i * STEP) / len), p = curve.getPointAt(u), t = curve.getTangentAt(u); P.set([p.x, p.y, p.z], i * 3); T.set([t.x, t.y, t.z], i * 3); }
  const at = (s: number) => {
    const f = THREE.MathUtils.clamp(s, 0, len) / STEP, i = Math.min(n - 2, Math.floor(f)), k = f - i, j = i * 3, q = j + 3;
    const p: V3 = [P[j] + (P[q] - P[j]) * k, P[j + 1] + (P[q + 1] - P[j + 1]) * k, P[j + 2] + (P[q + 2] - P[j + 2]) * k];
    const t: V3 = [T[j] + (T[q] - T[j]) * k, T[j + 1] + (T[q + 1] - T[j + 1]) * k, T[j + 2] + (T[q + 2] - T[j + 2]) * k];
    return {p, yaw: Math.atan2(t[0], t[2]), t};
  };
  /** horizontal distance from (x, z) to the path (coarse 1 m scan, then exact on the table) */
  const dist = (x: number, z: number) => {
    let best = 1e9;
    for (let i = 0; i < n; i += 5) { const dx = P[i * 3] - x, dz = P[i * 3 + 2] - z, d = dx * dx + dz * dz; if (d < best) best = d; }
    return Math.sqrt(best);
  };
  return {curve, len, at, dist};
};
export type Path = ReturnType<typeof makePath>;

// ---------------------------------------------------------------- railway
/** railway on a path: gravel bed, wooden sleepers every 0.6 m, two steel rails (1.0 m gauge, cartoon scale) */
export const Track: React.FC<{path: Path; gauge?: number; bed?: boolean}> = ({path, gauge = 1.0, bed = true}) => {
  const items = useMemo(() => {
    const out: {p: V3; yaw: number}[] = [];
    for (let s = 0; s <= path.len; s += 0.6) out.push(path.at(s));
    return out;
  }, [path]);
  const rails = useMemo(() => {
    const segs: {p: V3; yaw: number; l: number}[][] = [[], []];
    const step = 0.5;
    for (let s = 0; s < path.len; s += step) {
      const a = path.at(s), b = path.at(Math.min(path.len, s + step));
      [-1, 1].forEach((side, k) => {
        const nx = Math.cos(a.yaw) * side * gauge / 2, nz = -Math.sin(a.yaw) * side * gauge / 2;
        const mx = Math.cos(b.yaw) * side * gauge / 2, mz = -Math.sin(b.yaw) * side * gauge / 2;
        const A: V3 = [a.p[0] + nx, 0, a.p[2] + nz], B: V3 = [b.p[0] + mx, 0, b.p[2] + mz];
        segs[k].push({p: [(A[0] + B[0]) / 2, 0.17, (A[2] + B[2]) / 2], yaw: Math.atan2(B[0] - A[0], B[2] - A[2]), l: Math.hypot(B[0] - A[0], B[2] - A[2]) + 0.01});
      });
    }
    return segs;
  }, [path, gauge]);
  return (
    <group>
      {items.map((it, i) => (
        <group key={i} position={[it.p[0], 0, it.p[2]]} rotation={[0, it.yaw, 0]}>
          {bed ? <Box p={[0, 0.04, 0]} s={[gauge + 1.0, 0.08, 0.66]} c={i % 2 ? '#9a948c' : '#a39d94'} shadow={false} /> : null}
          <Box p={[0, 0.12, 0]} s={[gauge + 0.6, 0.07, 0.24]} c={i % 3 ? '#6e4a32' : '#7a5238'} />
        </group>
      ))}
      {rails.map((side, k) => side.map((r, i) => (
        <group key={`${k}-${i}`} position={r.p} rotation={[0, r.yaw, 0]}>
          <Box p={[0, 0, 0]} s={[0.07, 0.08, r.l]} c="#8f96a3" shadow={false} />
          <Box p={[0, 0.045, 0]} s={[0.05, 0.02, r.l]} c="#d9dde6" shadow={false} />
        </group>
      )))}
    </group>
  );
};

// ---------------------------------------------------------------- smoke / dust puffs
const usePuffTex = (rim = '#aab6cc', fill = '#ffffff') =>
  useCanvasTexture(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128); g.fillStyle = fill; g.strokeStyle = rim; g.lineWidth = 7;
    const blobs = [[64, 70, 40], [40, 60, 26], [88, 58, 28], [64, 42, 28]];
    for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
    for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  }, [rim, fill]);
const Puff: React.FC<{p: V3; s: number; a: number; cam: V3; tex: THREE.Texture}> = ({p, s, a, cam, tex}) =>
  a <= 0.01 ? null : (
    <mesh position={p} rotation={[0, Math.atan2(cam[0] - p[0], cam[2] - p[2]), 0]} scale={s} renderOrder={5} onUpdate={noInk}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} transparent opacity={a} depthWrite={false} toneMapped={false} />
    </mesh>
  );

/** dust kicked up at a point (wheels, feet, impacts). t0 = when it starts */
export const Dust: React.FC<{p: V3; t: number; t0: number; cam: V3; n?: number; spread?: number; color?: string}> = ({p, t, t0, cam, n = 6, spread = 0.8, color = '#d9c7a6'}) => {
  const tex = usePuffTex('#b8a27a', color);
  const age = t - t0;
  if (age < 0 || age > 1.4) return null;
  return (
    <>
      {Array.from({length: n}, (_, i) => {
        const a = (i / n) * Math.PI * 2, r = spread * Math.min(1, age * 2.2);
        return <Puff key={i} tex={tex} cam={cam} p={[p[0] + Math.cos(a) * r * 0.6, p[1] + 0.15 + age * 0.35, p[2] + Math.sin(a) * r * 0.3]} s={0.25 + age * 0.5} a={1 - age / 1.4} />;
      })}
    </>
  );
};

// ---------------------------------------------------------------- speed lines
/** streaks trailing an object moving along heading `yaw`: shows speed + direction in a still */
export const SpeedLines: React.FC<{p: V3; yaw: number; t: number; n?: number; len?: number; spread?: [number, number]; color?: string; strength?: number}> = ({p, yaw, t, n = 9, len = 2.4, spread = [1.4, 1.2], color = '#ffffff', strength = 1}) => (
  <group position={p} rotation={[0, yaw, 0]}>
    {Array.from({length: n}, (_, i) => {
      const r1 = Math.sin(i * 12.9898) * 43758.5453 % 1, r2 = Math.sin(i * 78.233) * 12345.678 % 1;
      const x = (r1 - 0.5) * spread[0] * 2, y = 0.2 + Math.abs(r2) * spread[1];
      const flick = 0.55 + 0.45 * Math.sin(t * 40 + i * 2.1);
      const l = len * (0.5 + Math.abs(r2) * 0.7);
      return (
        <mesh key={i} position={[x, y, -l / 2 - 0.6 - ((t * 9 + i * 0.37) % 0.6)]} renderOrder={6} onUpdate={noInk}>
          <boxGeometry args={[0.025, 0.025, l]} />
          <meshBasicMaterial color={color} transparent opacity={0.85 * flick * strength} depthWrite={false} toneMapped={false} />
        </mesh>
      );
    })}
  </group>
);

// ---------------------------------------------------------------- direction arrow
/** fat cartoon arrow lying in the air, pointing along yaw; pops in with `a` 0..1 */
export const DirArrow: React.FC<{p: V3; yaw: number; a: number; len?: number; color?: string; pitch?: number}> = ({p, yaw, a, len = 1.6, color = '#f2c230', pitch = 0}) => {
  const geo = useMemo(() => {
    const sh = new THREE.Shape(), w = 0.16, hw = 0.38, hl = 0.5;
    sh.moveTo(-w, 0); sh.lineTo(-w, len - hl); sh.lineTo(-hw, len - hl); sh.lineTo(0, len); sh.lineTo(hw, len - hl); sh.lineTo(w, len - hl); sh.lineTo(w, 0); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {depth: 0.08, bevelEnabled: false});
    g.translate(0, -len / 2, -0.04);
    return g;
  }, [len]);
  if (a <= 0) return null;
  const k = a < 1 ? 0.3 + 0.7 * a + 0.15 * Math.sin(a * Math.PI) : 1;
  return (
    <group position={p} rotation={[0, yaw, 0]} scale={k}>
      {/* two crossed fins (flat + upright) so the arrow reads from any camera angle, never as an edge-on plank */}
      <mesh geometry={geo} rotation={[Math.PI / 2 + pitch, 0, 0]} castShadow><meshStandardMaterial color={color} /></mesh>
      <mesh geometry={geo} rotation={[Math.PI / 2 + pitch, 0, Math.PI / 2]} castShadow><meshStandardMaterial color={color} /></mesh>
    </group>
  );
};

// ---------------------------------------------------------------- train
const Wheel: React.FC<{p: V3; r: number; rot: number; c?: string}> = ({p, r, rot, c = '#c43a32'}) => (
  <group position={p} rotation={[rot, 0, 0]}>
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r, r, 0.08, 24]} /><meshStandardMaterial color={c} /></mesh>
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.3, r * 0.3, 0.1, 12]} /><meshStandardMaterial color="#2b2026" /></mesh>
    {[0, 1, 2, 3].map((i) => <Box key={i} p={[0, 0, 0]} s={[0.1, r * 1.7, 0.04]} c="#2b2026" r={[i * Math.PI / 4, 0, 0]} shadow={false} />)}
  </group>
);

const Loco: React.FC<{rot: number; color: string}> = ({rot, color}) => (
  <group>
    <Box p={[0, 0.42, -0.1]} s={[1.05, 0.14, 3.0]} c="#2b2026" />
    <Cyl p={[0, 0.95, 0.35]} r1={0.45} h={2.0} c={color} rot={[Math.PI / 2, 0, 0]} />
    <Cyl p={[0, 0.95, 1.37]} r1={0.46} h={0.06} c="#2b2026" rot={[Math.PI / 2, 0, 0]} />
    <Cyl p={[0, 1.6, 1.0]} r1={0.13} r2={0.2} h={0.5} c="#2b2026" />
    <Cyl p={[0, 1.88, 1.0]} r1={0.24} r2={0.17} h={0.1} c="#2b2026" />
    <mesh position={[0, 1.38, 0.45]}><sphereGeometry args={[0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#e8b93a" /></mesh>
    <Box p={[0, 1.15, -1.0]} s={[1.15, 1.3, 1.0]} c={color} />
    <Box p={[0, 1.85, -1.0]} s={[1.3, 0.1, 1.2]} c="#2b2026" />
    {[-1, 1].map((sd) => <Box key={sd} p={[sd * 0.58, 1.32, -1.0]} s={[0.02, 0.4, 0.55]} c="#fff1b8" shadow={false} />)}
    <mesh position={[0, 0.95, 1.42]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.12, 0.05, 16]} /><meshBasicMaterial color="#fff6c0" /></mesh>
    {/* cow-catcher */}
    <mesh position={[0, 0.42, 1.6]} rotation={[0.5, 0, 0]}><boxGeometry args={[1.0, 0.5, 0.1]} /><meshStandardMaterial color="#c43a32" /></mesh>
    {[1.0, 0.25, -0.5].map((z, i) => [-1, 1].map((sd) => <Wheel key={`${i}${sd}`} p={[sd * 0.5, i === 0 ? 0.32 : 0.42, z]} r={i === 0 ? 0.25 : 0.36} rot={rot * (i === 0 ? 1.44 : 1)} />))}
    {/* connecting rod moves with the wheels */}
    {[-1, 1].map((sd) => <Box key={sd} p={[sd * 0.56, 0.42 + Math.sin(rot) * 0.18, -0.12 + Math.cos(rot) * 0.02]} s={[0.04, 0.06, 0.9]} c="#c9ced8" shadow={false} />)}
  </group>
);

const Car: React.FC<{rot: number; color: string; kind: 'coach' | 'freight'}> = ({rot, color, kind}) => (
  <group>
    <Box p={[0, 0.42, 0]} s={[1.0, 0.12, 2.6]} c="#2b2026" />
    {kind === 'coach' ? (
      <>
        <Box p={[0, 1.08, 0]} s={[1.1, 1.15, 2.5]} c={color} />
        <Box p={[0, 1.72, 0]} s={[1.2, 0.12, 2.6]} c="#3a2a22" />
        {[-0.8, -0.27, 0.27, 0.8].map((z) => [-1, 1].map((sd) => <Box key={`${z}${sd}`} p={[sd * 0.56, 1.22, z]} s={[0.02, 0.38, 0.36]} c="#fff1b8" shadow={false} />))}
      </>
    ) : (
      <Box p={[0, 0.95, 0]} s={[1.1, 0.9, 2.5]} c={color} />
    )}
    {[-0.85, 0.85].map((z) => [-1, 1].map((sd) => <Wheel key={`${z}${sd}`} p={[sd * 0.5, 0.3, z]} r={0.25} rot={rot * 1.44} c="#2b2026" />))}
    <Box p={[0, 0.42, 1.4]} s={[0.12, 0.08, 0.3]} c="#2b2026" />
  </group>
);

/**
 * Steam train on a path. `s` = distance of the locomotive's front along the path (animate it from time),
 * `speed` m/s drives wheel spin, smoke trail and speed lines. Cars follow the curve behind it.
 */
export const Train: React.FC<{path: Path; s: number; speed: number; t: number; cam: V3; cars?: number; color?: string; carColors?: string[]; smoke?: boolean; lines?: boolean}> =
  ({path, s, speed, t, cam, cars = 3, color = '#2f6f5a', carColors = ['#c25a3a', '#3f6fd1', '#e8b93a'], smoke = true, lines = true}) => {
  const smokeTex = usePuffTex();
  const rot = s / 0.36;
  const parts: React.ReactNode[] = [];
  const place = (sAt: number, node: React.ReactNode, key: string) => {
    const a = path.at(sAt);
    parts.push(<group key={key} position={[a.p[0], 0.14, a.p[2]]} rotation={[0, a.yaw, 0]}>{node}</group>);
  };
  place(s - 1.6, <Loco rot={rot} color={color} />, 'loco');
  for (let i = 0; i < cars; i++) place(s - 1.6 - 3.2 - i * 2.9, <Car rot={rot} color={carColors[i % carColors.length]} kind={i === cars - 1 && cars > 2 ? 'freight' : 'coach'} />, `car${i}`);
  // smoke: puffs born at the chimney at past positions, drifting up and back: the trail itself shows the route
  const puffs: React.ReactNode[] = [];
  if (smoke && speed > 0.05) {
    for (let i = 0; i < 16; i++) {
      const age = ((t * 1.6 + i / 16) % 1) * 1.8;
      const born = path.at(Math.max(0, s - 0.6 - age * speed));
      puffs.push(<Puff key={i} tex={smokeTex} cam={cam} p={[born.p[0], 2.1 + age * 0.9, born.p[2]]} s={0.35 + age * 0.8} a={(1 - age / 1.8) * 0.95} />);
    }
  }
  const head = path.at(s);
  return (
    <group>
      {parts}
      {puffs}
      {lines && speed > 2 ? <SpeedLines p={[head.p[0], 0.1, head.p[2]]} yaw={head.yaw} t={t} n={10} len={2 + speed * 0.25} spread={[1.1, 1.6]} strength={Math.min(1, speed / 10)} /> : null}
    </group>
  );
};

// ---------------------------------------------------------------- projectile (bullet, arrow, ball)
/**
 * A shot from `from` to `to`. `t` is now, `t0` the trigger moment, `dur` the flight time ON SCREEN (cheat it long
 * enough to read: 0.6-1.2 s, or freeze it in slow motion). Shows muzzle flash + smoke at the start, the projectile
 * with a tracer streak and air rings along the line, then an impact burst at the end.
 */
export const Shot: React.FC<{from: V3; to: V3; t: number; t0: number; dur: number; cam: V3; kind?: 'bullet' | 'ball'; tracer?: string; showPath?: boolean}> =
  ({from, to, t, t0, dur, cam, kind = 'bullet', tracer = '#ffd36a', showPath = false}) => {
  const smokeTex = usePuffTex('#9aa3b5', '#e9ecf2');
  const flash = useCanvasTexture(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256); g.translate(128, 128);
    g.fillStyle = '#ffe27a'; g.strokeStyle = '#1c1722'; g.lineWidth = 8; g.beginPath();
    for (let k = 0; k < 16; k++) { const r = k % 2 ? 46 : 120, a = (k / 16) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 36, 0, 7); g.fill();
  }, []);
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const L = d.length(); d.normalize();
  const yaw = Math.atan2(d.x, d.z), pitch = -Math.asin(d.y);
  const u = (t - t0) / dur;
  const out: React.ReactNode[] = [];
  const along = (k: number): V3 => [from[0] + d.x * L * k, from[1] + d.y * L * k, from[2] + d.z * L * k];
  if (showPath && u < 1) {
    for (let k = 0.08; k < 1; k += 0.06) out.push(<mesh key={`dp${k}`} position={along(k)} onUpdate={noInk}><sphereGeometry args={[0.025, 8, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.7} toneMapped={false} /></mesh>);
  }
  // muzzle flash (3 frames) + lingering smoke
  if (u >= 0 && u < 0.12) out.push(<mesh key="flash" position={along(0.01)} rotation={[0, Math.atan2(cam[0] - from[0], cam[2] - from[2]), (t * 30) % 6]} scale={0.55 * (1 - u / 0.12) + 0.2} renderOrder={7} onUpdate={noInk}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={flash} transparent depthWrite={false} toneMapped={false} /></mesh>);
  if (u >= 0 && u < 2.5) for (let i = 0; i < 5; i++) {
    const age = u * dur - i * 0.05; if (age < 0) continue;
    out.push(<Puff key={`sm${i}`} tex={smokeTex} cam={cam} p={[from[0] + d.x * (0.15 + age * 0.3), from[1] + age * 0.25 + i * 0.03, from[2] + d.z * (0.15 + age * 0.3)]} s={0.15 + age * 0.4} a={Math.max(0, 0.8 - age * 0.45)} />);
  }
  if (u >= 0 && u <= 1) {
    const p = along(u);
    out.push(
      <group key="proj" position={p} rotation={[pitch, yaw, 0]}>
        {kind === 'bullet' ? (
          <>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.035, 0.035, 0.12, 14]} /><meshStandardMaterial color="#c9a043" /></mesh>
            <mesh position={[0, 0, 0.09]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.035, 0.07, 14]} /><meshStandardMaterial color="#b8693a" /></mesh>
          </>
        ) : (
          <mesh><sphereGeometry args={[0.09, 16, 12]} /><meshStandardMaterial color="#2b2026" /></mesh>
        )}
        {/* tracer streak behind it: length shows speed, colour fades to the tail */}
        <mesh position={[0, 0, -Math.min(1.4, u * L) / 2 - 0.05]} renderOrder={6} onUpdate={noInk}>
          <boxGeometry args={[0.03, 0.03, Math.min(1.4, u * L)]} />
          <meshBasicMaterial color={tracer} transparent opacity={0.9} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>,
    );
    // air rings left along the line (spiral wake)
    for (let k = 0; k < 4; k++) {
      const kk = u - 0.06 * (k + 1); if (kk <= 0.02) continue;
      out.push(
        <mesh key={`ring${k}`} position={along(kk)} rotation={[pitch, yaw, 0]} renderOrder={6} onUpdate={noInk}>
          <torusGeometry args={[0.06 + k * 0.03, 0.008, 6, 20]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.7 - k * 0.15} depthWrite={false} toneMapped={false} />
        </mesh>,
      );
    }
  }
  // impact: star burst + sparks + dust at the target
  const iu = u - 1;
  if (iu >= 0 && iu * dur < 0.6) {
    const a = iu * dur / 0.6;
    out.push(<mesh key="hit" position={to} rotation={[0, Math.atan2(cam[0] - to[0], cam[2] - to[2]), 0.4]} scale={0.25 + a * 0.4} renderOrder={7} onUpdate={noInk}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={flash} transparent opacity={1 - a} depthWrite={false} toneMapped={false} /></mesh>);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2, r = a * 0.6;
      out.push(<mesh key={`sp${i}`} position={[to[0] - d.x * 0.1 + Math.cos(ang) * r * 0.5, to[1] + Math.sin(ang) * r * 0.5, to[2] - d.z * 0.1 + Math.sin(ang) * r * 0.2]} onUpdate={noInk}><sphereGeometry args={[0.025, 6, 4]} /><meshBasicMaterial color="#ffd36a" transparent opacity={1 - a} toneMapped={false} /></mesh>);
    }
  }
  return <group>{out}</group>;
};

/** simple cartoon rifle prop pointing along yaw (for close-ups of the shot) */
export const Rifle: React.FC<{p: V3; yaw: number; pitch?: number; recoil?: number}> = ({p, yaw, pitch = 0, recoil = 0}) => (
  <group position={p} rotation={[pitch, yaw, 0]}>
    <group position={[0, 0, -recoil * 0.12]}>
      <Box p={[0, 0, -0.45]} s={[0.1, 0.16, 0.6]} c="#8a5a34" />
      <Box p={[0, -0.1, -0.6]} s={[0.09, 0.14, 0.3]} c="#7a4b2a" r={[0.4, 0, 0]} />
      <Box p={[0, 0.03, 0.05]} s={[0.08, 0.1, 0.5]} c="#8a5a34" />
      <Cyl p={[0, 0.07, 0.55]} r1={0.025} h={1.0} c="#4a4f5a" rot={[Math.PI / 2, 0, 0]} />
      <Box p={[0, 0.1, -0.05]} s={[0.06, 0.06, 0.2]} c="#4a4f5a" />
      <Box p={[0, -0.07, -0.1]} s={[0.03, 0.08, 0.03]} c="#2b2026" />
    </group>
  </group>
);
