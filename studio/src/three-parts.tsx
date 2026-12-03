import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {CW, CH, PX_PER_UNIT, drawCharacter, Kind, CharState} from './chars';

// ------------------------------------------------------------------ camera rig
export const CamRig: React.FC<{pos: number[]; look: number[]; fov: number; roll?: number}> = ({pos, look, fov, roll = 0}) => {
  const {camera} = useThree();
  useLayoutEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.position.set(pos[0], pos[1], pos[2]);
    c.up.set(Math.sin(roll), Math.cos(roll), 0);
    c.lookAt(look[0], look[1], look[2]);
    c.fov = fov;
    c.near = 0.05;
    c.far = 600;
    c.updateProjectionMatrix();
  });
  return null;
};

// ------------------------------------------------------------------ canvas texture helper
export function useCanvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, deps: unknown[], repeat?: [number, number]) {
  const {canvas, tex} = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    if (repeat) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat[0], repeat[1]);
    }
    return {canvas, tex};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useMemo(() => {
    const ctx = canvas.getContext('2d')!;
    draw(ctx);
    tex.needsUpdate = true;
  }, deps);
  return tex;
}

// ------------------------------------------------------------------ cartoon character billboard with a real cast shadow
export const Character: React.FC<{kind: Kind; st: CharState; pos: number[]; cam: number[]; scale?: number; face?: number}> = ({kind, st, pos, cam, scale = 1, face}) => {
  const key = JSON.stringify(st);
  const tex = useCanvasTexture(CW, CH, (ctx) => drawCharacter(ctx, kind, st), [key]);
  const mats = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({map: tex, alphaTest: 0.5, side: THREE.DoubleSide, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: 0.55});
    const d = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5});
    return {m, d};
  }, [tex]);
  const w = (CW / PX_PER_UNIT) * scale;
  const h = (CH / PX_PER_UNIT) * scale;
  const yaw = face ?? Math.atan2(cam[0] - pos[0], cam[2] - pos[2]);
  const footOff = (CH / 2 - 40) / PX_PER_UNIT * scale;
  return (
    <mesh position={[pos[0], pos[1] + footOff, pos[2]]} rotation={[0, yaw, 0]} castShadow material={mats.m} customDepthMaterial={mats.d}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
};

// ------------------------------------------------------------------ small mesh helpers
export const Box: React.FC<{p: number[]; s: number[]; c: string; r?: number[]; rough?: number; metal?: number; emissive?: string; ei?: number; shadow?: boolean}> = ({p, s, c, r = [0, 0, 0], rough = 0.8, metal = 0, emissive, ei = 0, shadow = true}) => (
  <mesh position={p as [number, number, number]} rotation={r as [number, number, number]} castShadow={shadow} receiveShadow>
    <boxGeometry args={s as [number, number, number]} />
    <meshStandardMaterial color={c} roughness={rough} metalness={metal} emissive={emissive ?? '#000000'} emissiveIntensity={ei} />
  </mesh>
);

export const Cyl: React.FC<{p: number[]; r1: number; r2?: number; h: number; c: string; rot?: number[]; seg?: number; rough?: number; metal?: number; shadow?: boolean}> = ({p, r1, r2, h, c, rot = [0, 0, 0], seg = 24, rough = 0.6, metal = 0, shadow = true}) => (
  <mesh position={p as [number, number, number]} rotation={rot as [number, number, number]} castShadow={shadow} receiveShadow>
    <cylinderGeometry args={[r2 ?? r1, r1, h, seg]} />
    <meshStandardMaterial color={c} roughness={rough} metalness={metal} />
  </mesh>
);

export const Crate: React.FC<{p: number[]; s?: number; rot?: number}> = ({p, s = 1, rot = 0}) => {
  const tex = useCanvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#c48b52';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#7a4f2c';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 242, 242);
    ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(246, 246); ctx.stroke();
    ctx.lineWidth = 3;
    for (let y = 40; y < 256; y += 48) { ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(242, y); ctx.strokeStyle = 'rgba(110,70,40,0.5)'; ctx.stroke(); }
    ctx.fillStyle = 'rgba(40,30,20,0.55)';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('U.S. ARMY', 52, 140);
  }, []);
  return (
    <mesh position={[p[0], p[1] + s / 2, p[2]]} rotation={[0, rot, 0]} castShadow receiveShadow>
      <boxGeometry args={[s, s, s]} />
      <meshStandardMaterial map={tex} roughness={0.9} />
    </mesh>
  );
};

export const Drum: React.FC<{p: number[]; c: string}> = ({p, c}) => (
  <group position={p as [number, number, number]}>
    <Cyl p={[0, 0.55, 0]} r1={0.38} h={1.1} c={c} rough={0.5} metal={0.2} />
    {[0.25, 0.85].map((y) => (
      <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.385, 0.025, 6, 24]} />
        <meshStandardMaterial color="#2c2430" />
      </mesh>
    ))}
  </group>
);
