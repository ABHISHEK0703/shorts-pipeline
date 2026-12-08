// "Why Every Family Has a Black Sheep" — flat characters in a 3D toon world (same render core as wald-armor).
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {EffectComposer} from '@react-three/postprocessing';
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, HueSaturationEffect, BrightnessContrastEffect} from 'postprocessing';
import {InkPass, NOINK, noInkFallback} from '../../lib/ink';
import {LensBlur} from '../../lib/lensblur';
import {GradeEffect, GRADES, GRADE_STRENGTH} from '../../lib/grade';
import {TONE, CHAR, twoTone, untone} from '../../lib/shade';
import {LIGHTS, LOOK} from '../../lib/lights';
import {cardShade} from '../../lib/cardshade';
import {Pen, bodyFront, Outfit, Expr, INK, faceFx, MouthK} from '../../lib/toon';
import {OfficeSet, COUCH, SON_CHAIR, T_CHAIR, TABLE, CAL} from '../../OfficeW2';
import {HDRI} from '../../world';
import {N8AOPostPass} from 'n8ao';
import {KitchenSet, COOKER, COOKER_TOP} from '../../KitchenW2';
import {StudySet, STUDY_SEAT, DESK, writeX, writeState} from '../../StudyW2';
import {useCanvasTexture} from '../../three-parts';
import {CAPS, FPS, LINES, TOTAL, line, wordT, mouthAt, blinkAt, clamp, ease, easeIO, lerp} from '../../data';

type V3 = [number, number, number];
/** sets rendered with World 2.0 (PBR, no toon, no ink on the environment) */
const PBR = (set: string) => set === 'office' || set === 'kitchen' || set === 'study';
const SU = 0.00216;
const K = 1.6;
const st = (id: string) => line(id).start;
const en = (id: string) => line(id).start + line(id).dur;
const W = (id: string, w: string) => wordT(id, w);
const inLine = (id: string, t: number, pad = 0.05) => t >= st(id) - pad && t <= en(id) + pad;

// ---------------------------------------------------------------- cast
const WHITE = '#fcf8f3';
const THERAPIST: Outfit = {skin: WHITE, jacket: '#7a5ac9', pants: '#3b3440', boots: '#2b2026', hat: 'hair', hair: '#3a2a22', buttons: '#e8c25a'};
const DAD: Outfit = {skin: WHITE, jacket: '#d98a3a', pants: '#3b3f52', boots: '#3a2a22', hat: 'hair', hair: '#4a3328', moustache: '#4a3328', build: 'stout', buttons: '#7a4a2a'};
const MOM: Outfit = {skin: WHITE, jacket: '#e57aa0', pants: '#5a4f7a', boots: '#5a3b2a', hat: 'hair', hair: '#5a3b2a', buttons: '#fbe3ec'};
const SON: Outfit = {skin: WHITE, jacket: '#33303f', pants: '#4f6fa8', boots: '#e9e4da', hat: 'hair', hair: '#1f1a24', build: 'kid', buttons: '#33303f'};
const SIS: Outfit = {skin: WHITE, jacket: '#f2c84b', pants: '#5d8fe0', boots: '#d9483b', hat: 'hair', hair: '#8a4b2e', build: 'kid', buttons: '#ffffff'};

type Who = 'therapist' | 'dad' | 'mom' | 'son' | 'sis';
type FX = {mouth?: MouthK | null; sweat?: boolean; tears?: boolean; vein?: boolean; lines?: boolean; arms?: 'belly' | 'hips' | 'cross' | 'shrug' | 'point'; shake?: number};
type CardSpec = {who: Who; o: Outfit; expr: Expr; seed: number; facing?: -1 | 0 | 1; look?: number; mode?: 'stand' | 'sit'; seat?: number; fx?: FX; tilt?: number; headTilt?: number; blink?: boolean; shades?: boolean};
type Actor = {spec: CardSpec; pos: V3};

const VIS: Record<string, MouthK | null> = {X: null, A: 'dash', B: 'o', C: 'grin', D: 'laugh', E: 'O', F: 'o', G: 'teeth'};
const lip = (who: string, t: number) => VIS[mouthAt(who, t)] ?? null;

// ---------------------------------------------------------------- head-space accessories (follow tilt + turn)
const bun = (p: Pen, cx: number, hc: number, col: string, f: number) => {
  p.ell(cx - f * 14, hc - 150, 50, 42, col, 8);
  p.ell(cx - f * 14 - 18, hc - 162, 14, 9, '#ffffff55', 0);
};
const locks = (p: Pen, cx: number, hc: number, col: string, f: number, long: number) => {
  for (const s of [-1, 1]) p.ell(cx + s * 122 + f * 8, hc + 10 + long * 20, 30, 78 + long * 30, col, 8, 0, 360, s * -6);
};
const pigtails = (p: Pen, cx: number, hc: number, col: string, f: number) => {
  for (const s of [-1, 1]) {
    p.ell(cx + s * 142 + f * 6, hc - 30, 40, 52, col, 8, 0, 360, s * 18);
    p.ell(cx + s * 112 + f * 6, hc - 60, 14, 14, '#e2453c', 6);
  }
};
const glasses = (p: Pen, cx: number, hc: number, u: number, f: number) => {
  const fx = cx + 7 * u * f;
  p.ell(fx - 13 * u, hc, 25, 23, null, 5);
  p.ell(fx + 13 * u, hc, 25, 23, null, 5);
  p.stroke([[fx - 13 * u + 25, hc - 2], [fx + 13 * u - 25, hc - 2]], 5, INK);
};
const shades = (p: Pen, cx: number, hc: number, u: number, f: number) => {
  const fx = cx + 7 * u * f;
  for (const s of [-1, 1]) { p.ell(fx + s * 13 * u, hc + 2, 30, 22, '#1f1a24', 6); p.ell(fx + s * 13 * u - 10, hc - 6, 9, 5, '#ffffff99', 0); }
  p.stroke([[fx - 13 * u + 28, hc - 4], [fx + 13 * u - 28, hc - 4]], 6, INK);
};

const Card: React.FC<{spec: CardSpec; pos: V3; cam: THREE.Vector3}> = ({spec, pos, cam}) => {
  const {mesh, cv, tex} = useMemo(() => {
    const cv = document.createElement('canvas');
    cv.width = 600 * K;
    cv.height = 1000 * K;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const mat = cardShade(new THREE.MeshLambertMaterial({map: tex, alphaTest: 0.5, side: THREE.DoubleSide}));
    const dmat = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5, side: THREE.DoubleSide});
    const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU);
    g.translate(0, (975 - 500) * SU, 0);
    const mesh = new THREE.Mesh(g, mat);
    mesh.customDepthMaterial = dmat;
    mesh.castShadow = false;            // no long card silhouettes on walls/sofas; a soft contact patch grounds them instead
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    mesh.layers.set(NOINK);
    return {mesh, cv, tex};
  }, []);
  const g = cv.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(K, 0, 0, K, 0, 0);
  const p = new Pen(g);
  const fx = spec.fx ?? {};
  faceFx.mouth = fx.mouth ?? null; faceFx.sweat = !!fx.sweat; faceFx.tears = !!fx.tears; faceFx.vein = !!fx.vein; faceFx.lines = !!fx.lines; faceFx.arms = fx.arms ?? null; faceFx.shake = fx.shake ?? 0; faceFx.reach = fx.reach ?? null;
  faceFx.head = (pp, cx, hc, u, f) => {
    if (spec.who === 'therapist') { bun(pp, cx, hc, THERAPIST.hair!, f); glasses(pp, cx, hc, u, f); }
    if (spec.who === 'mom') bun(pp, cx, hc, MOM.hair!, f);
    if (spec.who === 'sis') { pigtails(pp, cx, hc, SIS.hair!, f); if (spec.shades) shades(pp, cx, hc, u, f); }
  };
  bodyFront(p, spec.o, {seat: spec.seat, mode: spec.mode ?? 'stand', expr: spec.expr, seed: spec.seed, facing: spec.facing ?? 0, look: spec.look ?? 0, light: Math.PI, tilt: spec.tilt ?? 0, headTilt: spec.headTilt ?? 0, blink: spec.blink ?? false});
  faceFx.mouth = null; faceFx.sweat = faceFx.tears = faceFx.vein = faceFx.lines = false; faceFx.arms = null; faceFx.shake = 0; faceFx.head = null; faceFx.reach = null;
  tex.needsUpdate = true;
  mesh.position.set(...pos);
  mesh.rotation.y = Math.atan2(cam.x - pos[0], cam.z - pos[2]);
  return <primitive object={mesh} />;
};

const converted = new WeakMap<THREE.Material, THREE.Material>();
const toonify = (root: THREE.Object3D) => {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.layers.mask === 1 << NOINK) return;
    const src = m.material as THREE.MeshStandardMaterial;
    if (!src || !src.isMeshStandardMaterial) return;
    let dst = converted.get(src);
    if (!dst) {
      dst = twoTone(new THREE.MeshLambertMaterial({color: src.color, map: src.map, transparent: src.transparent, opacity: src.opacity, side: src.side, depthWrite: src.depthWrite}));
      converted.set(src, dst);
    }
    m.material = dst;
  });
};

/** soft contact shadow on the floor under a character's feet */
const Contact: React.FC<{p: V3; w?: number}> = ({p, w = 0.62}) => {
  const tex = useCanvasTexture(128, 64, (g) => {
    const r = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    r.addColorStop(0, 'rgba(40,24,30,0.5)'); r.addColorStop(0.6, 'rgba(40,24,30,0.22)'); r.addColorStop(1, 'rgba(40,24,30,0)');
    g.save(); g.scale(1, 0.5); g.translate(0, 32); g.restore();
    g.fillStyle = r; g.fillRect(0, 0, 128, 64);
  }, []);
  return (
    <mesh position={[p[0], 0.012, p[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2} onUpdate={(m) => m.layers.set(NOINK)}>
      <planeGeometry args={[w, w * 0.42]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

// ---------------------------------------------------------------- icon sprites (money, rings, storm, tag)
type Icon = 'money' | 'rings' | 'storm' | 'tag' | 'sheep';
const drawIcon = (g: CanvasRenderingContext2D, k: Icon) => {
  g.clearRect(0, 0, 400, 400);
  g.lineWidth = 16; g.strokeStyle = '#1c1722'; g.lineJoin = 'round';
  const bubble = () => { g.fillStyle = '#fbf7ee'; g.beginPath(); g.arc(200, 190, 165, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(170, 350); g.lineTo(150, 395); g.lineTo(215, 352); g.fill(); };
  if (k === 'sheep') {
    // payoff bubble: three white sheep and ONE black sheep
    bubble();
    const sheep = (x: number, y: number, sc: number, wool: string, face: string) => {
      g.save(); g.translate(x, y); g.scale(sc, sc); g.lineWidth = 7;
      g.fillStyle = '#1c1722'; for (const lx of [-18, -6, 8, 20]) { g.fillRect(lx - 3, 14, 6, 26); }
      g.fillStyle = wool; for (const [cx, cy, r] of [[-22, 0, 16], [-8, -10, 17], [10, -10, 17], [22, 0, 16], [0, 6, 20], [-14, 10, 14], [14, 10, 14]]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.stroke(); }
      g.fillStyle = face; g.beginPath(); g.ellipse(36, -6, 12, 15, 0.3, 0, 7); g.fill(); g.stroke();
      g.fillStyle = wool === '#ffffff' ? '#1c1722' : '#ffffff'; g.beginPath(); g.arc(40, -9, 2.6, 0, 7); g.fill();
      g.restore();
    };
    sheep(130, 150, 1.05, '#ffffff', '#2a2430'); sheep(270, 150, 1.05, '#ffffff', '#2a2430');
    sheep(130, 245, 1.05, '#ffffff', '#2a2430'); sheep(268, 248, 1.15, '#2a2430', '#1c1722');
    return;
  }
  if (k === 'money') {
    bubble(); g.fillStyle = '#8ac46a'; g.beginPath(); g.ellipse(200, 220, 95, 85, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(160, 140); g.lineTo(240, 140); g.lineTo(220, 110); g.lineTo(180, 110); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#1c1722'; g.font = 'bold 120px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('₹', 200, 262);
  } else if (k === 'rings') {
    bubble(); g.lineWidth = 26; g.strokeStyle = '#e8b93a'; g.beginPath(); g.arc(160, 210, 62, 0, 7); g.stroke(); g.beginPath(); g.arc(240, 210, 62, 0, 7); g.stroke();
    g.lineWidth = 8; g.strokeStyle = '#1c1722'; for (const x of [160, 240]) { g.beginPath(); g.arc(x, 210, 76, 0, 7); g.stroke(); g.beginPath(); g.arc(x, 210, 48, 0, 7); g.stroke(); }
    g.fillStyle = '#d9302b'; g.lineWidth = 10; g.beginPath(); g.moveTo(205, 120); g.lineTo(185, 175); g.lineTo(215, 175); g.lineTo(195, 230); g.stroke();
  } else if (k === 'storm') {
    g.fillStyle = '#6a6f86'; for (const [x, y, r] of [[130, 190, 80], [210, 150, 95], [290, 195, 75], [200, 220, 90]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.lineWidth = 14; for (const [x, y, r] of [[130, 190, 80], [210, 150, 95], [290, 195, 75]]) { g.beginPath(); g.arc(x, y, r, Math.PI * 0.85, Math.PI * 2.15); g.stroke(); }
    g.fillStyle = '#f2c84b'; g.beginPath(); g.moveTo(220, 240); g.lineTo(170, 330); g.lineTo(210, 330); g.lineTo(180, 395); g.lineTo(265, 300); g.lineTo(225, 300); g.lineTo(255, 240); g.closePath(); g.fill(); g.stroke();
  } else {
    g.fillStyle = '#fbf3df'; g.beginPath(); g.moveTo(40, 120); g.lineTo(330, 120); g.lineTo(380, 200); g.lineTo(330, 280); g.lineTo(40, 280); g.closePath(); g.fill(); g.stroke();
    // small eyelet at the very tip with the string through it (a big ring right after the word read as "PROBLEMO")
    g.fillStyle = '#c9b98f'; g.beginPath(); g.arc(352, 200, 7, 0, 7); g.fill(); g.lineWidth = 3; g.stroke();
    g.strokeStyle = '#8a6a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(352, 200); g.quadraticCurveTo(370, 150, 360, 100); g.stroke();
    g.fillStyle = '#d9302b'; g.font = 'bold 58px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('PROBLEM', 188, 221, 232);
  }
};
const Sprite: React.FC<{k: Icon; p: V3; s: number; a: number; cam: number[]; rot?: number}> = ({k, p, s, a, cam, rot = 0}) => {
  const tex = useCanvasTexture(400, 400, (g) => drawIcon(g, k), [k]);
  if (a <= 0) return null;
  const pop = s * (a < 1 ? 0.4 + 0.6 * ease(a) + 0.12 * Math.sin(a * Math.PI) : 1);
  return (
    <mesh position={p} rotation={[0, Math.atan2(cam[0] - p[0], cam[2] - p[2]), rot]} scale={pop} renderOrder={6} onUpdate={(m) => m.layers.set(NOINK)}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} transparent alphaTest={0.05} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

// ---------------------------------------------------------------- staging
const SEAT = (COUCH.seat - 0.025) / SU;
const SZ = COUCH.z + 0.05 + (COUCH.d - 0.12) / 2 + 0.12;   // 12 cm clear of the cushion front: cards turn to face the camera, and with 3 cm the swivelled legs sank into the sofa for off-centre characters   // card at the cushion's front edge: sits ON the couch, shins hang in front
const DADP: V3 = [-1.2, 0, SZ], MOMP: V3 = [-0.38, 0, SZ], SISP: V3 = [0.42, 0, SZ];
const SONP: V3 = [SON_CHAIR.x, 0, SON_CHAIR.z + 0.36];   // 12 cm clear of the seat front + rail   // front edge of the 0.48 m seat
const THP: V3 = [T_CHAIR.x + Math.sin(0.5) * 0.5, 0, T_CHAIR.z + Math.cos(0.5) * 0.5];   // just in FRONT of the armchair's base and arms (front face at local z 0.35): seated on the edge, full bent legs visible
const DAD_UP: V3 = [-1.1, 0, -1.2], MOM_UP: V3 = [-0.25, 0, -1.2], SIS_UP: V3 = [0.55, 0, -1.3], SON_UP: V3 = [1.6, 0, -1.0];
const headOf = (pos: V3, sit: boolean, kid = false): V3 => [pos[0], sit ? (kid ? 1.02 : 1.2) : (kid ? 1.2 : 1.62), pos[2]];

const T_REST = W('hook', 'They');
const T_UP = W('more1', 'blows') - 0.1;
const T_GRADE = W('more2', 'Good');
const T_SIT = W('sit', 'anymore') - 0.05;
const T_LABEL = W('label', 'blame');
const T_NAME = W('label', 'Now');
const T_PLUG = W('cooker2', 'Block');
const T_BURST = W('cooker2', 'bursts');
const T_NEED = W('final', 'needed');

const week = (t: number) => (t < W('more1', 'Every') ? 1 : t < W('more1', 'every#2') ? 2 : t < st('more2') ? 3 : t < st('twist') ? 8 : 10);
const grade = (t: number) => (t >= T_GRADE ? 'A' : 'F');
const laughing = (t: number) => (t >= st('laugh_room') - 0.05 && t < st('more1') + 0.3) || (t >= st('mock1') - 0.4 && t < st('mock1') - 0.02);
const fighting = (t: number) => t >= st('twist') && t < T_SIT;

/** office cast for time t (shot name lets a shot nudge poses) */
const officeCast = (t: number, shot: string): Actor[] => {
  const lg = laughing(t);
  const fight = fighting(t);
  const blame = (t >= st('yousee') && t < st('setup')) || t >= T_NAME;
  // therapist
  const thSpeaking = inLine('hero_line1', t);
  const thPoint = shot === 'hook' || shot === 'final_b';
  const watching = t > W('more1', 'she') - 0.1 && t < st('mock2');
  const thExpr: Expr = watching ? 'stern' : shot === 'buthow' || t >= st('pressure') ? 'smug' : 'unbothered';
  const th: Actor = {spec: {who: 'therapist', o: THERAPIST, expr: thExpr, seed: 4, facing: 1, look: t > W('more1', 'she') - 0.1 && t < st('mock2') ? 0.9 : 0.5, mode: 'sit', seat: (T_CHAIR.seat - 0.02) / SU, blink: blinkAt(t, 1),
    fx: {arms: thPoint || thSpeaking ? 'point' : undefined, mouth: thSpeaking ? lip('hero', t) : null}}, pos: THP};
  // dad
  let dExpr: Expr = 'smug', dfx: FX = {}, dArms: FX['arms'] = 'cross';
  if (t >= T_REST - 0.05 && t < st('yousee')) { dExpr = 'shock'; dArms = undefined; }
  if (blame) { dExpr = 'angry'; dArms = 'point'; }
  if (shot.startsWith('setup')) { dExpr = 'stern'; dArms = 'cross'; }
  if (shot === 'setup_dad') { dExpr = 'angry'; dArms = 'point'; dfx = {vein: true, lines: true, mouth: 'O', shake: Math.sin(t * 40) * 2}; }
  if (t >= st('mock1') - 0.02 && t < st('laugh_room')) { dExpr = 'scoff'; dArms = 'hips'; }
  if (t >= st('mock2') - 0.3 && t < st('more2')) { dExpr = 'scoff'; dArms = 'cross'; }
  if (lg) { dExpr = 'laughHard'; dArms = 'belly'; dfx = {tears: true, lines: true, shake: Math.sin(t * 30) * 2}; }
  if (t >= st('more2') && t < st('twist')) { dExpr = 'grin'; dArms = 'hips'; }
  if (fight) { dExpr = 'angry'; dArms = 'point'; dfx = {vein: true, lines: true, mouth: Math.sin(t * 9) > 0 ? 'O' : 'teeth', shake: Math.sin(t * 40) * 3}; }
  if (t >= st('sit') - 0.02 && t < T_SIT) { dExpr = 'shock'; dArms = undefined; dfx = {sweat: true}; }
  if (t >= T_SIT && t < st('pressure')) { dExpr = 'worried'; dArms = undefined; dfx = {sweat: true}; }
  if (t >= st('pressure') && t < T_NAME) { dExpr = 'worried'; dArms = 'cross'; dfx = {}; }
  if (t >= T_NAME) { dExpr = 'stern'; dArms = 'point'; dfx = {}; }
  const dadSpeaking = inLine('mock1', t) || inLine('mock2', t);
  const dadUp = fight || (t >= st('sit') - 0.02 && t < T_SIT);
  const dad: Actor = {spec: {who: 'dad', o: DAD, expr: dExpr, seed: 7, facing: fight ? 1 : blame || t >= T_NAME ? 1 : -1, look: fight ? 0.9 : blame ? 0.9 : -0.5, mode: dadUp ? 'stand' : 'sit', seat: dadUp ? undefined : SEAT, blink: blinkAt(t, 2),
    fx: {...dfx, arms: dArms, mouth: dadSpeaking ? lip('mocker', t) : dfx.mouth ?? null}, headTilt: lg ? -8 + Math.sin(t * 15) * 3 : dExpr === 'scoff' ? -5 : t >= T_SIT && t < st('pressure') ? 9 : 0,
    tilt: lg && !dadUp ? Math.sin(t * 15) * 2 : 0}, pos: dadUp ? DAD_UP : DADP};
  // mom
  let mExpr: Expr = 'smug', mfx: FX = {}, mArms: FX['arms'] = undefined;
  if (t >= T_REST - 0.05 && t < st('yousee')) mExpr = 'shock';
  if (blame) { mExpr = 'stern'; mArms = 'point'; }
  if (shot === 'setup_mom') { mExpr = 'pained'; mfx = {tears: true}; }
  if (lg) { mExpr = 'laughHard'; mArms = 'belly'; mfx = {tears: true}; }
  if (t >= st('more2') && t < st('twist')) { mExpr = 'smile'; }
  if (fight) { mExpr = 'angry'; mArms = 'point'; mfx = {vein: true, lines: true, mouth: Math.sin(t * 9 + 1.5) > 0 ? 'O' : 'teeth', shake: Math.sin(t * 37) * 3}; }
  if (t >= st('sit') - 0.02 && t < st('pressure')) { mExpr = 'worried'; mArms = 'cross'; mfx = {}; }
  if (t >= st('pressure') && t < T_NAME) { mExpr = 'worried'; mArms = undefined; }
  if (t >= T_NAME) { mExpr = 'stern'; mArms = 'point'; mfx = {}; }
  const momUp = fight;
  const mom: Actor = {spec: {who: 'mom', o: MOM, expr: mExpr, seed: 9, facing: fight ? -1 : blame || t >= T_NAME ? 1 : -1, look: fight ? -0.9 : blame ? 0.9 : -0.4, mode: momUp ? 'stand' : 'sit', seat: momUp ? undefined : SEAT, blink: blinkAt(t, 3),
    fx: {...mfx, arms: mArms}, headTilt: lg ? 7 + Math.sin(t * 14) * 3 : 0}, pos: momUp ? MOM_UP : MOMP};
  // sister
  const sisBad = t >= W('twist', 'And#3') - 0.1 && t < st('pressure');   // switch BEFORE the cut to her (was 1 frame late)
  let sExpr: Expr = 'smile_closed', sArms: FX['arms'] = undefined, sfx: FX = {};
  if (t >= T_REST - 0.05 && t < st('yousee')) sExpr = 'shock';
  if (blame) { sExpr = 'smug'; sArms = 'point'; }
  if (shot === 'setup_sis') { sExpr = 'smile'; }
  if (lg) { sExpr = 'laughHard'; sArms = 'belly'; sfx = {tears: true}; }
  if (fight && !sisBad) { sExpr = 'worried'; }
  if (sisBad) { sExpr = 'scoff'; sArms = 'cross'; }
  if (t >= st('pressure') && t < T_NAME) sExpr = 'worried';
  if (t >= T_NAME) { sExpr = 'smug'; sArms = 'point'; }
  const sis: Actor = {spec: {who: 'sis', o: SIS, expr: sExpr, seed: 13, facing: blame || t >= T_NAME ? 1 : sisBad ? 0 : -1, look: blame || t >= T_NAME ? 0.9 : -0.4, mode: sisBad ? 'stand' : 'sit', seat: sisBad ? undefined : SEAT, blink: blinkAt(t, 5), shades: sisBad,
    fx: {...sfx, arms: sArms}, headTilt: sisBad ? -6 : lg ? -6 : 0}, pos: sisBad ? SIS_UP : SISP};
  // son
  const sonUp = t >= T_UP && t < W('more1', 'she') - 0.1;
  let oExpr: Expr = 'unbothered', oArms: FX['arms'] = 'cross', ofx: FX = {};
  if (t >= T_REST - 0.05 && t < st('yousee')) { oExpr = 'smug'; }
  if (blame) { oExpr = 'angry'; oArms = 'cross'; }
  if (shot === 'setup_son') { oExpr = t < W('setup', 'lies') ? 'smug' : t < W('setup', 'fights') ? 'whistle' : 'angry'; oArms = t < W('setup', 'fights') ? 'cross' : 'hips'; }
  if (lg) { oExpr = 'angry'; oArms = 'cross'; ofx = {sweat: true}; }
  if (sonUp) { oExpr = 'angry'; oArms = 'point'; ofx = {vein: true, lines: true, mouth: 'O', shake: Math.sin(t * 45) * 7}; }
  if (t >= st('more2') && t < st('twist')) { oExpr = 'smile'; oArms = undefined; }
  if (t >= st('twist') && t < st('pressure')) { oExpr = 'nervous'; oArms = undefined; }
  if (t >= st('pressure')) { oExpr = 'worried'; oArms = undefined; }
  if (t >= T_NAME) { oExpr = 'worried'; }
  const son: Actor = {spec: {who: 'son', o: SON, expr: oExpr, seed: 17, facing: -1, look: -0.6, mode: sonUp ? 'stand' : 'sit', seat: sonUp ? undefined : (SON_CHAIR.seat - 0.02) / SU, blink: blinkAt(t, 6),
    fx: {...ofx, arms: oArms}, headTilt: t >= T_NAME ? 8 : 0}, pos: sonUp ? SON_UP : SONP};
  return [th, dad, mom, sis, son];
};

// ---------------------------------------------------------------- shots
type Cam = {p: V3; l: V3; f: number; roll?: number};
type Shot = {name: string; set: 'office' | 'kitchen' | 'study'; s: number; e: number; a: Cam; b: Cam; focus: (t: number) => V3; blur: number; xfade?: boolean; push?: number[]; exact?: boolean; pushK?: number};
const C = (p: V3, l: V3, f: number, roll = 0): Cam => ({p, l, f, roll});
const DH = (t: number) => (t >= T_SIT || !fighting(t) ? headOf(DADP, true) : headOf(DAD_UP, false));
const MH = headOf(MOMP, true), SH = headOf(SISP, true, true), OH = headOf(SONP, true, true), THH: V3 = [THP[0], 1.2, THP[2]];
const PARENTS: V3 = [-0.8, 1.2, SZ];
const FAM: V3 = [-0.2, 1.1, SZ];
const CALP: V3 = [CAL.x, CAL.y, CAL.z];
const CARD: V3 = [TABLE.x + 0.35, 0.45, TABLE.z + 0.05];

export const SHOTS: Shot[] = [
  {name: 'hook', set: 'office', s: 0, e: st('yousee'), a: C([-1.0, 0.95, 3.1], [-0.95, 1.05, -1.2], 56, 0.03), b: C([-0.95, 0.85, 1.5], PARENTS, 44, 0.02), focus: (t) => (t < T_REST - 0.3 ? FAM : PARENTS), blur: 9},
  {name: 'yousee', set: 'office', s: st('yousee'), e: st('setup'), a: C([-0.5, 1.25, 0.9], [SONP[0], 1.0, SONP[2]], 54, -0.04), b: C([-0.1, 1.2, 0.6], [SONP[0], 1.0, SONP[2]], 50, -0.03), focus: () => OH, blur: 12, push: [W('yousee', 'fix')]},
  {name: 'setup_son', set: 'office', s: st('setup'), e: W('setup', 'Mom') - 0.1, a: C([1.20, 1.02, 0.4], OH, 40, 0.03), b: C([1.25, 1.03, 0.1], OH, 38, 0.03), focus: () => OH, blur: 14, push: [W('setup', 'fights')], pushK: 0.07},
  {name: 'setup_mom', set: 'office', s: W('setup', 'Mom') - 0.1, e: W('setup', 'Dad') - 0.1, a: C([-0.18, 1.17, -0.2], MH, 38, -0.04), b: C([-0.23, 1.18, -0.4], MH, 36, -0.04), focus: () => MH, blur: 15},
  {name: 'setup_dad', set: 'office', s: W('setup', 'Dad') - 0.1, e: W('setup', 'And#2') - 0.05, a: C([-0.95, 1.17, -0.2], headOf(DADP, true), 38, 0.05), b: C([-1.00, 1.18, -0.45], headOf(DADP, true), 36, 0.06), focus: () => headOf(DADP, true), blur: 15},
  {name: 'setup_sis', set: 'office', s: W('setup', 'And#2') - 0.05, e: st('therapist'), a: C([0.67, 1.0, 0.1], SH, 40, 0.0), b: C([0.62, 1.0, -0.2], SH, 36, 0.0), focus: () => SH, blur: 15},
  {name: 'therapist', set: 'office', s: st('therapist'), e: st('hero_line1'), a: C([-0.7, 1.2, 3.0], THH, 46, 0.02), b: C([-1.0, 1.2, 2.6], THH, 44, 0.02), focus: () => THH, blur: 12},
  {name: 'hero_line1', set: 'office', s: st('hero_line1'), e: st('mock1') - 0.4, a: C([-1.15, 0.8, 2.7], THH, 42, 0.02), b: C([-1.2, 0.82, 2.45], THH, 40, 0.02), focus: () => THH, blur: 15},
  {name: 'mock1', set: 'office', s: st('mock1') - 0.4, e: st('laugh_room'), a: C([-1.4, 0.85, 0.9], [DADP[0], 0.95, DADP[2]], 46, -0.1), b: C([-1.38, 0.85, 0.7], [DADP[0], 0.95, DADP[2]], 44, -0.12), focus: () => headOf(DADP, true), blur: 15, push: [W('mock1', 'failing')], pushK: 0.07},
  {name: 'laugh_room', set: 'office', s: st('laugh_room'), e: st('more1'), a: C([-0.4, 1.0, 1.95], [-0.4, 1.0, -1.7], 62, 0.05), b: C([-0.4, 1.0, 1.7], [-0.4, 1.0, -1.7], 60, 0.03), focus: () => FAM, blur: 6, exact: true},
  {name: 'more1', set: 'office', s: st('more1'), e: T_UP - 0.05, a: C([1.6, 1.6, -0.4], CALP, 44, 0.02), b: C([1.9, 1.75, -1.0], CALP, 40, 0.02), focus: () => CALP, blur: 10, exact: true},
  {name: 'more1b', set: 'office', s: T_UP - 0.05, e: W('more1', 'she') - 0.1, a: C([0.40, 1.25, 1.3], [1.6, 1.25, -1.0], 46, -0.05), b: C([0.50, 1.25, 1.0], [1.6, 1.25, -1.0], 44, -0.05), focus: () => [1.6, 1.2, -1.0], blur: 12},
  {name: 'more1c', set: 'office', s: W('more1', 'she') - 0.1, e: st('mock2'), a: C([-0.7, 0.8, 3.0], THH, 44, 0.03), b: C([-0.9, 0.82, 2.7], THH, 40, 0.03), focus: () => THH, blur: 12},
  {name: 'mock2', set: 'office', s: st('mock2'), e: st('more2'), a: C([-1.0, 0.85, 0.9], [DADP[0], 0.95, DADP[2]], 46, 0.1), b: C([-1.02, 0.85, 0.7], [DADP[0], 0.95, DADP[2]], 44, 0.12), focus: () => headOf(DADP, true), blur: 15, push: [W('mock2', 'grounded')], pushK: 0.07},
  {name: 'montage', set: 'study', s: st('more2'), e: T_GRADE - 0.12, a: C([-0.3, 1.72, 1.2], [-0.08, 0.9, -0.9], 52, 0.02), b: C([-0.22, 1.68, 0.92], [-0.05, 0.9, -0.9], 48, -0.02), focus: () => [0, 1.0, -0.9], blur: 7, exact: true},
  {name: 'more2b', set: 'office', s: T_GRADE - 0.12, e: st('twist'), a: C([CARD[0], CARD[1] + 0.75, CARD[2] + 0.06], CARD, 44, 0.25), b: C([CARD[0], CARD[1] + 0.55, CARD[2] + 0.05], CARD, 40, 0.1), focus: () => CARD, blur: 14, exact: true},
  {name: 'twist', set: 'office', s: st('twist'), e: W('twist', 'And#3') - 0.08, a: C([-0.68, 1.4, 1.4], [-0.68, 1.5, -1.2], 46, 0.05), b: C([-0.68, 1.45, 0.95], [-0.68, 1.5, -1.2], 42, -0.04), focus: () => [-0.68, 1.55, -1.2], blur: 11},
  {name: 'twist_b', set: 'office', s: W('twist', 'And#3') - 0.08, e: st('sit'), a: C([0.6, 0.85, 0.5], [0.55, 1.25, -1.3], 44, -0.14), b: C([0.58, 0.9, 0.1], [0.55, 1.22, -1.3], 40, -0.1), focus: () => headOf(SIS_UP, false, true), blur: 14, push: [W('twist', 'skipping')]},
  {name: 'sit', set: 'office', s: st('sit'), e: st('buthow'), a: C([-1.08, 1.45, 1.6], [-1.1, 1.45, -1.2], 44, 0.04), b: C([-1.18, 1.05, 0.5], [-1.2, 1.15, SZ], 42, 0.03), focus: (t) => DH(t), blur: 12},
  {name: 'buthow', set: 'office', s: st('buthow'), e: st('well'), a: C([-0.8, 1.2, 2.9], THH, 44), b: C([-1.1, 1.2, 2.5], THH, 40), focus: () => THH, blur: 13},
  {name: 'well', set: 'kitchen', s: st('well'), e: st('cooker2'), a: C([0.6, 1.05, 2.9], [0.42, 1.2, -0.8], 50), b: C([0.55, 1.07, 2.6], [0.42, 1.2, -0.8], 48), focus: () => COOKER_TOP, blur: 8, exact: true},
  {name: 'cooker2', set: 'kitchen', s: st('cooker2'), e: T_BURST - 0.12, a: C([0.75, 2.75, 0.65], [0.0, 1.72, -0.95], 40, 0.06), b: C([0.66, 2.66, 0.45], [0.0, 1.74, -0.95], 36, 0.08), focus: () => COOKER_TOP, blur: 5, exact: true},
  {name: 'burst', set: 'kitchen', s: T_BURST - 0.12, e: st('pressure'), a: C([0.55, 1.05, 2.9], [0.42, 1.2, -0.8], 54, 0.05), b: C([0.6, 1.05, 3.2], [0.42, 1.22, -0.8], 56, 0.03), focus: () => COOKER, blur: 7, exact: true},
  {name: 'pressure', set: 'office', s: st('pressure'), e: st('label'), a: C([-0.4, 1.3, 2.7], [-0.4, 1.4, -1.9], 58), b: C([-0.4, 1.3, 2.3], [-0.4, 1.42, -1.9], 56), focus: () => [-0.55, 1.3, SZ], blur: 8},
  {name: 'label', set: 'office', s: st('label'), e: T_NAME - 0.05, a: C([1.05, 1.05, 0.45], [SONP[0], 0.95, SONP[2]], 40, -0.03), b: C([1.25, 1.03, -0.05], [SONP[0], 0.95, SONP[2]], 36, -0.03), focus: () => OH, blur: 14, push: [W('label', 'different')], pushK: 0.07},
  {name: 'label_b', set: 'office', s: T_NAME - 0.05, e: st('final'), a: C([0.2, 1.0, 3.4], [0.2, 1.05, -1.6], 62, -0.02), b: C([0.2, 1.0, 3.2], [0.2, 1.05, -1.6], 60, -0.02), focus: () => FAM, blur: 6, exact: true},
  {name: 'final', set: 'office', s: st('final'), e: W('final', 'But') - 0.1, a: C([1.25, 1.1, 0.75], OH, 42, 0.02), b: C([1.3, 1.08, 0.4], OH, 40, 0.02), focus: () => OH, blur: 14},
  {name: 'final_b', set: 'office', s: W('final', 'But') - 0.1, e: TOTAL, a: C([0.95, 1.15, 1.6], [1.15, 0.8, -1.4], 50, -0.02), b: C([0.2, 1.4, 4.4], [0.2, 0.78, -1.6], 66, -0.03), focus: (t) => (t < T_NEED ? OH : FAM), blur: 6, exact: true},
];

export const KICKS: {t: number; amp: number}[] = [
  {t: 0.0, amp: 0.03},
  {t: T_REST, amp: 0.025},
  {t: W('setup', 'Dad'), amp: 0.02},
  {t: W('mock1', 'failing'), amp: 0.02},
  {t: st('laugh_room'), amp: 0.02},
  {t: W('more1', 'blows'), amp: 0.035},
  {t: W('twist', 'fighting'), amp: 0.03},
  {t: T_SIT, amp: 0.04},
  {t: T_BURST, amp: 0.045},
  {t: T_LABEL, amp: 0.03},
  {t: T_NEED, amp: 0.03},
];
export const FF = {s: st('more2'), e: T_GRADE - 0.12};
export const FLASH_AT = Math.round(st('well') * FPS) - 2;

const camAt = (shot: Shot, t: number, frame: number): Cam => {
  let u = (t - shot.s) / Math.max(0.01, shot.e - shot.s);
  if (shot.name === 'hook') u = clamp((t - (T_REST - 1.0)) / 1.2);                 // open wide on the pointing, push into the parents on "rest"
  if (shot.name === 'final_b') u = clamp((t - shot.s) / Math.max(0.5, T_NEED + 0.3 - shot.s));
  if (shot.name === 'sit') u = clamp((t - (T_SIT - 0.4)) / 0.7);
  const e = easeIO(u);
  const p: V3 = [lerp(shot.a.p[0], shot.b.p[0], e), lerp(shot.a.p[1], shot.b.p[1], e), lerp(shot.a.p[2], shot.b.p[2], e)];
  const l: V3 = [lerp(shot.a.l[0], shot.b.l[0], e), lerp(shot.a.l[1], shot.b.l[1], e), lerp(shot.a.l[2], shot.b.l[2], e)];
  let f = lerp(shot.a.f, shot.b.f, e);
  if (!shot.exact && shot.a.f <= 46) f *= 1.24;                         // close-ups breathe: keep shoulders in frame
  if (!shot.exact) {                                                     // faces sit above the caption band (~38 % from top)
    const d = Math.hypot(l[0] - p[0], l[1] - p[1], l[2] - p[2]);
    l[1] -= 0.24 * d * Math.tan((f * Math.PI) / 360);
  }
  const roll = lerp(shot.a.roll ?? 0, shot.b.roll ?? 0, e);
  if (shot.name === 'hook' && t < T_REST - 1.0) f *= 1 - 0.0012 * t * FPS;          // slow creep from frame 0, no static hold
  if (shot.name === 'final_b' && t > T_NEED + 0.3) f *= 1 + 0.0009 * (t - T_NEED - 0.3) * FPS;   // slow pull-out: the whole family stays in
  if (shot.name === 'sit') { f *= 1 - 0.0012 * (t - shot.s) * FPS; p[0] += 0.004 * (t - shot.s) * FPS; }   // never a frozen hold around the sit
  for (const pt of shot.push ?? []) {
    const k = clamp((t - pt + 0.05) / (5 / FPS));
    f *= 1 - (shot.pushK ?? 0.12) * (1 - Math.pow(1 - k, 3));
  }
  for (const kk of KICKS) {                                            // damped shake: ~10 Hz, 12 frames, never a one-frame strobe
    const age = frame - Math.round(kk.t * FPS);
    if (age >= 0 && age < 12) { const a = kk.amp * Math.exp(-age / 4) * Math.sin((age + 1) * Math.PI / 3); p[1] += a * 2.2; l[1] += a * 2.2; p[0] += a * 1.4; }
  }
  return {p, l, f, roll};
};

// ---------------------------------------------------------------- per-shot canvas
const Inner: React.FC<{shot: Shot; frame: number}> = ({shot, frame}) => {
  const {camera, scene, gl} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const t = frame / FPS;
  const L = LIGHTS.golden;
  const fx = useMemo(() => ({
    ao: (() => { const a = new N8AOPostPass(scene, cam, 1080, 1920); a.configuration.aoRadius = 0.45; a.configuration.distanceFalloff = 0.35; a.configuration.intensity = 1.6; a.configuration.halfRes = true; a.configuration.aoSamples = 16; a.configuration.denoiseSamples = 8; return a; })(),
    aces: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
    vig: new VignetteEffect({offset: 0.28, darkness: 0.62}),
    sat: new HueSaturationEffect({saturation: 0.22}),            // his frames are vivid, never washed out
    con: new BrightnessContrastEffect({brightness: 0.02, contrast: 0.14}),   // his interiors fall off hard into the corners
    ink: new InkPass(scene, cam),
    lens: new LensBlur({maxCoC: 24, nearScale: 1.2}),
    bloom: new BloomEffect({blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6}),
    tone: new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(GRADES.golden, GRADE_STRENGTH.golden),
  }), [scene, cam]);
  const c = camAt(shot, t, frame);
  const setCam = () => {
    cam.position.set(...c.p);
    cam.up.set(0, 1, 0);
    cam.lookAt(...c.l);
    cam.rotateZ(c.roll ?? 0);
    cam.fov = c.f;
    cam.near = 0.1;
    cam.far = 200;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
  };
  setCam();
  useLayoutEffect(setCam);
  TONE.uLitCol.value.set(1.55, 1.12, 0.78);
  TONE.uShadeCol.value.set(0.7, 0.6, 0.72);
  TONE.uShadeLift.value.set(...L.lift);
  TONE.uLambert.value = L.lambert;
  TONE.uSideK.value = L.sideK;
  TONE.uTerm.value = 0.12;
  TONE.uBounce.value.set(...LOOK.golden.bounce);
  TONE.uSat.value = 1.1;
  CHAR.uCharTint.value.set(1.0, 0.88, 0.76);
  CHAR.uCharShade.value = L.charShade;
  CHAR.uGrad.value = L.charGrad;
  CHAR.uBodyGrad.value = L.bodyGrad;
  CHAR.uSideTint.value.set(...L.sideTint);
  useLayoutEffect(() => {
    if (!PBR(shot.set)) { toonify(scene); noInkFallback(scene); }
    if (PBR(shot.set)) { gl.shadowMap.type = THREE.PCFSoftShadowMap; scene.fog = null; return; }
    scene.fog = new THREE.Fog(untone(shot.set === 'kitchen' ? '#f2d9a8' : shot.set === 'study' ? '#bcd6e8' : '#ecd9bd'), 20, 80);
    gl.shadowMap.type = THREE.PCFShadowMap;
    // only big furniture and walls cast shadows; small props stay clean
    const bb = new THREE.Box3(), sz = new THREE.Vector3();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.layers.mask === 1 << NOINK) return;
      bb.setFromObject(m).getSize(sz);
      m.castShadow = m.castShadow && Math.max(sz.x, sz.y, sz.z) > 0.7;   // only switch shadows off, never on (ceiling/walls must not)
    });
    scene.traverse((o) => {
      const d = o as THREE.DirectionalLight;
      if (d.isDirectionalLight) {
        d.color.set('#ffb06a');
        d.intensity = 4.2;
        d.position.set(-9, 11, 7); d.target.position.set(0, 0, -1);
        d.target.updateMatrixWorld();
        const R = 7;
        d.castShadow = true;
        d.shadow.mapSize.set(2048, 2048);
        d.shadow.camera.left = -R; d.shadow.camera.right = R; d.shadow.camera.top = R; d.shadow.camera.bottom = -R; d.shadow.camera.near = 1; d.shadow.camera.far = 60;
        d.shadow.camera.updateProjectionMatrix();
        d.shadow.bias = L.bias;
        d.shadow.normalBias = 0.04;
      }
    });
  });
  const fwd = new THREE.Vector3();
  cam.getWorldDirection(fwd);
  const fp = new THREE.Vector3(...shot.focus(t));
  fx.lens.focus = Math.max(0.3, fp.sub(cam.position).dot(fwd));
  fx.lens.cInf = PBR(shot.set) ? shot.blur * 0.25 : shot.blur;
  // interiors: frames/curtains/shelves sit only cm proud of the wall (<1% depth jump) and furniture edges are rounded,
  // so the outdoor ink thresholds flicker into DASHED lines. Interior thresholds give continuous solid lines.
  if (PBR(shot.set)) fx.ink.set({depthLo: 0.0015, depthHi: 0.004, angleLo: 18, angleHi: 28, distNear: 1.5, distFar: 12, widthNear: 4.2, widthFar: 3.2});
  fx.vig.darkness = shot.set === 'office' ? 0.22 : 0.5;
  const camV = new THREE.Vector3(...c.p);
  const camA = c.p as unknown as number[];
  let actors: Actor[] = [];
  const tc = Math.max(t, shot.s);
  if (shot.set === 'office') actors = officeCast(tc, shot.name);
  if (shot.set === 'study') {
    const ff = clamp((t - FF.s) / (FF.e - FF.s));
    const done = ff > 0.86;
    actors = [{spec: {who: 'son', o: SON, expr: done ? 'smile' : Math.floor(t * 5) % 3 === 0 ? 'worried' : 'stern', seed: 17, facing: 0, look: done ? 0 : -0.2, mode: 'sit', seat: (0.6 - 0.02) / SU, blink: blinkAt(t, 6),
      // writing: right hand + pencil travel along the notebook line (design units on the card), left hand holds the page
      fx: {sweat: !done && ff > 0.3, arms: done ? 'shrug' : 'write',
        reach: [300 + (writeX(ff) - STUDY_SEAT[0]) / SU + Math.sin(t * 55) * 2.5, 975 - (DESK.top + 0.03) / SU + writeState(ff).line * 2.5 + Math.abs(Math.sin(t * 38)) * 3]}, headTilt: done ? 0 : 10 + Math.sin(t * 38) * 5, tilt: done ? 0 : Math.sin(t * 19) * 2}, pos: STUDY_SEAT}];
  }
  if (shot.set === 'kitchen') {
    const shocked = t >= T_BURST - 0.1;
    const whist = t >= W('well', 'whistle') - 0.05 && t < W('well', 'don');
    const blocking = t >= T_PLUG - 0.1 && !shocked;
    actors = [{spec: {who: 'mom', o: MOM, expr: shocked ? 'shock' : blocking ? 'stern' : whist ? 'stern' : t >= W('well', 'don') ? 'unbothered' : 'neutral', seed: 9, facing: -1, look: whist || blocking ? -0.95 : -0.7, blink: blinkAt(t, 3),
      fx: {arms: shocked ? 'shrug' : blocking ? 'point' : 'hips', sweat: shocked}, tilt: shocked ? 4 : 0, headTilt: whist ? -6 : 0}, pos: [0.85, 0, -0.4]}];
  }
  // FULL BODY + SHORTS SAFE ZONE RULE (user, repeated): every character in frame shows head to FEET, and the whole
  // body sits ABOVE the bottom ~20% of the screen (covered by the Shorts/Reels title + buttons on a phone) and below
  // the top 8%. First tilt the view down (subjects rise, stay big), then dolly back only if the head would be cut.
  {
    const SAFE_LO = -0.6, SAFE_HI = 0.84;
    const ndc = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).project(cam);
    const span = () => {
      let lo = 9, hi = -9, n = 0;
      const fw = new THREE.Vector3(); cam.getWorldDirection(fw);
      for (const a of actors) {
        const kid = a.spec.o.build === 'kid', sit = a.spec.mode === 'sit';
        const top = (kid ? (sit ? 1.38 : 1.6) : (sit ? 1.72 : 2.0)) + (a.spec.who === 'mom' || a.spec.who === 'therapist' ? 0.12 : 0);   // incl. hair, bun
        if (new THREE.Vector3(a.pos[0], 1, a.pos[2]).sub(cam.position).dot(fw) <= 0.2) continue;
        if (Math.abs(ndc(a.pos[0], top * 0.55, a.pos[2]).x) > 0.9) continue;      // essentially out of frame
        lo = Math.min(lo, ndc(a.pos[0], 0, a.pos[2]).y); hi = Math.max(hi, ndc(a.pos[0], top, a.pos[2]).y); n++;
      }
      return {lo, hi, n};
    };
    const INSERT = shot.name === 'more1' || shot.name === 'more2b' || shot.name === 'cooker2';   // object close-ups
    const sp0 = span();
    if (shot.set !== 'study' && !INSERT && sp0.n && (sp0.lo < SAFE_LO || sp0.hi > SAFE_HI)) {
      const dir = new THREE.Vector3(); cam.getWorldDirection(dir); dir.multiplyScalar(-1);
      const p0 = [...c.p] as V3, l0 = [...c.l] as V3;
      const place = (k: number) => {
        for (let i = 0; i < 3; i++) { c.p[i] = p0[i] + dir.getComponent(i) * k; c.l[i] = l0[i] + dir.getComponent(i) * k; }
        setCam();
        // centre the bodies vertically inside the safe band by lowering/raising the look target (tilt)
        for (let it = 0; it < 4; it++) {
          const s2 = span(); if (!s2.n) break;
          const err = (s2.lo + s2.hi) / 2 - (SAFE_LO + SAFE_HI) / 2;
          const dist = Math.hypot(c.l[0] - c.p[0], c.l[1] - c.p[1], c.l[2] - c.p[2]);
          c.l[1] += err * dist * Math.tan(THREE.MathUtils.degToRad(c.f / 2));
          setCam();
        }
      };
      const ok = () => { const s2 = span(); return s2.lo >= SAFE_LO && s2.hi <= SAFE_HI; };
      place(0);
      if (!ok()) {
        // widen the lens from the SAME spot first (camera doesn't travel, so nothing beside it slides into frame)
        const f0 = c.f, fMax = Math.max(f0, 74);
        c.f = fMax; place(0);
        if (ok()) {
          let lo = f0, hi = fMax;
          for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; c.f = m; place(0); if (ok()) hi = m; else lo = m; }
          c.f = hi; place(0);
        } else {                                                   // last resort: dolly back at the widest lens
          let lo = 0, hi = 7;
          for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; place(m); if (ok()) hi = m; else lo = m; }
          place(hi);
        }
      }
    }
    camV.set(c.p[0], c.p[1], c.p[2]);
  }
  // characters are NEVER blurred: the sharp zone spans every visible character (+ margin); only what lies
  // beyond them (or in front of the nearest one) gets lens blur
  {
    const dep: number[] = [];
    for (const a of actors) for (const hy of [0.3, 1.0, 1.6]) {
      const v = new THREE.Vector3(a.pos[0], hy, a.pos[2]).sub(cam.position);
      const d = v.dot(fwd); if (d > 0.2) dep.push(d);
    }
    if (dep.length) fx.lens.setSharp(Math.max(0.3, Math.min(...dep) - 0.5), Math.max(...dep) + 0.6);
  }
  const pop = (t0: number) => clamp((t - t0) / 0.2);
  const tagA = pop(T_LABEL);
  const sonUp = false;
  const tagPos: V3 = [SONP[0] - 0.04, 0.78 + Math.sin(t * 3) * 0.006, SONP[2] + 0.09];
  return (
    <>
      {shot.set === 'study' ? <StudySet t={t} ff={clamp((t - FF.s) / (FF.e - FF.s))} /> : null}
      {shot.set === 'office' ? <OfficeSet t={t} week={week(t)} grade={grade(t)} table={shot.name === 'more2b'} /> : null}
      {shot.set === 'kitchen' ? (
        <KitchenSet t={t} cam={camA} whistle={shot.name === 'well' ? clamp((t - W('well', 'whistle') + 0.1) / 0.2) : 0} plugged={t >= T_PLUG}
          burst={clamp((t - T_BURST + 0.05) / 0.15)} shake={t >= W('cooker2', 'steam') ? (t >= T_BURST ? 2.2 : 1) : 0} />
      ) : null}
      {actors.map((a, i) => <Card key={i} spec={a.spec} pos={a.pos} cam={camV} />)}
      {actors.map((a, i) => <Contact key={`c${i}`} p={a.pos} w={a.spec.o.build === 'kid' ? 0.48 : 0.62} />)}
      {shot.set === 'office' && !sonUp ? <Sprite k="tag" p={tagPos} s={0.3} a={tagA} cam={camA} rot={-0.12} /> : null}
      {shot.set === 'office' ? (
        <>
          <Sprite k="money" p={[DADP[0], 1.88, SZ - 0.05]} s={0.42} a={pop(W('pressure', 'Money'))} cam={camA} />
          <Sprite k="rings" p={[MOMP[0], 1.98, SZ - 0.05]} s={0.42} a={pop(W('pressure', 'Fights'))} cam={camA} />
          <Sprite k="sheep" p={[SONP[0] + 0.34, 1.42, SONP[2] + 0.05]} s={0.36} a={pop(W('final', 'black'))} cam={camA} />
          <Sprite k="storm" p={[SISP[0], 1.86, SZ - 0.05]} s={0.46} a={pop(W('pressure', 'Stuff'))} cam={camA} />
        </>
      ) : null}
      {PBR(shot.set) ? <HDRI name="apartment" intensity={shot.set === 'office' ? 0.5 : 0.12} /> : null}
      {PBR(shot.set) ? (
        <EffectComposer multisampling={4}>
          <primitive object={fx.ink} dispose={null} />
          <primitive object={fx.ao} dispose={null} />
          <primitive object={fx.lens.pre} dispose={null} />
          <primitive object={fx.lens.main} dispose={null} />
          <primitive object={fx.bloom} dispose={null} />
          <primitive object={fx.tone} dispose={null} />
          <primitive object={fx.sat} dispose={null} />
          <primitive object={fx.con} dispose={null} />
          <primitive object={fx.vig} dispose={null} />
        </EffectComposer>
      ) : (
        <EffectComposer multisampling={4}>
          <primitive object={fx.ink} dispose={null} />
          <primitive object={fx.lens.pre} dispose={null} />
          <primitive object={fx.lens.main} dispose={null} />
          <primitive object={fx.bloom} dispose={null} />
          <primitive object={fx.tone} dispose={null} />
          <primitive object={fx.grade} dispose={null} />
        </EffectComposer>
      )}
    </>
  );
};

const XF = 7;
const ShotView: React.FC<{shot: Shot; from: number}> = ({shot, from}) => {
  const frame = useCurrentFrame() + from;
  const start = Math.round(shot.s * FPS);
  const alpha = shot.xfade && start > 0 ? clamp((frame - start + XF) / XF) : 1;
  return (
    <AbsoluteFill style={{opacity: alpha}}>
      <ThreeCanvas width={1080} height={1920} shadows="soft" gl={{antialias: false, stencil: false, toneMappingExposure: 1.0}}>
        <Inner shot={shot} frame={frame} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

/** VHS-style fast-forward badge + scanlines over the montage */
const FastForward: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t < FF.s || t > FF.e) return null;
  const on = Math.floor(t * 4) % 2 === 0;
  const roll = ((t * 900) % 1920);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 70, top: 150, fontFamily: 'PoppinsB', fontSize: 92, color: '#ffffff', WebkitTextStroke: '10px #141019', paintOrder: 'stroke fill', opacity: on ? 1 : 0.55, letterSpacing: -6}}>▶▶</div>
      <div style={{position: 'absolute', left: 230, top: 168, fontFamily: 'PoppinsB', fontSize: 62, color: '#ffe04a', WebkitTextStroke: '9px #141019', paintOrder: 'stroke fill'}}>×16</div>
    </AbsoluteFill>
  );
};

const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const c = CAPS.find((x) => t >= x.s - 0.02 && t < x.e);
  if (!c) return null;
  const age = t - c.s;
  const sc = 1 + 0.12 * Math.max(0, 1 - age / 0.1);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', top: 1920 * 0.695, width: '100%', textAlign: 'center', transform: `translateY(-50%) scale(${sc})`,
        fontFamily: 'MontX', fontWeight: 800, fontSize: 76, color: '#ffffff', WebkitTextStroke: '15px #0d0a10', paintOrder: 'stroke fill',
        textShadow: '0 4px 10px rgba(10,6,20,0.45)', letterSpacing: -0.5, whiteSpace: 'nowrap'}}>
        {c.text}
      </div>
    </AbsoluteFill>
  );
};

export const Video: React.FC<{only?: string; noAudio?: boolean}> = ({only, noAudio}) => {
  const f = useCurrentFrame();
  const flash = 0;   // no white flash: clean hard cut into the kitchen (the flash washed out the last office frames)
  return (
    <AbsoluteFill style={{background: '#1d1830'}}>
      <style>{`@font-face { font-family: 'PoppinsB'; src: url('${staticFile('Poppins-Bold.ttf')}'); } @font-face { font-family: 'MontX'; src: url('${staticFile('Montserrat.ttf')}'); font-weight: 100 900; }`}</style>
      {SHOTS.filter((s) => !only || s.name === only).map((s) => {
        const from = Math.max(0, Math.round(s.s * FPS) - (s.xfade ? XF : 0));
        const to = Math.round(s.e * FPS);
        return (
          <Sequence key={s.name} from={from} durationInFrames={Math.max(1, to - from)} layout="none">
            <ShotView shot={s} from={from} />
          </Sequence>
        );
      })}
      {flash > 0 ? <AbsoluteFill style={{background: '#ffffff', opacity: flash}} /> : null}
      <FastForward />
      <Captions />
      {noAudio ? null : <Audio src={staticFile('audio.wav')} />}
    </AbsoluteFill>
  );
};
export const _n = LINES.length;
