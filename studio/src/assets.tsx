// Real 3D models (CC0 Kenney / Quaternius packs, see public/models/*/LICENSE|NOTICE) for production sets.
// Remotion waits for every model to load before rendering a frame (delayRender), so nothing pops in.
import React, {useMemo, useState, useLayoutEffect} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {continueRender, delayRender, staticFile} from 'remotion';
import {useThree} from '@react-three/fiber';

type V3 = [number, number, number];
const cache = new Map<string, Promise<THREE.Group>>();
const done = new Map<string, THREE.Group>();
const load = (url: string) => {
  if (!cache.has(url)) {
    cache.set(url, new Promise((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(staticFile(url), (g) => {
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = true; m.receiveShadow = true;
          // unlit packs (KHR_materials_unlit) -> lit standard material so they take our light, shadows and toon ramp
          if ((m.material as THREE.Material).type === 'MeshBasicMaterial') {
            const bm = m.material as THREE.MeshBasicMaterial;
            m.material = new THREE.MeshStandardMaterial({color: bm.color, map: bm.map, vertexColors: bm.vertexColors, transparent: bm.transparent, alphaTest: bm.alphaTest});
          }
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats as THREE.MeshStandardMaterial[]) {
            if (mat.map) { mat.map.colorSpace = THREE.SRGBColorSpace; mat.map.anisotropy = 8; mat.map.magFilter = THREE.NearestFilter; }
            mat.metalness = 0; mat.roughness = 0.85;
          }
        }
      });
      done.set(url, g.scene); res(g.scene);
    }, undefined, rej)));
  }
  return cache.get(url)!;
};

// every model/texture holds the frame with its own handle; when it is ready its handle joins `ready`, and one
// batched redraw (advance) runs before all ready handles are released. Nothing can get stuck on a shared counter.
const ready: number[] = [];
let advanceFn: ((t: number) => void) | null = null;
let scheduled = false;
export const markReady = (h: number | null) => {
  if (h === null) return;
  ready.push(h);
  if (scheduled) return; scheduled = true;
  setTimeout(() => {
    scheduled = false;
    if (advanceFn) advanceFn(performance.now());
    while (ready.length) continueRender(ready.pop()!);
  }, 30);
};

const texCache2 = new Map<string, {t: THREE.Texture; p: Promise<void>}>();
/** baked texture from public/ (e.g. 'tex/strata_albedo.png'); the frame is held until it has loaded */
export const loadTex = (url: string, srgb: boolean, rep: [number, number] = [1, 1]) => {
  const key = url + '|' + rep.join(',');
  if (!texCache2.has(key)) {
    const h = delayRender('tex ' + url, {timeoutInMilliseconds: 200000});
    let done2: () => void = () => {};
    const p = new Promise<void>((r) => (done2 = r));
    const t = new THREE.TextureLoader().load(staticFile(url), () => { done2(); markReady(h); }, undefined, (e) => { console.error('tex', url, e); done2(); markReady(h); });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.repeat.set(...rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texCache2.set(key, {t, p});
  }
  return texCache2.get(key)!.t;
};
/** keep the redraw hook current from inside any canvas component */
export const useRedrawHook = () => { const a = useThree((st) => st.advance); advanceFn = a; };

/** load a .glb from public/ (path like 'models/trains/train-locomotive-a.glb') and return a fresh clone */
export const useModel = (url: string) => {
  const [scene, setScene] = useState<THREE.Group | null>(done.get(url) ?? null);
  const advance = useThree((st) => st.advance);
  advanceFn = advance;
  const obj = useMemo(() => (scene ? scene.clone(true) : null), [scene]);
  // hold created on the COMMITTED instance (never during a render React may discard), released on ready or unmount
  useLayoutEffect(() => {
    if (scene) return;
    const h = delayRender('model ' + url, {timeoutInMilliseconds: 200000});
    let live = true;
    load(url).then((g) => { if (live) setScene(g); markReady(h); }).catch((e) => { console.error(e); markReady(h); });
    return () => { live = false; };
  }, [url, scene]);
  return obj;
};

/** place a model; `fit` scales it so its height is `fit` metres (models come in game units) */
export const Model: React.FC<{url: string; p?: V3; r?: V3; s?: number; fit?: number; tint?: string}> = ({url, p = [0, 0, 0], r = [0, 0, 0], s = 1, fit, tint}) => {
  const obj = useModel(url);
  const k = useMemo(() => {
    if (!obj || !fit) return s;
    const b = new THREE.Box3().setFromObject(obj), sz = new THREE.Vector3(); b.getSize(sz);
    return (fit / Math.max(0.001, sz.y)) * s;
  }, [obj, fit, s]);
  useMemo(() => {
    if (!obj || !tint) return;
    obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const mt = (m.material as THREE.MeshStandardMaterial).clone(); mt.color.set(tint); m.material = mt; } });
  }, [obj, tint]);
  if (!obj) return null;
  return <primitive object={obj} position={p} rotation={r} scale={k} />;
};

export const M = {
  train: (n: string) => `models/trains/${n}.glb`,
  prop: (n: string) => `models/props/${n}.glb`,
};
