// Lab reel: test bed for the motion kit (train on rails, a shot with flash/tracer/impact) and the costume library
// (standing, seated, turned). Render stills of it whenever the kit or the characters change.
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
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
import {Pen, bodyFront, Outfit, Expr, faceFx, MouthK} from '../../lib/toon';
import {Box, Cyl, useCanvasTexture} from '../../three-parts';
import {FPS, TOTAL, clamp, easeIO, lerp} from '../../data';
import {COSTUMES, CostumeName} from '../../costumes';
import {makePath, Track, Train, Shot, Rifle, DirArrow, Dust} from '../../motion';
import {Model, M} from '../../assets';
import {SkyDome, Clouds, Mountains, TelegraphLine, Scatter} from '../../scenery';
import {HDRI, RailwayPBR, Gravel, BallastBed, Terrain, CanyonWall, Tufts, Mesa, SmokePlume} from '../../world';
import {N8AOPostPass} from 'n8ao';

type V3 = [number, number, number];
const rand = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const SU = 0.00216;
const K = 1.6;
type FX = {mouth?: MouthK | null; sweat?: boolean; tears?: boolean; vein?: boolean; lines?: boolean; arms?: 'belly' | 'hips' | 'cross' | 'shrug' | 'point'; shake?: number};
type CardSpec = {o: Outfit; expr: Expr; seed: number; facing?: -1 | 0 | 1; look?: number; mode?: 'stand' | 'sit'; seat?: number; fx?: FX; tilt?: number; headTilt?: number; blink?: boolean};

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
    mesh.castShadow = true;             // outdoors in sun the card casts a real ground shadow (his look)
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
  bodyFront(p, spec.o, {seat: spec.seat, mode: spec.mode ?? 'stand', expr: spec.expr, seed: spec.seed, facing: spec.facing ?? 0, look: spec.look ?? 0, light: Math.PI, tilt: spec.tilt ?? 0, headTilt: spec.headTilt ?? 0, blink: spec.blink ?? false});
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
    if (m.layers.mask === 1 << NOINK) return;
    const src = m.material as THREE.MeshStandardMaterial;
    if (!src || !src.isMeshStandardMaterial) return;
    let dst = converted.get(src);
    if (!dst) {
      dst = twoTone(new THREE.MeshLambertMaterial({color: src.color, map: src.map, vertexColors: src.vertexColors, transparent: src.transparent, opacity: src.opacity, side: src.side, depthWrite: src.depthWrite}));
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


// ---------------------------------------------------------------- scenes
const PATH = makePath([[-14, 0, 8], [-6, 0, 3], [0, 0, 0], [6, 0, -4], [14, 0, -7], [24, 0, -8]]);
// production railroad: track runs away from camera (-z) with a gentle bend, canyon wall on the right
const RPTS: V3[] = [[0.4, 0, 14], [0, 0, 4], [-0.6, 0, -20], [-4, 0, -60], [-14, 0, -110], [-30, 0, -170]];
const RPATH = makePath(RPTS);
const TK = 2.0;
const TRAIN_V = 9, TRAIN_HEAD0 = 42;      // loco front distance along RPATH at t=0; it comes TOWARD the camera
const nearRail = (x: number, z: number) => RPATH.dist(x, z) < 3.6;
const ModelTrain: React.FC<{head: number; t: number; cam: V3}> = ({head, t, cam}) => {
  const cars = [M.train('train-locomotive-a'), M.train('train-carriage-wood'), M.train('train-carriage-wood'), M.train('train-carriage-box')];
  const lens = [2.6, 2.7, 2.7, 2.7].map((l) => l * TK + 0.3);
  let off = 0;
  const nodes = cars.map((url, i) => {
    const c = RPATH.at(head + off + lens[i] / 2); off += lens[i];
    return <Model key={i} url={url} p={[c.p[0], 0.27, c.p[2]]} r={[0, c.yaw + Math.PI, 0]} s={TK} />;
  });
  const smoke = <SmokePlume t={t} cam={cam} emit={(age) => { const a = RPATH.at(head + 0.55 * TK + age * TRAIN_V * 0.9); return [a.p[0], 3.5, a.p[2]]; }} />;
  return <>{nodes}{smoke}</>;
};
const SCENES = [
  {name: 'train', s: 0, e: 1.6},
  {name: 'shot', s: 1.6, e: 3.4},
  {name: 'stand', s: 3.4, e: 4.2},
  {name: 'sit', s: 4.2, e: 5.0},
  {name: 'turn', s: 5.0, e: 99},
];
const CAST: CostumeName[] = ['doctor', 'schoolgirl', 'police', 'grandma', 'chef', 'office_woman', 'builder', 'scientist'];
const T_FIRE = 2.0, FLIGHT = 0.9;
const MUZZLE: V3 = [0.25, 1.38, 0.4], TARGET: V3 = [-0.5, 1.38, -7.5];

const Ground: React.FC<{c?: string}> = ({c = '#8cc46a'}) => (
  <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[120, 120]} /><meshStandardMaterial color={c} /></mesh>
    <mesh><sphereGeometry args={[150, 24, 16]} /><meshBasicMaterial color="#9fd0f0" side={THREE.BackSide} toneMapped={false} fog={false} /></mesh>
  </>
);
const Tree: React.FC<{p: V3; s?: number}> = ({p, s = 1}) => (
  <group position={p} scale={s}>
    <Cyl p={[0, 0.6, 0]} r1={0.12} h={1.2} c="#7a4e32" />
    <mesh position={[0, 1.6, 0]} castShadow><sphereGeometry args={[0.7, 16, 12]} /><meshStandardMaterial color="#4f9a5a" /></mesh>
    <mesh position={[0.35, 1.3, 0.2]} castShadow><sphereGeometry args={[0.45, 14, 10]} /><meshStandardMaterial color="#5fae66" /></mesh>
  </group>
);
const Target: React.FC<{p: V3; hit: boolean}> = ({p, hit}) => {
  const tex = useCanvasTexture(256, 256, (g) => {
    g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, 256, 256);
    for (const [r, c] of [[110, '#ffffff'], [85, '#d9302b'], [60, '#ffffff'], [35, '#d9302b']] as const) { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); }
    if (hit) { g.fillStyle = '#1c1722'; g.beginPath(); g.arc(128, 128, 9, 0, 7); g.fill(); g.strokeStyle = '#1c1722'; g.lineWidth = 3; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(k) * 26, 128 + Math.sin(k) * 26); g.stroke(); } }
  }, [hit]);
  return (
    <group position={p}>
      <Box p={[0, 0, -0.03]} s={[0.95, 0.95, 0.05]} c="#8a5a34" />
      <mesh position={[0, 0, 0.0]}><planeGeometry args={[0.85, 0.85]} /><meshStandardMaterial map={tex} /></mesh>
      <Box p={[0, -0.95, -0.03]} s={[0.08, 1.0, 0.08]} c="#7a4e32" />
    </group>
  );
};

type Cam = {p: V3; l: V3; f: number};
const camFor = (name: string, t: number): Cam => {
  if (name === 'train') {
    // rail-level hero: lens ~0.5 m above the sleepers beside the right rail, looking up the line at the oncoming train
    return {p: [0.05, 0.72 + t * 0.04, 4.2 - t * 0.5], l: [-0.6, 1.55, -40], f: 60};
  }
  if (name === 'shot') { const u = easeIO(clamp((t - 1.6) / 1.8)); return {p: [lerp(2.0, 1.7, u), 1.7, lerp(1.9, 1.6, u)], l: [-0.6, 1.15, -3.2], f: 58}; }   // over the shoulder, down-range
  return {p: [0, 1.3, 4.3], l: [0, 0.82, 0], f: 50};   // cast check: two at a time, head to feet
};

const Inner: React.FC<{name: string; frame: number}> = ({name, frame}) => {
  const {camera, scene, gl} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const t = frame / FPS;
  const L = LIGHTS.golden;
  const pbrMode = name === 'train';
  const fx = useMemo(() => ({
    ao: (() => { const a = new N8AOPostPass(scene, cam, 1080, 1920); a.configuration.aoRadius = 0.5; a.configuration.distanceFalloff = 0.4; a.configuration.intensity = 1.3; a.configuration.halfRes = true; a.configuration.aoSamples = 16; a.configuration.denoiseSamples = 8; return a; })(),
    aces: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
    ink: new InkPass(scene, cam),
    lens: new LensBlur({maxCoC: 24, nearScale: 1.2}),
    bloom: new BloomEffect({blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6}),
    tone: new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(GRADES.golden, GRADE_STRENGTH.golden),
  }), [scene, cam]);
  const c = camFor(name, t);
  const setCam = () => { cam.position.set(...c.p); cam.lookAt(...c.l); cam.fov = c.f; cam.near = 0.1; cam.far = 300; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.layers.enable(NOINK); };
  setCam();
  useLayoutEffect(setCam);
  TONE.uLitCol.value.set(1.55, 1.12, 0.78); TONE.uShadeCol.value.set(0.7, 0.6, 0.72); TONE.uShadeLift.value.set(...L.lift);
  TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = 0.12; TONE.uBounce.value.set(...LOOK.golden.bounce); TONE.uSat.value = 1.1;
  CHAR.uCharTint.value.set(1.0, 0.88, 0.76); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad; CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
  useLayoutEffect(() => {
    if (name !== 'train') { toonify(scene); noInkFallback(scene); }
    scene.fog = pbrMode ? new THREE.Fog('#b9d3ee', 90, 520) : new THREE.Fog(untone('#cfe6f2'), 30, 120);
    gl.shadowMap.type = pbrMode ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    scene.traverse((o) => {
      const d = o as THREE.DirectionalLight;
      if (d.isDirectionalLight) {
        d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
        const R = pbrMode ? 40 : 14; d.shadow.mapSize.set(4096, 4096); d.shadow.camera.left = -R; d.shadow.camera.right = R; d.shadow.camera.top = R; d.shadow.camera.bottom = -R; d.shadow.camera.far = 80; d.shadow.camera.updateProjectionMatrix();
        d.shadow.bias = L.bias; d.shadow.normalBias = 0.04;
      }
    });
  });
  const camV = new THREE.Vector3(...c.p);
  fx.lens.focus = name === 'train' ? Math.hypot(RPATH.at(15.5).p[0] - c.p[0], RPATH.at(15.5).p[2] - c.p[2]) : Math.hypot(c.l[0] - c.p[0], c.l[1] - c.p[1], c.l[2] - c.p[2]);
  fx.lens.cInf = pbrMode ? 2.0 : 4;
  const lit = (
    <>
      {pbrMode ? <hemisphereLight args={['#bcd8ff', '#c9875a', 0.9]} /> : <hemisphereLight args={['#fff0dc', '#7a9a6a', 1.3]} />}
      {pbrMode ? null : <ambientLight intensity={0.25} color="#b8a0d8" />}
      <directionalLight position={pbrMode ? [-24, 48, 34] : [-12, 16, 10]} intensity={pbrMode ? 3.4 : 4} color={pbrMode ? '#ffd9a8' : '#ffb06a'} />
    </>
  );
  let world: React.ReactNode = null;
  if (name === 'train') {
    const head = TRAIN_HEAD0 - t * TRAIN_V;
    world = (
      <>
        <HDRI name="sky" intensity={0.9} />
        <SkyDome top="#1f5fd0" horizon="#a8cbf0" sunDir={[-0.6, 0.5, -0.3]} sun="#ffffff" />
        <Clouds cam={c.p} t={t} n={14} seed={4} wispy />
        <Mesa p={[-70, 0, -210]} r={34} h={42} seed={1} />
        <Mesa p={[-20, 0, -250]} r={26} h={55} seed={4} ry={1} />
        <Mesa p={[-130, 0, -170]} r={40} h={30} seed={7} ry={2} />
        <Mesa p={[40, 0, -260]} r={30} h={48} seed={9} />
        <Terrain kind="sand" flat={(x, z) => (nearRail(x, z) ? 0 : 1)} hills={3} />
        <BallastBed path={RPATH} s0={0} s1={170} width={2.4} height={0.21} />
        <Gravel path={RPATH} s0={0} s1={40} width={2.3} perMetre={5200} />
        <Gravel path={RPATH} s0={40} s1={90} width={2.3} perMetre={900} seed={11} />
        <RailwayPBR path={RPATH} s0={0} s1={170} gauge={1.5} />
        <CanyonWall from={[7.5, 0, 16]} to={[3, 0, -70]} height={46} depth={7} seed={2} />
        <CanyonWall from={[3, 0, -70]} to={[-10, 0, -150]} height={52} depth={8} seed={5} />
        <TelegraphLine pts={RPTS} offset={-4.5} every={14} />
        <Tufts n={900} area={[-30, 1.5, -120, 14]} avoid={nearRail} dry />
        <Scatter items={[{url: M.prop('rock_large'), fit: 1.3, w: 2, tint: '#c47a4e'}, {url: M.prop('rock_tall'), fit: 2.4, w: 1, tint: '#b8603c'}, {url: M.prop('cactus'), fit: 1.9, w: 1.4, tint: '#5f8a48'}, {url: M.prop('rock_small'), fit: 0.45, w: 3, tint: '#a8704a'}]} n={60} area={[-40, 6, -130, 14]} avoid={nearRail} />
        <ModelTrain head={head} t={t} cam={c.p} />
      </>
    );
  }
  if (name === 'shot') {
    const hit = t >= T_FIRE + FLIGHT;
    const recoil = clamp(1 - (t - T_FIRE) / 0.25) * (t >= T_FIRE ? 1 : 0);
    const yaw = Math.atan2(TARGET[0] - MUZZLE[0], TARGET[2] - MUZZLE[2]);
    world = (
      <>
        <Ground c="#c9b48a" />
        <Box p={[0, 1.0, -9.5]} s={[14, 2, 0.3]} c="#b5654a" />
        <Rifle p={[MUZZLE[0] - Math.sin(yaw) * 1.05, MUZZLE[1] - 0.07, MUZZLE[2] - Math.cos(yaw) * 1.05]} yaw={yaw} recoil={recoil} />
        <Box p={[MUZZLE[0] - Math.sin(yaw) * 0.75, 0.62, MUZZLE[2] - Math.cos(yaw) * 0.75]} s={[0.6, 1.24, 0.5]} c="#7a4e32" />
        <Target p={TARGET} hit={hit} />
        <Shot from={MUZZLE} to={TARGET} t={t} t0={T_FIRE} dur={FLIGHT} cam={c.p} showPath={t < T_FIRE} />
      </>
    );
  }
  let actors: {spec: CardSpec; pos: V3}[] = [];
  if (name === 'train') {
    // the worker stands on the sleepers between the rails, mid-ground, looking back at camera (his "single rail" shot)
    const w = RPATH.at(15.5);
    actors = [{spec: {o: COSTUMES.rail_worker, expr: 'smug', seed: 21, facing: 1, look: 0.5, fx: {arms: 'hips'}}, pos: [w.p[0] - 0.45, 0.27, w.p[2]]}];
    // never blur a character: keep the worker inside the sharp zone
    const dw = Math.hypot(w.p[0] - 0.45 - c.p[0], w.p[2] - c.p[2]);
    fx.lens.setSharp(Math.max(0.3, dw - 0.6), dw + 0.6);
  }
  if (name === 'stand' || name === 'sit' || name === 'turn') {
    const sit = name === 'sit';
    actors = CAST.map((k, i) => ({spec: {o: COSTUMES[k], expr: (['smile', 'smug', 'stern', 'smile_closed', 'grin', 'neutral', 'unbothered', 'worried'] as Expr[])[i], seed: 3 + i * 4,
      facing: name === 'turn' ? (i % 2 ? 1 : -1) : 0, look: name === 'turn' ? (i % 2 ? 0.8 : -0.8) : 0, mode: sit ? 'sit' : 'stand', seat: sit ? (0.45 - 0.025) / SU : undefined,
      fx: {arms: name === 'turn' && i % 3 === 0 ? 'point' : undefined}}, pos: [i % 2 ? 0.7 : -0.7, 0, 0] as V3})).filter((_, i) => Math.floor(i / 2) === Math.min(3, Math.floor((t - (name === 'stand' ? 3.4 : name === 'sit' ? 4.2 : 5.0)) / 0.2)));
    world = (
      <>
        <Ground c="#d9c7a6" />
        <Box p={[0, 1.5, -6.2]} s={[14, 3, 0.2]} c="#ecd9bd" />
        {sit ? <Box p={[0, 0.22, -0.45]} s={[2.6, 0.44, 0.5]} c="#7a4e32" /> : null}
      </>
    );
  }
  return (
    <>
      {lit}
      {world}
      {actors.map((a, i) => <Card key={i} spec={a.spec} pos={a.pos} cam={camV} />)}
      {actors.map((a, i) => <Contact key={`c${i}`} p={a.pos} w={a.spec.o.build === 'kid' ? 0.48 : 0.62} />)}
      {pbrMode ? (
        <EffectComposer multisampling={4}>
          <primitive object={fx.ao} dispose={null} />
          <primitive object={fx.lens.pre} dispose={null} />
          <primitive object={fx.lens.main} dispose={null} />
          <primitive object={fx.bloom} dispose={null} />
          <primitive object={fx.aces} dispose={null} />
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

const View: React.FC<{name: string; from: number}> = ({name, from}) => {
  const frame = useCurrentFrame() + from;
  return (
    <AbsoluteFill>
      <ThreeCanvas width={1080} height={1920} shadows="soft" gl={{antialias: false, stencil: false, toneMappingExposure: 1.0}}>
        <Inner name={name} frame={frame} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

export const Video: React.FC<{only?: string; noAudio?: boolean}> = () => (
  <AbsoluteFill style={{background: '#1d1830'}}>
    {SCENES.map((s) => {
      const from = Math.round(s.s * FPS), to = Math.min(Math.round(TOTAL * FPS), Math.round(s.e * FPS));
      return <Sequence key={s.name} from={from} durationInFrames={Math.max(1, to - from)} layout="none"><View name={s.name} from={from} /></Sequence>;
    })}
  </AbsoluteFill>
);
export const KICKS: {t: number; amp: number}[] = [];
