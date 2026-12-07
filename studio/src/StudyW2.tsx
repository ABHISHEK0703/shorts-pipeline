import React from 'react';
import {Box, Cyl, useCanvasTexture} from './three-parts';
import {baked, HangingBulb} from './world';
import {Model} from './assets';
const F = (n: string) => `models/furniture/${n}.glb`;

// Son's study corner for the fast-forward montage. Back wall z -1.6, desk front panel at z DESK.z + 0.35 (closed:
// it hides the legs of whoever sits behind it). `ff` 0..1 is montage progress: it drives day/night, the clock,
// the calendar, the book pile and the star chart.
export const DESK = {x: 0, z: -0.55, top: 0.7};
// open notebook at the back edge of the desk, right under the boy's hands (desk-local z -0.24)
export const BOOK = {x: 0.02, z: -0.24, w: 0.5, d: 0.22};
const PAGE_LINES = 7, PAGES = 3;
/** handwriting progress over the fast-forward: which page, which line, how far along it (0..1) */
export const writeState = (ff: number) => {
  const k = Math.min(0.9999, Math.max(0, ff)) * PAGES, page = Math.floor(k), f = (k - page) * PAGE_LINES;
  return {page, line: Math.floor(f), q: f - Math.floor(f)};
};
/** world x of the pencil tip on the right-hand page */
export const writeX = (ff: number) => { const w = writeState(ff); return DESK.x + BOOK.x - BOOK.w / 2 + BOOK.w * (590 + w.q * 410) / 1024; };
const NotebookPages: React.FC<{ff: number}> = ({ff}) => {
  const w = writeState(ff), key = `${w.page}:${w.line}:${Math.round(w.q * 40)}`;
  const tex = useCanvasTexture(1024, 448, (g) => {
    g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, 1024, 448);
    g.strokeStyle = '#a9c4e6'; g.lineWidth = 2;
    for (let i = 0; i < PAGE_LINES; i++) for (const x0 of [24, 536]) { g.beginPath(); g.moveTo(x0, 70 + i * 52); g.lineTo(x0 + 464, 70 + i * 52); g.stroke(); }
    g.strokeStyle = '#e58a8a'; g.beginPath(); g.moveTo(576, 30); g.lineTo(576, 430); g.stroke();
    g.fillStyle = '#c8c0b0'; g.fillRect(508, 0, 8, 448);
    // scribbled handwriting: loops along each line; left page full (previous page), right page grows with the pencil
    const scrib = (x0: number, y: number, len: number, seed: number) => {
      g.strokeStyle = '#1f2440'; g.lineWidth = 6.5; g.lineCap = 'round'; g.beginPath();
      let x = x0, n = 0; g.moveTo(x, y - 6);
      while (x < x0 + len) {
        const wl = 30 + rnd(seed + n) * 50;                                   // one "word"
        for (let a = 0; a < wl; a += 4) g.lineTo(x + a, y - 8 + Math.sin((a + seed * 7) * 0.55) * 9 * (0.6 + 0.4 * rnd(seed + n + a)));
        x += wl + 12; n++; g.moveTo(x, y - 6);
      }
      g.stroke();
    };
    if (w.page > 0) for (let i = 0; i < PAGE_LINES; i++) scrib(44, 70 + i * 52, 420 - (i === PAGE_LINES - 1 ? 180 : 0), (w.page - 1) * 13 + i);
    for (let i = 0; i <= w.line && i < PAGE_LINES; i++) scrib(590, 70 + i * 52, (i < w.line ? 1 : w.q) * 410, w.page * 13 + i);
  }, [key]);
  return <mesh position={[BOOK.x, DESK.top + 0.027, BOOK.z]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[BOOK.w, BOOK.d]} /><meshStandardMaterial map={tex} color="#cfc6b4" roughness={0.95} /></mesh>;
};
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const STUDY_SEAT: [number, number, number] = [0, 0, -0.95];
const BW = -1.6, H = 3.0;

export const StudySet: React.FC<{t: number; ff: number}> = ({t, ff}) => {
  const T = {planks: baked('planks', [2.2, 1.6]), plaster: baked('plaster', [2, 1]), wood: baked('wood', [2, 1])};
  const days = ff * 6;                                   // six day/night cycles across the montage
  const ph = days % 1;
  const night = ph > 0.55 ? Math.min(1, (ph - 0.55) / 0.08) * Math.min(1, (1 - ph) / 0.08) : 0;
  const week = 2 + Math.floor(ff * 6.99);
  const stars = Math.floor(ff * 9.5);
  const books = 2 + Math.floor(ff * 7);
  const wall = useCanvasTexture(128, 128, (g) => { g.fillStyle = '#bcd6e8'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,255,255,0.18)'; for (let y = 0; y < 128; y += 16) g.fillRect(0, y, 128, 6); }, [], [4, 2]);
  const floor = useCanvasTexture(256, 256, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#b98552' : '#c48f5b'; g.fillRect(0, i * 64, 256, 64); g.fillStyle = '#9c6c40'; g.fillRect(0, i * 64, 256, 3); } }, [], [4, 4]);
  const sky = useCanvasTexture(240, 200, (g) => {
    const day = 1 - night;
    g.fillStyle = `rgb(${Math.round(120 * day + 22 * night)},${Math.round(190 * day + 30 * night)},${Math.round(240 * day + 72 * night)})`; g.fillRect(0, 0, 240, 200);
    if (night > 0.5) {
      g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(170, 60, 26, 0, 7); g.fill(); g.fillStyle = `rgb(22,30,72)`; g.beginPath(); g.arc(182, 52, 24, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; for (const [x, y] of [[40, 40], [90, 80], [60, 130], [130, 30], [200, 140]]) g.fillRect(x, y, 4, 4);
    } else {
      const sx = 30 + (ph / 0.55) * 180; g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(sx, 70 - Math.sin((ph / 0.55) * Math.PI) * 30, 24, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(70, 150, 50, 18, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(180, 120, 40, 14, 0, 0, 7); g.fill();
    }
    g.fillStyle = '#7fbf7a'; g.beginPath(); g.moveTo(0, 200); g.lineTo(60, 160); g.lineTo(130, 185); g.lineTo(240, 150); g.lineTo(240, 200); g.fill();
  }, [Math.round(ph * 40), night > 0.5]);
  const cal = useCanvasTexture(240, 290, (g) => {
    g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, 240, 290); g.fillStyle = '#d9483b'; g.fillRect(0, 0, 240, 72);
    g.fillStyle = '#fff'; g.font = 'bold 42px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('WEEK', 120, 52);
    g.fillStyle = '#2f2a4a'; g.font = 'bold 160px Poppins, sans-serif'; g.fillText(String(week), 120, 250);
  }, [week]);
  const chart = useCanvasTexture(300, 220, (g) => {
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 300, 220); g.fillStyle = '#3f6fd1'; g.font = 'bold 34px Poppins, sans-serif'; g.textAlign = 'center'; g.fillText('HOMEWORK', 150, 40);
    for (let i = 0; i < 10; i++) {
      const x = 40 + (i % 5) * 55, y = 95 + Math.floor(i / 5) * 70;
      g.strokeStyle = '#c8c0b0'; g.lineWidth = 3; g.strokeRect(x - 22, y - 22, 44, 44);
      if (i < stars) { g.fillStyle = '#f2b81f'; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 9 : 20, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
    }
  }, [stars]);
  const lamp = night > 0.5 ? 1 : 0;
  const hand = t * 40;                                     // clock hands spin in fast-forward
  return (
    <group>
      {/* Ricks Clips interior: bare bulb over the desk + the desk lamp pool */}
      <hemisphereLight args={['#c9c0d8', '#3a2c24', 0.32 - 0.06 * night]} />
      <HangingBulb p={[0, 2.25, -0.35]} ceil={H} power={1.5 - 0.3 * night} color="#fff6ee" cone={false} />   {/* near-white so his black hair stays black */}
      <pointLight position={[0.55, 1.15, -0.5]} intensity={3.5 * lamp} distance={3} color="#ffd27a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]} receiveShadow><planeGeometry args={[7, 5]} /><meshStandardMaterial map={T.planks.map} normalMap={T.planks.normal} roughness={0.55} /></mesh>
      <mesh position={[0, H / 2, BW]} receiveShadow><planeGeometry args={[7, H]} /><meshStandardMaterial map={T.plaster.map} normalMap={T.plaster.normal} color="#34405a" roughness={0.9} /></mesh>
      <mesh position={[-3.5, H / 2, 0.8]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[5, H]} /><meshStandardMaterial map={wall} /></mesh>
      <mesh position={[3.5, H / 2, 0.8]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[5, H]} /><meshStandardMaterial map={wall} /></mesh>
      {/* window: day and night race past */}
      <group position={[-1.05, 1.95, BW + 0.02]}>
        <mesh><planeGeometry args={[1.1, 0.92]} /><meshBasicMaterial map={sky} toneMapped={false} /></mesh>
        <Box p={[0, 0, 0.03]} s={[1.18, 0.06, 0.06]} c="#f6f3ec" shadow={false} />
        <Box p={[0, 0, 0.03]} s={[0.06, 0.98, 0.06]} c="#f6f3ec" shadow={false} />
        <Box p={[0, 0.49, 0.03]} s={[1.22, 0.07, 0.07]} c="#f6f3ec" shadow={false} />
        <Box p={[0, -0.49, 0.06]} s={[1.3, 0.07, 0.14]} c="#f6f3ec" shadow={false} />
        <Box p={[-0.66, 0.05, 0.08]} s={[0.22, 1.05, 0.03]} c="#e57a5a" shadow={false} />
        <Box p={[0.66, 0.05, 0.08]} s={[0.22, 1.05, 0.03]} c="#e57a5a" shadow={false} />
      </group>
      {/* clock with spinning hands */}
      <group position={[0.15, 2.45, BW + 0.03]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.2, 0.2, 0.05, 32]} /><meshStandardMaterial color="#f6f3ec" /></mesh>
        <group rotation={[0, 0, -hand]}><Box p={[0, 0.07, 0.03]} s={[0.02, 0.15, 0.01]} c="#2f2a4a" shadow={false} /></group>
        <group rotation={[0, 0, -hand / 12]}><Box p={[0, 0.045, 0.035]} s={[0.03, 0.1, 0.01]} c="#d9483b" shadow={false} /></group>
      </group>
      {/* calendar + star chart */}
      <group position={[0.75, 1.95, BW + 0.02]}>
        <Box p={[0, 0, 0]} s={[0.5, 0.6, 0.02]} c="#2f2a4a" shadow={false} />
        <mesh position={[0, 0, 0.015]}><planeGeometry args={[0.46, 0.56]} /><meshStandardMaterial map={cal} /></mesh>
      </group>
      <group position={[1.6, 1.85, BW + 0.02]}>
        <Box p={[0, 0, 0]} s={[0.7, 0.52, 0.02]} c="#e8b93a" shadow={false} />
        <mesh position={[0, 0, 0.015]}><planeGeometry args={[0.66, 0.48]} /><meshStandardMaterial map={chart} /></mesh>
      </group>
      <Model url={F('pottedPlant')} p={[-2.6, 0, -1.2]} s={2.2} />
      <Model url={F('bookcaseOpen')} p={[2.6, 0, -1.4]} s={2.4} />
      <Model url={F('speaker')} p={[-1.9, 0, -1.3]} s={1.6} />
      {/* shelf with trophies */}
      <Box p={[-1.9, 1.35, BW + 0.12]} s={[0.9, 0.04, 0.24]} c="#8a5a3a" />
      {['#e8b93a', '#3f6fd1', '#d9483b'].map((c, i) => <Box key={c} p={[-2.2 + i * 0.3, 1.47, BW + 0.12]} s={[0.12, 0.2, 0.12]} c={c} />)}
      {/* chair back behind the son, desk in front (closed front panel) */}
      <Box p={[STUDY_SEAT[0], 0.95, STUDY_SEAT[2] - 0.28]} s={[0.55, 0.7, 0.05]} c="#3f7f74" />
      <group position={[DESK.x, 0, DESK.z]}>
        <mesh position={[0, DESK.top - 0.03, 0]} castShadow receiveShadow><boxGeometry args={[1.6, 0.06, 0.75]} /><meshStandardMaterial map={T.wood.map} normalMap={T.wood.normal} color="#d9a874" roughness={0.45} /></mesh>
        <mesh position={[0, (DESK.top - 0.06) / 2, 0.34]} castShadow receiveShadow><boxGeometry args={[1.6, DESK.top - 0.06, 0.04]} /><meshStandardMaterial map={T.wood.map} normalMap={T.wood.normal} color="#b9875a" roughness={0.5} /></mesh>
        <Box p={[-0.78, (DESK.top - 0.06) / 2, 0]} s={[0.04, DESK.top - 0.06, 0.72]} c="#a86b3f" />
        <Box p={[0.78, (DESK.top - 0.06) / 2, 0]} s={[0.04, DESK.top - 0.06, 0.72]} c="#a86b3f" />
        <Box p={[0.45, DESK.top * 0.55, 0.365]} s={[0.5, 0.2, 0.01]} c="#b97a4c" shadow={false} />
        <Box p={[0.45, DESK.top * 0.55, 0.375]} s={[0.12, 0.03, 0.02]} c="#e8c25a" shadow={false} />
        {/* lamp */}
        <Cyl p={[0.6, DESK.top + 0.02, -0.15]} r1={0.09} h={0.03} c="#2f2a4a" />
        <Box p={[0.6, DESK.top + 0.22, -0.15]} s={[0.025, 0.4, 0.025]} c="#2f2a4a" r={[0, 0, -0.25]} />
        <Cyl p={[0.5, DESK.top + 0.42, -0.12]} r1={0.05} r2={0.13} h={0.14} c={lamp ? '#ffe28a' : '#e8b93a'} />
        {/* growing pile of finished books */}
        {Array.from({length: books}, (_, i) => (
          <Box key={i} p={[-0.6 + (i % 2) * 0.02, DESK.top + 0.03 + i * 0.05, -0.12]} s={[0.3, 0.045, 0.22]} c={['#d9483b', '#3f6fd1', '#4f9a6a', '#e8b93a', '#8a5ac9'][i % 5]} r={[0, (i * 0.37) % 0.3 - 0.15, 0]} shadow={false} />
        ))}
        {/* open book */}
        <Box p={[BOOK.x, DESK.top + 0.013, BOOK.z]} s={[BOOK.w + 0.02, 0.022, BOOK.d + 0.02]} c="#3f6fd1" shadow={false} />
        <NotebookPages ff={ff} />
        <Cyl p={[0.28, DESK.top + 0.06, 0.15]} r1={0.04} h={0.12} c="#5d86c9" />
      </group>
    </group>
  );
};
