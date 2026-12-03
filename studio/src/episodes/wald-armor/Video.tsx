// "Why They Armored the Planes Where No Bullets Hit" — full short in the flat-characters-in-a-3D-toon-world style.
// Render core: world ink pass -> lens blur -> bloom -> neutral tone map -> grade; two-tone world shading; lit cards.
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {EffectComposer} from '@react-three/postprocessing';
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from 'postprocessing';
import {InkPass, NOINK, noInkFallback} from '../../lib/ink';
import {LensBlur} from '../../lib/lensblur';
import {GradeEffect, GRADES, GRADE_STRENGTH} from '../../lib/grade';
import {TONE, CHAR, twoTone, untone} from '../../lib/shade';
import {LIGHTS, LOOK} from '../../lib/lights';
import {cardShade} from '../../lib/cardshade';
import {Pen, bodyFront, Outfit, Expr, INK, faceFx, MouthK} from '../../lib/toon';
import {Dressing} from '../../Dressing';
import {HangarSet, MapBoard, BOARD} from '../../Hangar';
import {SkySet} from '../../Sky';
import {HospitalSet, PATIENTS} from '../../Hospital';
import {CAPS, FPS, LINES, TOTAL, line, wordT, mouthAt, blinkAt, clamp, ease, easeIO, lerp} from '../../data';

type V3 = [number, number, number];
const SU = 0.00216;
const K = 1.6;
const st = (id: string) => line(id).start;
const en = (id: string) => line(id).start + line(id).dur;

// ---------------------------------------------------------------- cast (our own characters)
const WHITE = '#fcf8f3';
const WALD: Outfit = {skin: WHITE, jacket: '#6b4f3c', pants: '#3b3440', boots: '#2b2026', hat: 'hair', hair: '#3a2a22', buttons: '#2b2026'};
const OFFICER: Outfit = {skin: WHITE, jacket: '#b99662', pants: '#8a6f4a', boots: '#3a2a22', hat: null, buttons: '#e8c25a', belt: '#5a3a28', build: 'stout'};
const MECH1: Outfit = {skin: WHITE, jacket: '#4f74b8', pants: '#3f5f9e', boots: '#2b2026', hat: 'cap', cap: '#d9483b'};
const MECH2: Outfit = {skin: WHITE, jacket: '#5b7fc4', pants: '#44619c', boots: '#2b2026', hat: 'cap', cap: '#e8b93a', moustache: '#4a3426'};
const PAT: Outfit[] = ['#e98a4a', '#e57aa0', '#5d8fe0', '#e6c04a', '#9a78d6'].map((c, i) => ({skin: WHITE, jacket: c, pants: '#3b3f52', boots: '#3a2a22', hat: 'hair', hair: ['#4a3328', '#d9a441', '#2e2433', '#8a4b2e', '#5a3f2a'][i]}));

type FX = {mouth?: MouthK | null; sweat?: boolean; tears?: boolean; vein?: boolean; lines?: boolean; arms?: 'belly' | 'hips' | 'cross' | 'shrug' | 'point'; shake?: number};
type CardSpec = {seat?: number; officer?: boolean; sling?: boolean; o: Outfit; expr: Expr; seed: number; facing?: -1 | 0 | 1; look?: number; glasses?: boolean; mode?: 'stand' | 'sit'; fx?: FX; tilt?: number; headTilt?: number; blink?: boolean};
type Actor = {spec: CardSpec; pos: V3};

// viseme -> toon mouth (narration lines leave the expression's own mouth)
const VIS: Record<string, MouthK | null> = {X: null, A: 'dash', B: 'o', C: 'grin', D: 'laugh', E: 'O', F: 'o', G: 'teeth'};
const lip = (who: string, t: number) => VIS[mouthAt(who, t)] ?? null;

/** head-space accessories: called from inside the toon head transform, so they follow head tilt, body lean and turn.
 *  (cx, hc) = head centre in design units, u = 1 % of head width, f = facing (-1 left, 0 front, 1 right) */
const officerCap = (p: Pen, cx0: number, hc: number, u: number, f: number) => {
  const crown = hc - 145, cx = cx0 + f * 6;
  const crownPts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) { const a = Math.PI + (i / 24) * Math.PI; crownPts.push([cx + Math.cos(a) * 140, crown + 34 + Math.sin(a) * 62]); }
  p.poly(crownPts, '#6f5539', 10);
  p.poly([[cx - 122, crown + 30], [cx + 122, crown + 30], [cx + 118, crown + 66], [cx - 118, crown + 66]], '#3e2a1f', 9);
  p.ell(cx + f * 24, crown + 66, 112, 24, '#241726', 0, 0, 180);
  p.ell(cx + f * 10, crown + 10, 22, 22, '#e8c25a', 7);
  p.ell(cx + f * 10, crown + 10, 8, 8, '#b8862f', 0);
};
const bushyMoustache = (p: Pen, cx: number, hc: number, u: number, f: number) => {
  const mx = cx + 8 * u * f, my = hc + 31;
  for (const s of [-1, 1]) p.ell(mx + s * 21, my, 24, 10, '#5b3b2b', 6, 0, 360, s * 14);
};
const roundGlasses = (p: Pen, cx: number, hc: number, u: number, f: number) => {
  const fx = cx + 7 * u * f;
  p.ell(fx - 13 * u, hc, 25, 23, null, 5);
  p.ell(fx + 13 * u, hc, 25, 23, null, 5);
  p.stroke([[fx - 13 * u + 25, hc - 2], [fx + 13 * u - 25, hc - 2]], 5, INK);
};
/** white arm sling + cast across the chest for the waiting-room patients (sitting adult: chin ~687, torso bottom ~931) */
const sling = (p: Pen, dy: number) => {
  const Y = (y: number) => y + dy;
  p.poly([[236, Y(712)], [372, Y(706)], [330, Y(836)]], '#f6f3ec', 7);
  p.poly([[262, Y(760)], [392, Y(752)], [396, Y(800)], [266, Y(808)]], '#ffffff', 7);
  p.stroke([[300, Y(762)], [302, Y(804)]], 3, '#c9c4ba');
  p.stroke([[340, Y(758)], [342, Y(800)]], 3, '#c9c4ba');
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
    mesh.castShadow = true;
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
  faceFx.mouth = fx.mouth ?? null; faceFx.sweat = !!fx.sweat; faceFx.tears = !!fx.tears; faceFx.vein = !!fx.vein; faceFx.lines = !!fx.lines; faceFx.arms = fx.arms ?? null; faceFx.shake = fx.shake ?? 0;
  faceFx.head = (pp, cx, hc, u, f) => {
    if (spec.officer) { bushyMoustache(pp, cx, hc, u, f); officerCap(pp, cx, hc, u, f); }
    if (spec.glasses) roundGlasses(pp, cx, hc, u, f);
  };
  bodyFront(p, spec.o, {seat: spec.seat, mode: spec.mode ?? 'stand', expr: spec.expr, seed: spec.seed, facing: spec.facing ?? 0, look: spec.look ?? 0, light: Math.PI, tilt: spec.tilt ?? 0, headTilt: spec.headTilt ?? 0, blink: spec.blink ?? false});
  if (spec.sling) sling(p, (975 - (spec.seat ?? 44) - 244) - 687);   // follow the chest: chin = torso bottom - adult torso
  faceFx.mouth = null; faceFx.sweat = faceFx.tears = faceFx.vein = faceFx.lines = false; faceFx.arms = null; faceFx.shake = 0; faceFx.head = null;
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
    const mb = m.material as THREE.MeshBasicMaterial;
    if (mb && mb.isMeshBasicMaterial && mb.side === THREE.BackSide) { m.layers.set(NOINK); return; } // sky dome: no ink
    if (m.layers.mask === 1 << NOINK) return;
    const src = m.material as THREE.MeshStandardMaterial;
    if (!src || !src.isMeshStandardMaterial) return;
    let dst = converted.get(src);
    if (!dst) {
      dst = twoTone(new THREE.MeshLambertMaterial({color: src.color, map: src.map, transparent: src.transparent, opacity: src.opacity, side: src.side, depthWrite: src.depthWrite, polygonOffset: src.polygonOffset, polygonOffsetFactor: src.polygonOffsetFactor}));
      converted.set(src, dst);
    }
    m.material = dst;
  });
};

// ---------------------------------------------------------------- staging
const WP: V3 = [-3.45, 0, 0.45];
const OP: V3 = [0.2, 0, 1.3];
const CRATE: V3 = [0.2, 0, 1.1];
const CRATE_TOP = 0.32;
const BENCH_TOP = 0.3;
const BX = BOARD.x, BZ = BOARD.z;

const T_B0 = wordT('more1', 'More') + 0.15, T_B1 = wordT('more1', 'He') - 0.1;
const T_C0 = st('more2') + 0.05, T_C1 = en('more2');
const T_ARMOR = wordT('final', 'deadliest');
const T_SIT = wordT('sit', 'sit') - 0.05;
const T_HAH = st('mock1') - 0.4;
const laughing = (t: number) => (t >= st('laugh_room') - 0.05 && t < st('more1') + 0.4) || (t >= st('sit') && t < st('buthow') + 0.1) || (t >= T_HAH && t < st('mock1') - 0.02);
export const dotA = (t: number) => (g: string, r: number) => {
  if (g === 'a') return 1;
  const s0 = g === 'b' ? lerp(T_B0, T_B1, r) : lerp(T_C0, T_C1, r);
  return clamp((t - s0) / 0.15);
};
const boardKey = (t: number) => {
  if (t < T_B0 - 0.2) return 'a';
  if (t > T_C1 + 0.3 && t < st('final') + 0.5) return 'c';
  return String(Math.round(t * FPS));
};

/** hangar cast for time t */
const hangarCast = (t: number, shot: string): Actor[] => {
  const lg = laughing(t);
  const sat = t >= T_SIT;
  const finalShock = t >= st('stops');
  const waldSpeaking = t >= st('wald_line1') - 0.1 && t <= en('wald_line1') + 0.1 || t >= st('wald_line3') - 0.1 && t <= en('wald_line3') + 0.1;
  const pointing = shot === 'hook' || shot.startsWith('wald') || shot === 'more1b' || (t >= st('wald') + 0.6 && t < st('mock1')) || finalShock;
  const wald: Actor = {spec: {o: WALD, expr: finalShock || shot === 'buthow' ? 'smug' : 'unbothered', seed: 3, facing: 1, look: 0.5, glasses: true, blink: blinkAt(t, 1),
    fx: {arms: pointing ? 'point' : undefined, mouth: waldSpeaking ? lip('hero', t) : null}}, pos: WP};
  // officer
  let expr: Expr = 'stern';
  let arms: FX['arms'] = 'hips';
  let fx: FX = {};
  if (shot === 'hook') { expr = 'scoff'; arms = 'cross'; }
  if (shot === 'plan') { expr = 'smug'; arms = 'hips'; }
  if (t >= st('mock1') - 0.02 && t < st('laugh_room')) { expr = 'scoff'; arms = 'hips'; }
  if (t >= st('mock2') - 0.3 && t < st('sit')) { expr = 'scoff'; arms = 'cross'; }
  if (lg) { expr = 'laughHard'; arms = 'belly'; fx = {tears: true, lines: true, shake: Math.sin(t * 30) * 2}; }
  if (finalShock) { expr = 'shock'; arms = undefined; fx = {sweat: true}; }
  const offSpeaking = (t >= st('mock1') - 0.05 && t <= en('mock1') + 0.05) || (t >= st('mock2') - 0.05 && t <= en('mock2') + 0.05);
  const officer: Actor = {spec: {officer: true, o: OFFICER, expr, seed: 7, facing: sat ? 0 : -1, look: -0.6, mode: sat ? 'sit' : 'stand', seat: sat ? (CRATE_TOP - 0.035) / SU : undefined, blink: blinkAt(t, 2),
    fx: {...fx, arms, mouth: offSpeaking ? lip('mocker', t) : null}, tilt: lg && !sat ? -4 + Math.sin(t * 15) * 2 : 0, headTilt: lg ? -8 + Math.sin(t * 15) * 3 : expr === 'scoff' ? -4 : 0}, pos: sat ? [OP[0], 0, CRATE[2] + 0.33] : OP};
  const mexpr: Expr = lg ? 'laughHard' : finalShock ? 'worried' : t > st('mock1') ? 'grin' : 'neutral';
  const mfx: FX = lg ? {arms: 'belly', tears: true} : finalShock ? {sweat: true} : {};
  const mechs: Actor[] = [
    {spec: {o: MECH1, expr: mexpr, seed: 11, facing: -1, fx: mfx, blink: blinkAt(t, 5), headTilt: lg ? -6 : 0}, pos: [1.25, 0, -0.5]},
    {spec: {o: MECH2, expr: mexpr, seed: 13, facing: 1, fx: {...mfx, arms: lg ? 'hips' : mfx.arms}, blink: blinkAt(t, 6), headTilt: lg ? 6 : 0}, pos: [-0.85, 0, -0.9]},
  ];
  return [wald, officer, ...mechs];
};

// ---------------------------------------------------------------- shots
type Cam = {p: V3; l: V3; f: number; roll?: number};
type Shot = {name: string; set: 'hangar' | 'sky' | 'lost' | 'hospital'; s: number; e: number; a: Cam; b: Cam; focus: (t: number) => V3; blur: number; xfade?: boolean;
  extra?: (t: number) => Actor[]; push?: number[]};
const C = (p: V3, l: V3, f: number, roll = 0): Cam => ({p, l, f, roll});
const BOARD_C: V3 = [BX, 1.8, BZ];
const ENG_L: V3 = [BX - 0.45, 1.95, BZ];
const TAIL_L: V3 = [BX, 1.3, BZ];
const officerHead = (t: number): V3 => (t >= T_SIT ? [OP[0], 1.12, CRATE[2] + 0.33] : [OP[0], 1.6, OP[2]]);
const WH: V3 = [WP[0], 1.55, WP[2]];

const W_THE = wordT('check', 'The'), W_HE = wordT('more1', 'He');

export const SHOTS: Shot[] = [
  {name: 'hook', set: 'hangar', s: 0, e: st('yousee'), a: C([-2.95, 1.2, 4.3], [-2.85, 1.4, 0.2], 50, 0.03), b: C([BX - 0.4, 1.9, BZ + 2.0], ENG_L, 42, 0.02), focus: (t) => (t < wordT('hook', 'never') - 0.3 ? WH : ENG_L), blur: 10},
  {name: 'yousee', set: 'sky', s: st('yousee'), e: st('check'), a: C([0, 1, 6], [3, 1.5, -40], 52), b: C([3, 2.2, -6], [8, 1.2, -50], 50, -0.04), focus: () => [2, 2, -45], blur: 0, xfade: true},
  {name: 'check', set: 'hangar', s: st('check'), e: W_THE, a: C([-9.5, 1.35, -1.5], [3.4, 2.6, -13.2], 50, 0.03), b: C([-8.0, 1.3, -3.0], [3.8, 2.4, -13.4], 48, 0.02), focus: () => [4.5, 2.0, -11.0], blur: 3, xfade: true,
    extra: () => [{spec: {o: MECH1, expr: 'worried', seed: 11, facing: 1, look: 0.6}, pos: [-2.6, 0, -7.6]}, {spec: {o: MECH2, expr: 'neutral', seed: 13, facing: -1, fx: {arms: 'hips'}}, pos: [-1.4, 0, -8.6]}]},
  {name: 'check2', set: 'hangar', s: W_THE, e: st('engines'), a: C([1.71, 2.0, -17.8], [6.3, 2.1, -15.8], 46, -0.03), b: C([3.44, 2.3, -19.8], [7.69, 2.2, -19.04], 44, 0.02), focus: () => [5.6, 2.1, -17.6], blur: 6},
  {name: 'check3', set: 'hangar', s: st('engines'), e: st('plan'), a: C([BX - 0.3, 1.95, BZ + 1.7], ENG_L, 40), b: C([BX - 0.4, 1.95, BZ + 1.35], ENG_L, 38), focus: () => ENG_L, blur: 12},
  {name: 'plan', set: 'hangar', s: st('plan'), e: st('wald'), a: C([1.2, 1.1, 4.4], [0.2, 1.3, 1.3], 40, -0.03), b: C([0.95, 1.12, 3.9], [0.2, 1.3, 1.3], 38, -0.03), focus: officerHead, blur: 13},
  {name: 'wald', set: 'hangar', s: st('wald'), e: st('mock1') - 0.4, a: C([-3.0, 1.3, 3.6], [-3.05, 1.25, 0.45], 42, 0.02), b: C([-3.05, 1.32, 3.25], [-3.1, 1.27, 0.45], 40, 0.02), focus: () => WH, blur: 13},
  {name: 'mock1', set: 'hangar', s: st('mock1') - 0.4, e: st('laugh_room'), a: C([-0.55, 1.05, 4.0], [0.3, 1.3, 1.3], 42, -0.06), b: C([-0.45, 1.08, 3.7], [0.3, 1.32, 1.3], 40, -0.07), focus: officerHead, blur: 14,
    push: [wordT('mock1', 'engines'), wordT('mock1', 'nobody')]},
  {name: 'laugh_room', set: 'hangar', s: st('laugh_room'), e: st('more1'), a: C([0.0, 1.15, 5.8], [0.2, 1.3, 0.3], 48, 0.07), b: C([0.0, 1.15, 5.4], [0.2, 1.3, 0.3], 46, 0.05), focus: officerHead, blur: 9},
  {name: 'more1', set: 'hangar', s: st('more1'), e: W_HE, a: C([BX - 0.6, 1.9, BZ + 2.2], [BX - 0.3, 1.85, BZ], 40), b: C([BX + 0.1, 1.9, BZ + 2.0], [BX, 1.85, BZ], 40), focus: () => BOARD_C, blur: 12},
  {name: 'more1b', set: 'hangar', s: W_HE, e: st('mock2'), a: C([-4.6, 1.3, 3.1], [-3.4, 1.28, 0.45], 38, -0.04), b: C([-4.5, 1.3, 2.95], [-3.4, 1.3, 0.45], 36, -0.04), focus: () => WH, blur: 13},
  {name: 'mock2', set: 'hangar', s: st('mock2'), e: st('more2'), a: C([1.0, 1.15, 3.9], [0.2, 1.3, 1.3], 40, 0.06), b: C([0.9, 1.15, 3.6], [0.2, 1.32, 1.3], 38, 0.07), focus: officerHead, blur: 14,
    push: [wordT('mock2', 'paint')]},
  {name: 'more2', set: 'hangar', s: st('more2'), e: st('wald_line3'), a: C([BX + 0.2, 1.4, BZ + 1.9], TAIL_L, 40), b: C([BX, 1.45, BZ + 1.7], TAIL_L, 40), focus: () => TAIL_L, blur: 12},
  {name: 'wald_line3', set: 'hangar', s: st('wald_line3'), e: st('sit'), a: C([-3.4, 1.25, 2.9], [-3.45, 1.3, 0.45], 38, 0.03), b: C([-3.4, 1.27, 2.7], [-3.45, 1.32, 0.45], 36, 0.03), focus: () => WH, blur: 15},
  {name: 'sit', set: 'hangar', s: st('sit'), e: st('buthow'), a: C([0.2, 1.1, 5.0], [0.2, 1.3, 1.0], 46, 0.06), b: C([0.3, 0.95, 4.2], [0.2, 1.0, 1.0], 44, 0.04), focus: officerHead, blur: 10},
  {name: 'buthow', set: 'hangar', s: st('buthow'), e: st('well'), a: C([-2.6, 1.4, 4.4], [-3.2, 1.3, 0.45], 42), b: C([-3.0, 1.42, 3.3], [-3.3, 1.32, 0.45], 38), focus: () => WH, blur: 12},
  {name: 'hospital', set: 'hospital', s: st('well'), e: st('hospital2'), a: C([1.4, 1.0, -4.3], [5.0, 1.05, -4.7], 46), b: C([1.4, 1.0, -9.0], [5.0, 1.05, -9.25], 46), focus: (t) => [4.8, 0.9, lerp(-4.5, -9.0, clamp((t - st('well')) / 5))], blur: 8, xfade: true},
  {name: 'hospital2', set: 'hospital', s: st('hospital2'), e: st('lost'), a: C([2.0, 1.25, -6.5], [1.0, 1.4, -18], 44), b: C([1.2, 1.35, -10.5], [0.0, 1.4, -18], 42), focus: () => [0, 1.4, -18], blur: 6},
  {name: 'lost', set: 'lost', s: st('lost'), e: st('stops'), a: C([0, 2, 4], [-2, 2, -50], 50), b: C([1, 1.5, -2], [-2, 0, -50], 50, 0.03), focus: () => [-4, 3, -50], blur: 0, xfade: true},
  {name: 'stops', set: 'hangar', s: st('stops'), e: st('final'), a: C([0.55, 1.05, 3.4], [0.2, 1.08, 1.3], 42), b: C([0.5, 1.07, 3.0], [0.2, 1.1, 1.3], 40), focus: officerHead, blur: 14, xfade: true},
  {name: 'final', set: 'hangar', s: st('final'), e: TOTAL, a: C([BX + 0.9, 1.6, BZ + 3.8], BOARD_C, 44), b: C([BX - 0.35, 1.95, BZ + 1.5], ENG_L, 40, 0.03), focus: (t) => (t < T_ARMOR - 0.5 ? BOARD_C : ENG_L), blur: 12},
];

// camera punch-in bursts (ease-out) and impact kicks (sign flip each frame, decaying over 7 frames)
export const KICKS: {t: number; amp: number}[] = [
  {t: 0.0, amp: 0.035},
  {t: wordT('hook', 'never'), amp: 0.025},
  {t: wordT('mock1', 'nobody'), amp: 0.02},
  {t: st('laugh_room'), amp: 0.02},
  {t: T_SIT, amp: 0.04},
  {t: T_ARMOR, amp: 0.03},
  {t: T_ARMOR + 0.27, amp: 0.02},
];
export const FLASH_AT = Math.round(st('yousee') * FPS) - 2;

const camAt = (shot: Shot, t: number, frame: number): Cam => {
  let u = (t - shot.s) / Math.max(0.01, shot.e - shot.s);
  if (shot.name === 'final') u = clamp((t - shot.s) / Math.max(0.5, T_ARMOR - shot.s));   // glide in on the engines, landing on the reveal word
  if (shot.name === 'hook') u = clamp((t - wordT('hook', 'plane')) / (wordT('hook', 'shot') + 0.1 - wordT('hook', 'plane')));   // open wide on the action, push in on the clean engines for the punchline
  const e = easeIO(u);
  const p: V3 = [lerp(shot.a.p[0], shot.b.p[0], e), lerp(shot.a.p[1], shot.b.p[1], e), lerp(shot.a.p[2], shot.b.p[2], e)];
  const l: V3 = [lerp(shot.a.l[0], shot.b.l[0], e), lerp(shot.a.l[1], shot.b.l[1], e), lerp(shot.a.l[2], shot.b.l[2], e)];
  let f = lerp(shot.a.f, shot.b.f, e);
  const roll = lerp(shot.a.roll ?? 0, shot.b.roll ?? 0, e);
  if (shot.name === 'final' && t > T_ARMOR + 0.2) f *= 1 - 0.0011 * (t - T_ARMOR - 0.2) * FPS;   // slow creep: no frozen hold
  if (shot.name === 'hook' && t < wordT('hook', 'plane')) f *= 1 - 0.0016 * t * FPS;   // slow creep from frame 0, no static hold
  for (const pt of shot.push ?? []) {                                   // punch-in: 12 % tighter over 5 frames, holds
    const k = clamp((t - pt + 0.05) / (5 / FPS));
    f *= 1 - 0.12 * (1 - Math.pow(1 - k, 3));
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
    cam.near = 0.2;
    cam.far = 900;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
  };
  setCam();
  useLayoutEffect(setCam);
  const sky = shot.set === 'sky' || shot.set === 'lost';
  TONE.uLitCol.value.set(1.55, 1.12, 0.78);
  TONE.uShadeCol.value.set(...(sky ? [0.72, 0.62, 0.86] as V3 : [0.7, 0.6, 0.72] as V3));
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
    toonify(scene);
    noInkFallback(scene);
    scene.fog = sky ? null : new THREE.Fog(untone(shot.set === 'hospital' ? '#f0d3b8' : '#e2c0a8'), 30, 120);
    gl.shadowMap.type = THREE.PCFShadowMap;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.geometry as THREE.PlaneGeometry)?.parameters && ((m.geometry as THREE.PlaneGeometry).parameters as {height?: number}).height === 52) m.castShadow = false;
      const d = o as THREE.DirectionalLight;
      if (d.isDirectionalLight) {
        d.color.set('#ffb06a');
        d.intensity = 4.5;
        if (shot.set === 'hangar') { d.position.set(-14, 22, 12); d.target.position.set(-2, 0, -2); }
        else if (shot.set === 'hospital') { d.position.set(-30, 22, 6); d.target.position.set(2, 0, -6); }
        else { d.position.set(-60, 30, -40); d.target.position.set(0, 0, -40); }
        d.target.updateMatrixWorld();
        const R = shot.set === 'hangar' ? 20 : 16;
        d.castShadow = !sky;
        d.shadow.mapSize.set(2048, 2048);
        d.shadow.camera.left = -R; d.shadow.camera.right = R; d.shadow.camera.top = R; d.shadow.camera.bottom = -R; d.shadow.camera.near = 1; d.shadow.camera.far = 120;
        d.shadow.camera.updateProjectionMatrix();
        d.shadow.bias = L.bias;
        d.shadow.normalBias = 0.05;
      }
    });
  });
  const fwd = new THREE.Vector3();
  cam.getWorldDirection(fwd);
  const fp = new THREE.Vector3(...shot.focus(t));
  fx.lens.focus = Math.max(0.3, fp.sub(cam.position).dot(fwd));
  fx.lens.cInf = shot.blur;
  const camV = new THREE.Vector3(...c.p);
  const armor = clamp((t - T_ARMOR) / 0.35);
  const glow = shot.name === 'hook' ? clamp((t - wordT('hook', 'never')) / 0.15) : shot.name === 'check3' ? 0.7 : (shot.name === 'final' && t > st('final') ? clamp((t - st('final')) / 0.4) * (1 - armor) : 0);
  let actors: Actor[] = [];
  if (shot.set === 'hangar') actors = shot.extra ? shot.extra(t) : hangarCast(t, shot.name);
  if (shot.set === 'hospital') {
    actors = PATIENTS.map((p, i) => ({spec: {seat: (BENCH_TOP - 0.025) / SU, sling: true, o: PAT[i], expr: (i === 3 ? 'worried' : i === 1 ? 'pained' : 'neutral') as Expr, seed: 20 + i, facing: -1 as const, mode: 'sit' as const, blink: blinkAt(t, i + 3), look: -0.5}, pos: [6 - 1.18, 0, p.z] as V3}));
  }
  const heartT = wordT('well', 'heart');
  return (
    <>
      {shot.set === 'hangar' ? (
        <>
          <HangarSet t={t} holes={1} holeSize={shot.name === 'check2' ? 0.25 : 0.16} />
          <MapBoard dotA={dotA(t)} armor={armor} glow={glow} t={t} key2={`${boardKey(t)}-${armor.toFixed(2)}-${glow.toFixed(2)}`} />
          <Dressing t={t} />
          {t >= T_SIT && !shot.extra ? (
            <mesh position={[CRATE[0], 0.16, CRATE[2]]} castShadow receiveShadow>
              <boxGeometry args={[0.8, 0.32, 0.6]} />
              <meshStandardMaterial color="#c48b52" roughness={0.9} />
            </mesh>
          ) : null}
        </>
      ) : null}
      {shot.set === 'sky' ? <SkySet t={t - shot.s} mode="battle" camZ={c.p[2]} /> : null}
      {shot.set === 'lost' ? <SkySet t={t - shot.s} mode="lost" camZ={c.p[2]} /> : null}
      {shot.set === 'hospital' ? <HospitalSet t={t} cam={c.p} heart={ease((t - heartT) / 0.35)} patients={false} /> : null}
      {actors.map((a, i) => <Card key={i} spec={a.spec} pos={a.pos} cam={camV} />)}
      <EffectComposer multisampling={4}>
        <primitive object={fx.ink} dispose={null} />
        <primitive object={fx.lens.pre} dispose={null} />
        <primitive object={fx.lens.main} dispose={null} />
        <primitive object={fx.bloom} dispose={null} />
        <primitive object={fx.tone} dispose={null} />
        <primitive object={fx.grade} dispose={null} />
      </EffectComposer>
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
      <ThreeCanvas width={1080} height={1920} shadows gl={{antialias: false, stencil: false, toneMappingExposure: 1.0}}>
        <Inner shot={shot} frame={frame} />
      </ThreeCanvas>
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
        fontFamily: 'PoppinsB', fontSize: 66, color: '#ffffff', WebkitTextStroke: '11px #141019', paintOrder: 'stroke fill',
        textShadow: '0 4px 10px rgba(10,6,20,0.45)', letterSpacing: -0.5, whiteSpace: 'nowrap'}}>
        {c.text}
      </div>
    </AbsoluteFill>
  );
};

export const Video: React.FC<{only?: string; noAudio?: boolean}> = ({only, noAudio}) => {
  const f = useCurrentFrame();
  const flash = f >= FLASH_AT && f < FLASH_AT + 4 ? [0.9, 0.65, 0.4, 0.15][f - FLASH_AT] : 0;
  return (
    <AbsoluteFill style={{background: '#1d1830'}}>
      <style>{`@font-face { font-family: 'PoppinsB'; src: url('${staticFile('Poppins-Bold.ttf')}'); }`}</style>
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
      <Captions />
      {noAudio ? null : <Audio src={staticFile('audio.wav')} />}
    </AbsoluteFill>
  );
};
export const _n = LINES.length;
