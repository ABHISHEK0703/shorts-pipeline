import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCanvasTexture} from './three-parts';

// A detailed WWII four-engine heavy bomber in natural-metal finish (B-17G-like silhouette: long dorsal fin,
// glazed nose, chin turret, top + ball turrets, waist guns, cowled radials with three-blade props).
// Nose points +X, wings along Z, origin on the ground under the wing. Fuselage centre at Y = 2.0 (on gear).
export const ENGINE_Z = [-6.0, -3.0, 3.0, 6.0];
const Y = 2.0;
const L0 = -8.6, L1 = 8.0; // tail .. nose stations

/** fuselage radius at u (0 tail .. 1 nose) */
export const fuselageR = (u: number) => {
  if (u < 0.08) return 0.22 + (u / 0.08) * 0.22;                       // tail gunner cone
  if (u < 0.55) return 0.44 + Math.sin(((u - 0.08) / 0.47) * Math.PI * 0.5) * 0.46;
  if (u < 0.8) return 0.9;
  if (u < 0.92) return 0.9 - ((u - 0.8) / 0.12) * 0.32;                  // nose taper
  return 0.58 * Math.pow(Math.max(0, 1 - Math.pow((u - 0.92) / 0.08, 2)), 0.5);  // pointed glazed nose
};
const xAt = (u: number) => L0 + u * (L1 - L0);

// ------------------------------------------------------------------ painted aluminium skin
const skin = (g: CanvasRenderingContext2D, W: number, H: number, seed: number, panelW: number, panelH: number) => {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#c9cdd6';
  g.fillRect(0, 0, W, H);
  // per-panel tone variation (natural metal panels never match)
  for (let x = 0; x < W; x += panelW) for (let y = 0; y < H; y += panelH) {
    const k = 0.9 + r() * 0.16;
    g.fillStyle = `rgb(${Math.round(201 * k)},${Math.round(205 * k)},${Math.round(214 * k + 4)})`;
    g.fillRect(x, y, panelW, panelH);
  }
  // seams
  g.strokeStyle = 'rgba(70,72,90,0.55)';
  g.lineWidth = 2;
  for (let x = 0; x <= W; x += panelW) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y <= H; y += panelH) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // rivet rows
  g.fillStyle = 'rgba(90,92,110,0.45)';
  for (let x = 0; x <= W; x += panelW) for (let y = 0; y < H; y += 7) g.fillRect(x + 4, y, 2, 2);
  for (let y = 0; y <= H; y += panelH) for (let x = 0; x < W; x += 7) g.fillRect(x, y + 4, 2, 2);
  // soft streaks of exhaust / grime
  for (let i = 0; i < 18; i++) {
    g.fillStyle = `rgba(60,55,70,${0.03 + r() * 0.05})`;
    g.fillRect(r() * W, r() * H, 40 + r() * 160, 6 + r() * 14);
  }
};

const glassTex = (g: CanvasRenderingContext2D, W: number, H: number, nx: number, ny: number) => {
  g.fillStyle = '#8fbfe6';
  g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, 'rgba(255,255,255,0.45)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.2)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#3a3f52';
  g.lineWidth = 7;
  for (let i = 0; i <= nx; i++) { g.beginPath(); g.moveTo((i * W) / nx, 0); g.lineTo((i * W) / nx, H); g.stroke(); }
  for (let j = 0; j <= ny; j++) { g.beginPath(); g.moveTo(0, (j * H) / ny); g.lineTo(W, (j * H) / ny); g.stroke(); }
};

export const HoleDecal: React.FC<{p: number[]; n: number[]; s?: number; a?: number}> = ({p, n, s = 0.16, a = 1}) => {
  const tex = useCanvasTexture(128, 128, (ctx) => {
    ctx.clearRect(0, 0, 128, 128);
    // torn metal: dark hole, bright bent-back petals, soot ring
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(20,14,26,1)'); g.addColorStop(0.42, 'rgba(26,20,32,1)');
    g.addColorStop(0.5, 'rgba(225,228,236,1)'); g.addColorStop(0.62, 'rgba(120,118,130,0.8)'); g.addColorStop(1, 'rgba(60,55,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) { const ang = (i / 16) * Math.PI * 2, r = 44 + ((i * 37) % 17); ctx.lineTo(64 + Math.cos(ang) * r, 64 + Math.sin(ang) * r); }
    ctx.fill();
    ctx.fillStyle = 'rgba(20,14,26,1)';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) { const ang = (i / 9) * Math.PI * 2, r = 20 + ((i * 53) % 9); ctx.lineTo(64 + Math.cos(ang) * r, 64 + Math.sin(ang) * r); }
    ctx.fill();
  }, []);
  const q = useMemo(() => {
    const m = new THREE.Object3D();
    m.position.set(p[0], p[1], p[2]);
    m.lookAt(p[0] + n[0], p[1] + n[1], p[2] + n[2]);
    return m.quaternion.clone();
  }, [p, n]);
  if (a <= 0) return null;
  return (
    <mesh position={p as [number, number, number]} quaternion={q} scale={0.4 + 0.6 * Math.min(1, a * 1.4)}>
      <planeGeometry args={[s, s]} />
      <meshStandardMaterial map={tex} transparent opacity={Math.min(1, a * 2)} depthWrite={false} polygonOffset polygonOffsetFactor={-4} roughness={0.9} />
    </mesh>
  );
};

/** bullet holes: body, tail, wing tops — never the engines */
export const PLANE_HOLES: {p: number[]; n: number[]}[] = (() => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out: {p: number[]; n: number[]}[] = [];
  for (let i = 0; i < 34; i++) {
    const u = 0.1 + rnd() * 0.62;
    const r = fuselageR(u);
    const a = (rnd() * 1.4 - 0.7) + (rnd() < 0.5 ? 0 : Math.PI);
    out.push({p: [xAt(u), Y + Math.sin(a) * r * 1.01, Math.cos(a) * r * 1.01], n: [0, Math.sin(a), Math.cos(a)]});
  }
  for (let i = 0; i < 30; i++) {
    let z = (rnd() * 2 - 1) * 10.6;
    if (ENGINE_Z.some((e) => Math.abs(z - e) < 0.85)) z += z > 0 ? 1.1 : -1.1;
    const chordHalf = 1.6 - Math.abs(z) * 0.09;
    const x = 0.6 + (rnd() * 2 - 1) * chordHalf * 0.8;
    out.push({p: [x, Y + 0.17 + 0.012, z], n: [0, 1, 0]});
  }
  for (let i = 0; i < 12; i++) out.push({p: [-7.4 + rnd() * 1.4, Y + 1.0 + rnd() * 2.0, 0.11], n: [0, 0, 1]});
  for (let i = 0; i < 10; i++) out.push({p: [-7.6 + rnd() * 1.0, Y + 0.13, (rnd() * 2 - 1) * 3.8], n: [0, 1, 0]});
  return out;
})();

// ------------------------------------------------------------------ the aircraft
export const Bomber: React.FC<{t: number; spin?: boolean; gear?: boolean; holes?: number; smoke?: number; holeSize?: number}> = ({t, spin = false, gear = true, holes = 0, holeSize = 0.16}) => {
  const metal = useCanvasTexture(1024, 512, (g) => skin(g, 1024, 512, 5, 64, 48), []);
  const wingSkin = useCanvasTexture(1024, 512, (g) => {
    skin(g, 1024, 512, 9, 96, 64);
    // aileron + flap hinge lines
    g.strokeStyle = 'rgba(50,52,70,0.7)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 400); g.lineTo(1024, 400); g.stroke();
  }, []);
  const nose = useCanvasTexture(512, 512, (g) => glassTex(g, 512, 512, 8, 4), []);
  const cockpitGlass = useCanvasTexture(512, 256, (g) => glassTex(g, 512, 256, 6, 2), []);
  const star = useCanvasTexture(512, 256, (g) => {
    g.clearRect(0, 0, 512, 256);
    // star-and-bar insignia
    g.fillStyle = '#ffffff'; g.fillRect(20, 92, 472, 72);
    g.fillStyle = '#2f4a8f'; g.fillRect(20, 92, 472, 72);
    g.fillStyle = '#ffffff'; g.fillRect(30, 102, 452, 52);
    g.fillStyle = '#2f4a8f'; g.beginPath(); g.arc(256, 128, 110, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 === 0 ? 98 : 38; g.lineTo(256 + r * Math.cos(a), 128 + r * Math.sin(a)); }
    g.fill();
  }, []);
  const tailNo = useCanvasTexture(512, 256, (g) => {
    g.clearRect(0, 0, 512, 256);
    g.fillStyle = '#1f2236'; g.font = 'bold 120px Poppins, sans-serif'; g.textAlign = 'center';
    g.fillText('231', 256, 170);
  }, []);
  const tailLetter = useCanvasTexture(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#1f2236'; g.beginPath(); g.moveTo(128, 20); g.lineTo(236, 230); g.lineTo(20, 230); g.closePath(); g.fill();
    g.fillStyle = '#f3efe6'; g.font = 'bold 120px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('K', 128, 200);
  }, []);

  const geo = useMemo(() => {
    // fuselage (lathe, UV: u around, v along)
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 90; i++) { const u = i / 90; pts.push(new THREE.Vector2(Math.max(0.001, fuselageR(u)), xAt(u))); }
    const fus = new THREE.LatheGeometry(pts, 48);
    fus.rotateZ(-Math.PI / 2);
    // glazed nose cap (last 14 %)
    const npts: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) { const u = 0.925 + (i / 24) * 0.075; npts.push(new THREE.Vector2(Math.max(0.001, fuselageR(u) * 1.01), xAt(u) + 0.005)); }
    const noseG = new THREE.LatheGeometry(npts, 40);
    noseG.rotateZ(-Math.PI / 2);
    // wing: tapered planform with thickness, rounded tips
    const ws = new THREE.Shape();
    ws.moveTo(2.3, 0); ws.lineTo(1.25, 10.6); ws.quadraticCurveTo(1.0, 11.3, 0.3, 11.3); ws.lineTo(-0.85, 11.0);
    ws.lineTo(-1.35, 0);
    ws.lineTo(-0.85, -11.0); ws.lineTo(0.3, -11.3); ws.quadraticCurveTo(1.0, -11.3, 1.25, -10.6); ws.closePath();
    const wing = new THREE.ExtrudeGeometry(ws, {depth: 0.24, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3, curveSegments: 8});
    wing.rotateX(Math.PI / 2);
    // horizontal stabiliser
    const hs = new THREE.Shape();
    hs.moveTo(0.7, 0); hs.lineTo(-0.2, 3.9); hs.quadraticCurveTo(-0.5, 4.2, -1.0, 4.0); hs.lineTo(-1.5, 0);
    hs.lineTo(-1.0, -4.0); hs.quadraticCurveTo(-0.5, -4.2, -0.2, -3.9); hs.closePath();
    const stab = new THREE.ExtrudeGeometry(hs, {depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2});
    stab.rotateX(Math.PI / 2);
    // tall fin with the long dorsal fillet running forward along the spine
    const fs = new THREE.Shape();
    fs.moveTo(3.4, 0); fs.quadraticCurveTo(1.2, 0.35, 0.2, 1.6); fs.lineTo(-0.5, 3.0);
    fs.quadraticCurveTo(-0.9, 3.45, -1.5, 3.3); fs.lineTo(-1.9, 0.2); fs.lineTo(-1.9, 0); fs.closePath();
    const fin = new THREE.ExtrudeGeometry(fs, {depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 10});
    fin.translate(0, 0, -0.07);
    // rudder hinge line + trim tab (thin dark strips)
    return {fus, noseG, wing, stab, fin};
  }, []);

  const M = (c = '#c9cdd6', map?: THREE.Texture) => <meshStandardMaterial color={c} map={map} roughness={0.42} metalness={0.3} />;
  const prop = spin ? t * 40 : 0.5;
  const finX = -6.4;
  const P = gear ? 0.085 : 0;
  return (
    <group position={[2.4, 0, 0]} rotation={[0, 0, P]}>
    <group position={[-2.4, 0, 0]}>
      {/* fuselage + nose glazing + anti-glare panel */}
      <mesh geometry={geo.fus} position={[0, Y, 0]} castShadow receiveShadow>{M('#ffffff', metal)}</mesh>
      <mesh geometry={geo.noseG} position={[0, Y, 0]} castShadow><meshStandardMaterial map={nose} roughness={0.15} metalness={0.1} /></mesh>
      <mesh position={[5.3, Y + 0.62, 0]} rotation={[0, 0, -0.03]}><boxGeometry args={[2.4, 0.06, 0.9]} /><meshStandardMaterial color="#59603f" roughness={0.9} /></mesh>
      {/* cockpit greenhouse */}
      <group position={[4.6, Y + 0.78, 0]}>
        <mesh rotation={[0, 0, -0.18]} castShadow>
          <boxGeometry args={[1.4, 0.42, 1.0]} />
          <meshStandardMaterial map={cockpitGlass} roughness={0.12} />
        </mesh>
        <mesh position={[0.72, -0.08, 0]} rotation={[0, 0, -0.9]}><boxGeometry args={[0.5, 0.06, 0.98]} /><meshStandardMaterial map={cockpitGlass} roughness={0.12} /></mesh>
      </group>
      {/* top turret (behind cockpit) with twin guns */}
      <group position={[3.4, Y + 0.92, 0]}>
        <mesh castShadow><sphereGeometry args={[0.42, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial map={cockpitGlass} roughness={0.12} /></mesh>
        <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[0.44, 0.44, 0.1, 24]} /><meshStandardMaterial color="#8d93a6" metalness={0.4} roughness={0.4} /></mesh>
        {[-0.08, 0.08].map((z) => <mesh key={z} position={[0.55, 0.12, z]} rotation={[0, 0, Math.PI / 2 - 0.15]}><cylinderGeometry args={[0.025, 0.025, 0.9, 8]} /><meshStandardMaterial color="#2b2530" /></mesh>)}
      </group>
      {/* chin turret */}
      <group position={[6.4, Y - 0.6, 0]}>
        <mesh castShadow><sphereGeometry args={[0.26, 20, 14]} /><meshStandardMaterial color="#c9cdd6" metalness={0.3} roughness={0.4} /></mesh>
        {[-0.1, 0.1].map((z) => <mesh key={z} position={[0.45, -0.02, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.7, 8]} /><meshStandardMaterial color="#2b2530" /></mesh>)}
      </group>
      {/* ball turret under the belly */}
      <group position={[-0.6, Y - 0.86, 0]}>
        <mesh castShadow><sphereGeometry args={[0.46, 24, 16]} /><meshStandardMaterial color="#9aa0b3" metalness={0.4} roughness={0.35} /></mesh>
        <mesh position={[0.2, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.22, 20]} /><meshStandardMaterial map={cockpitGlass} /></mesh>
        {[-0.1, 0.1].map((z) => <mesh key={z} position={[0.55, 0.05, z]} rotation={[0, 0, Math.PI / 2 + 0.3]}><cylinderGeometry args={[0.025, 0.025, 0.7, 8]} /><meshStandardMaterial color="#2b2530" /></mesh>)}
      </group>
      {/* waist gun windows + guns, both sides */}
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[-2.8, Y + 0.2, s * 0.86]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[0.8, 0.45]} /><meshStandardMaterial color="#2a2632" roughness={0.9} /></mesh>
          <mesh position={[-2.8, Y + 0.18, s * 1.25]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.9, 8]} /><meshStandardMaterial color="#2b2530" /></mesh>
          {/* fuselage side windows (radio room / cheek) */}
          {[1.0, 1.35, 5.9].map((x) => <mesh key={x} position={[x, Y + 0.3, s * 0.905]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><circleGeometry args={[0.09, 14]} /><meshStandardMaterial map={cockpitGlass} /></mesh>)}
          {/* insignia */}
          <mesh position={[-4.4, Y + 0.05, s * 0.78]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[1.8, 0.9]} /><meshStandardMaterial map={star} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} /></mesh>
          <mesh position={[finX - 0.6, Y + 1.9, s * 0.1]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[1.1, 0.55]} /><meshStandardMaterial map={tailNo} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} /></mesh>
          <mesh position={[finX - 0.8, Y + 2.75, s * 0.1]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[0.6, 0.6]} /><meshStandardMaterial map={tailLetter} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} /></mesh>
        </group>
      ))}
      {/* tail gunner station */}
      <group position={[L0 + 0.15, Y + 0.05, 0]}>
        <mesh castShadow><boxGeometry args={[0.5, 0.36, 0.42]} /><meshStandardMaterial map={cockpitGlass} roughness={0.15} /></mesh>
        {[-0.08, 0.08].map((z) => <mesh key={z} position={[-0.5, 0, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.7, 8]} /><meshStandardMaterial color="#2b2530" /></mesh>)}
      </group>
      {/* wing + root fillets */}
      <mesh geometry={geo.wing} position={[0.9, Y - 0.05, 0]} castShadow receiveShadow>{M('#ffffff', wingSkin)}</mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0.9, Y - 0.05, s * 0.75]} rotation={[0, 0, 0]} scale={[1, 0.5, 0.35]} castShadow><sphereGeometry args={[1.6, 20, 12]} />{M('#ffffff', metal)}</mesh>
      ))}
      {/* engines: nacelle, cowling with flap lines, spinner, 3 paddle blades with yellow tips, exhaust, turbo */}
      {ENGINE_Z.map((z) => (
        <group key={z} position={[2.15, Y - 0.02, z]}>
          <mesh rotation={[0, 0, -Math.PI / 2]} castShadow><cylinderGeometry args={[0.5, 0.38, 3.0, 28]} />{M('#ffffff', metal)}</mesh>
          <mesh position={[1.45, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow><cylinderGeometry args={[0.6, 0.55, 0.75, 32]} /><meshStandardMaterial color="#aeb3c2" roughness={0.35} metalness={0.4} /></mesh>
          {Array.from({length: 12}, (_, k) => {
            const a = (k / 12) * Math.PI * 2;
            return <mesh key={k} position={[1.15, Math.sin(a) * 0.56, Math.cos(a) * 0.56]} rotation={[a, 0, 0]}><boxGeometry args={[0.18, 0.02, 0.06]} /><meshStandardMaterial color="#6b6f80" /></mesh>;
          })}
          <mesh position={[1.83, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[0.42, 0.42, 0.03, 32]} /><meshStandardMaterial color="#3a3542" /></mesh>
          {Array.from({length: 9}, (_, k) => { const a = (k / 9) * Math.PI * 2; return <mesh key={`c${k}`} position={[1.82, Math.sin(a) * 0.3, Math.cos(a) * 0.3]} rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[0.08, 0.08, 0.06, 10]} /><meshStandardMaterial color="#7b7f90" /></mesh>; })}
          <mesh position={[1.95, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow><coneGeometry args={[0.2, 0.35, 20]} /><meshStandardMaterial color="#cfd3dc" metalness={0.5} roughness={0.3} /></mesh>
          {spin ? (
            <mesh position={[1.92, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[1.5, 40]} /><meshBasicMaterial color="#e9e6f2" transparent opacity={0.2} side={THREE.DoubleSide} depthWrite={false} /></mesh>
          ) : null}
          {[0, 1, 2].map((b) => (
            <group key={b} position={[1.9, 0, 0]} rotation={[prop + (b * Math.PI * 2) / 3, 0, 0]}>
              <mesh position={[0, 0.8, 0]} castShadow><boxGeometry args={[0.05, 1.45, 0.24]} /><meshStandardMaterial color="#26222c" roughness={0.6} transparent={spin} opacity={spin ? 0.25 : 1} /></mesh>
              <mesh position={[0, 1.42, 0]}><boxGeometry args={[0.055, 0.2, 0.245]} /><meshStandardMaterial color="#f2c230" transparent={spin} opacity={spin ? 0.3 : 1} /></mesh>
            </group>
          ))}
          <mesh position={[0.5, -0.32, 0.32 * Math.sign(z)]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.6, 10]} /><meshStandardMaterial color="#5a4a52" roughness={0.8} /></mesh>
          <mesh position={[-0.6, -0.42, 0]} castShadow><boxGeometry args={[0.7, 0.18, 0.4]} /><meshStandardMaterial color="#9aa0b3" metalness={0.3} roughness={0.5} /></mesh>
          {/* soot streak behind the exhaust */}
          <mesh position={[-0.9, 0.015, 0.0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.6, 0.25]} /><meshStandardMaterial color="#4a4352" transparent opacity={0.35} depthWrite={false} polygonOffset polygonOffsetFactor={-3} /></mesh>
        </group>
      ))}
      {/* oil-cooler intakes in the wing leading edge between the engines */}
      {[-4.5, 4.5].map((z) => <mesh key={z} position={[2.45, Y + 0.0, z]}><boxGeometry args={[0.12, 0.14, 1.1]} /><meshStandardMaterial color="#2a2632" /></mesh>)}
      {/* tail */}
      <mesh geometry={geo.stab} position={[finX - 0.9, Y + 0.18, 0]} castShadow receiveShadow>{M('#ffffff', wingSkin)}</mesh>
      <mesh geometry={geo.fin} position={[finX, Y + 0.45, 0]} castShadow receiveShadow>{M('#ffffff', metal)}</mesh>
      <mesh position={[finX - 1.62, Y + 2.15, 0]}><boxGeometry args={[0.04, 2.9, 0.17]} /><meshStandardMaterial color="#5a5e70" /></mesh>
      <mesh position={[finX - 1.35, Y + 3.38, 0]}><boxGeometry args={[0.9, 0.28, 0.17]} /><meshStandardMaterial color="#c64a3e" roughness={0.6} /></mesh>
      {/* antenna mast + wire */}
      <mesh position={[3.8, Y + 1.15, 0]}><cylinderGeometry args={[0.02, 0.03, 0.5, 6]} /><meshStandardMaterial color="#2b2530" /></mesh>
      <mesh position={[-1.4, Y + 1.85, 0]} rotation={[0, 0, Math.PI / 2 - 0.13]}><cylinderGeometry args={[0.008, 0.008, 10.5, 4]} /><meshStandardMaterial color="#2b2530" /></mesh>
      {/* landing gear: oleo leg, drag strut, fat tyre with hub; tail wheel */}
      {gear
        ? [-3.0, 3.0].map((z) => (
            <group key={z} position={[2.4, 0, z]}>
              <mesh position={[0, 1.15, 0]} castShadow><cylinderGeometry args={[0.08, 0.08, 1.4, 12]} /><meshStandardMaterial color="#8d93a6" metalness={0.5} roughness={0.3} /></mesh>
              <mesh position={[-0.35, 1.25, 0]} rotation={[0, 0, 0.55]} castShadow><cylinderGeometry args={[0.04, 0.04, 1.2, 8]} /><meshStandardMaterial color="#5a5e70" /></mesh>
              <mesh position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.44, 0.19, 14, 30]} /><meshStandardMaterial color="#25212a" roughness={0.95} /></mesh>
              <mesh position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.3, 0.3, 0.3, 24]} /><meshStandardMaterial color="#b4b8c6" metalness={0.4} roughness={0.4} /></mesh>
            </group>
          ))
        : null}
      {gear ? (
        <group position={[-7.0, 0.8, 0]}>
          <mesh position={[0, 0.85, 0]} rotation={[0, 0, 0.35]} castShadow><cylinderGeometry args={[0.05, 0.05, 1.3, 8]} /><meshStandardMaterial color="#8d93a6" /></mesh>
          <mesh position={[0.22, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.18, 0.09, 10, 20]} /><meshStandardMaterial color="#25212a" /></mesh>
        </group>
      ) : null}
      {/* chocks under the main wheels */}
      {gear ? [-3.0, 3.0].map((z) => <mesh key={z} position={[3.15, 0.12, z]} castShadow><boxGeometry args={[0.3, 0.24, 0.5]} /><meshStandardMaterial color="#e5b53a" /></mesh>) : null}
      {PLANE_HOLES.slice(0, Math.round(PLANE_HOLES.length * holes)).map((h, i) => <HoleDecal key={i} p={h.p} n={h.n} s={holeSize} />)}
    </group>
    </group>
  );
};
