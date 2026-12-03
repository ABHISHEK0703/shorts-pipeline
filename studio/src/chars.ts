// Ricks-style flat cartoon characters drawn to a canvas: big white round head, thick dark outline,
// dot eyes + heavy brows, tall bean body in a costume, thin stick legs and arms, tiny round hands.
export const CW = 1024;
export const CH = 1280;
export const PX_PER_UNIT = 580; // canvas px per world unit
const OUT = '#1c1722';
const OW = 13;
const SKIN = '#fbfaf6';

export type Kind = 'wald' | 'officer' | 'mech1' | 'mech2' | 'mech3' | 'patient0' | 'patient1' | 'patient2' | 'patient3' | 'patient4';
export type Expr = 'neutral' | 'calm' | 'smug' | 'laugh' | 'scoff' | 'shock' | 'grin' | 'worried';
export type Pose = 'idle' | 'point' | 'hips' | 'cross' | 'belly' | 'sling' | 'shrug';
export type CharState = {
  t: number;
  expr: Expr;
  pose: Pose;
  mouth: string; // X A B C D E F G
  blink: boolean;
  look: number; // -1..1 eye direction
  sit?: boolean;
  point?: number; // 0..1 arm raise
  sweat?: boolean;
  tears?: boolean;
};

type Spec = {body: string; trim?: string; hat?: string; hair?: string; glasses?: boolean; mustache?: boolean; width?: number; height?: number};
const SPECS: Record<Kind, Spec> = {
  wald: {body: '#6b4f3c', hair: '#3a2a22', glasses: true},
  officer: {body: '#c9a36a', hat: 'officer', mustache: true, width: 1.08},
  mech1: {body: '#4f74b8', hat: 'cap_red'},
  mech2: {body: '#5b7fc4', hat: 'cap_yellow', mustache: true},
  mech3: {body: '#4669aa', hair: '#2b2028'},
  patient0: {body: '#e98a4a', hair: '#4a3328'},
  patient1: {body: '#e57aa0', hair: '#d9a441'},
  patient2: {body: '#5d8fe0', hair: '#2e2433'},
  patient3: {body: '#e6c04a', hair: '#8a4b2e'},
  patient4: {body: '#9a78d6', hair: '#5a3f2a'},
};

const stroke = (ctx: CanvasRenderingContext2D, w = OW, c = OUT) => {
  ctx.lineWidth = w;
  ctx.strokeStyle = c;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
};
const fillStroke = (ctx: CanvasRenderingContext2D, fill: string, w = OW) => {
  ctx.fillStyle = fill;
  ctx.fill();
  stroke(ctx, w);
};
const circle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
};
const ellipse = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) => {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
};
const rrect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * k));
  const b = Math.min(255, Math.round((n & 255) * k));
  return `rgb(${r},${g},${b})`;
};

const limb = (ctx: CanvasRenderingContext2D, pts: [number, number][], w = 15) => {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  stroke(ctx, w);
};
const hand = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
  circle(ctx, x, y, 19);
  fillStroke(ctx, SKIN, 9);
};

export function drawCharacter(ctx: CanvasRenderingContext2D, kind: Kind, st: CharState) {
  const sp = SPECS[kind];
  ctx.clearRect(0, 0, CW, CH);
  ctx.save();
  const cx = CW / 2;
  const footY = CH - 40;
  const laugh = st.expr === 'laugh';
  const bob = laugh ? Math.abs(Math.sin(st.t * 14)) * 14 : Math.sin(st.t * 2.2) * 3; // breathing / laughing bounce
  const sit = !!st.sit;
  const bw = 250 * (sp.width ?? 1);
  const bh = 390;
  const hipY = sit ? footY - 250 : footY - 315;
  const bodyBottom = hipY + 25;
  const bodyTop = bodyBottom - bh + bob * 0.5;
  const tilt = laugh ? (-0.12 + Math.sin(st.t * 14) * 0.05) : st.expr === 'scoff' ? -0.07 : 0;

  // ---- legs (thin dark sticks) + small feet
  if (sit) {
    limb(ctx, [[cx - 55, hipY], [cx - 120, hipY + 10], [cx - 125, footY - 8]]);
    limb(ctx, [[cx + 55, hipY], [cx + 0, hipY + 10], [cx + 5, footY - 8]]);
    ellipse(ctx, cx - 140, footY - 6, 34, 14); ctx.fillStyle = OUT; ctx.fill();
    ellipse(ctx, cx - 10, footY - 6, 34, 14); ctx.fill();
  } else {
    const sw = laugh ? Math.sin(st.t * 14) * 6 : 0;
    limb(ctx, [[cx - 50, hipY], [cx - 58 + sw, footY - 10]]);
    limb(ctx, [[cx + 50, hipY], [cx + 58 + sw, footY - 10]]);
    ellipse(ctx, cx - 72 + sw, footY - 6, 36, 15); ctx.fillStyle = OUT; ctx.fill();
    ellipse(ctx, cx + 72 + sw, footY - 6, 36, 15); ctx.fill();
  }

  // ---- body
  ctx.save();
  ctx.translate(cx, bodyBottom);
  ctx.rotate(tilt * 0.35);
  ctx.translate(-cx, -bodyBottom);
  // arms behind body for some poses
  const shoulderY = bodyTop + 95;
  const L: [number, number] = [cx - bw / 2 + 18, shoulderY];
  const R: [number, number] = [cx + bw / 2 - 18, shoulderY];
  rrect(ctx, cx - bw / 2, bodyTop, bw, bh, [bw * 0.42, bw * 0.42, bw * 0.3, bw * 0.3]);
  const g = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
  g.addColorStop(0, shade(sp.body, 1.12));
  g.addColorStop(0.55, sp.body);
  g.addColorStop(1, shade(sp.body, 0.82));
  ctx.fillStyle = g;
  ctx.fill();
  stroke(ctx);
  costume(ctx, kind, cx, bodyTop, bodyBottom, bw);
  arms(ctx, st, cx, bodyTop, L, R, bw);
  ctx.restore();

  // ---- head
  const r = 150;
  const hx = cx + tilt * 120;
  const hy = bodyTop - r + 40 + bob * 0.3;
  ctx.save();
  ctx.translate(hx, hy + r * 0.7);
  ctx.rotate(tilt);
  ctx.translate(-hx, -(hy + r * 0.7));
  if (sp.hair) hairBack(ctx, hx, hy, r, sp.hair);
  circle(ctx, hx, hy, r);
  const hg = ctx.createRadialGradient(hx - r * 0.35, hy - r * 0.35, r * 0.2, hx, hy, r * 1.05);
  hg.addColorStop(0, '#ffffff');
  hg.addColorStop(0.7, SKIN);
  hg.addColorStop(1, '#e9e5de');
  ctx.fillStyle = hg;
  ctx.fill();
  stroke(ctx);
  face(ctx, sp, st, hx, hy, r);
  if (sp.hair) hairTop(ctx, hx, hy, r, sp.hair);
  if (sp.hat) hat(ctx, sp.hat, hx, hy, r);
  ctx.restore();
  ctx.restore();
}

function costume(ctx: CanvasRenderingContext2D, kind: Kind, cx: number, top: number, bot: number, bw: number) {
  if (kind === 'wald') {
    // shirt V, tie, lapels, buttons
    ctx.beginPath();
    ctx.moveTo(cx - 60, top + 8); ctx.lineTo(cx, top + 120); ctx.lineTo(cx + 60, top + 8); ctx.closePath();
    fillStroke(ctx, '#f4efe4', 9);
    ctx.beginPath();
    ctx.moveTo(cx - 14, top + 30); ctx.lineTo(cx + 14, top + 30); ctx.lineTo(cx + 20, top + 120); ctx.lineTo(cx, top + 145); ctx.lineTo(cx - 20, top + 120); ctx.closePath();
    fillStroke(ctx, '#b8433b', 8);
    ctx.beginPath(); ctx.moveTo(cx - 75, top + 20); ctx.lineTo(cx - 8, top + 160); stroke(ctx, 9);
    ctx.beginPath(); ctx.moveTo(cx + 75, top + 20); ctx.lineTo(cx + 8, top + 160); stroke(ctx, 9);
    for (const y of [top + 200, top + 260]) { circle(ctx, cx, y, 9); ctx.fillStyle = OUT; ctx.fill(); }
    // pocket square
    rrect(ctx, cx + 55, top + 150, 50, 12, 3); fillStroke(ctx, '#f4efe4', 6);
  } else if (kind === 'officer') {
    // collar, centre line, buttons, belt, medals, epaulettes
    ctx.beginPath(); ctx.moveTo(cx - 55, top + 10); ctx.lineTo(cx, top + 70); ctx.lineTo(cx + 55, top + 10); stroke(ctx, 9);
    ctx.beginPath(); ctx.moveTo(cx, top + 70); ctx.lineTo(cx, bot - 70); stroke(ctx, 7);
    for (let i = 0; i < 4; i++) { circle(ctx, cx + 22, top + 110 + i * 55, 9); fillStroke(ctx, '#e8c25a', 5); }
    rrect(ctx, cx - bw / 2 + 4, bot - 95, bw - 8, 30, 6); fillStroke(ctx, '#5a3a28', 8);
    rrect(ctx, cx - 22, bot - 100, 44, 40, 6); fillStroke(ctx, '#e8c25a', 7);
    ['#d94b3d', '#3f6fd1', '#e8c25a', '#ffffff'].forEach((c, i) => { rrect(ctx, cx - 95 + i * 24, top + 95, 22, 24, 3); fillStroke(ctx, c, 5); });
    for (const s of [-1, 1]) { rrect(ctx, cx + s * (bw / 2 - 40) - 34, top + 22, 68, 22, 8); fillStroke(ctx, '#8a6a4a', 7); }
    // pockets
    for (const s of [-1, 1]) { rrect(ctx, cx + s * 70 - 30, top + 150, 60, 50, 8); stroke(ctx, 6); }
  } else if (kind.startsWith('mech')) {
    // overalls: bib, straps, pocket, wrench
    rrect(ctx, cx - 70, top + 70, 140, 120, 16); fillStroke(ctx, shade(SPECS[kind].body, 0.88), 8);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * 60, top + 75); ctx.lineTo(cx + s * 90, top + 10); stroke(ctx, 10); circle(ctx, cx + s * 58, top + 82, 9); fillStroke(ctx, '#e8c25a', 5); }
    ctx.beginPath(); ctx.moveTo(cx - 100, top + 20); ctx.quadraticCurveTo(cx, top + 50, cx + 100, top + 20); stroke(ctx, 8);
    rrect(ctx, cx - 30, top + 100, 60, 40, 6); stroke(ctx, 6);
    // grease smudge
    ellipse(ctx, cx + 60, top + 250, 22, 12); ctx.fillStyle = 'rgba(40,30,50,0.35)'; ctx.fill();
  } else if (kind.startsWith('patient')) {
    ctx.beginPath(); ctx.moveTo(cx - 60, top + 15); ctx.quadraticCurveTo(cx, top + 60, cx + 60, top + 15); stroke(ctx, 9);
  }
}

function arms(ctx: CanvasRenderingContext2D, st: CharState, cx: number, top: number, L: [number, number], R: [number, number], bw: number) {
  const t = st.t;
  switch (st.pose) {
    case 'point': {
      const a = st.point ?? 1;
      const hx = cx + bw / 2 + 60 + 70 * a, hy = top + 300 - 300 * a;
      limb(ctx, [R, [cx + bw / 2 + 40 + 20 * a, top + 220 - 140 * a], [hx, hy]]);
      hand(ctx, hx, hy);
      limb(ctx, [L, [cx - bw / 2 - 30, top + 200], [cx - bw / 2 - 18, top + 300]]);
      hand(ctx, cx - bw / 2 - 18, top + 300);
      break;
    }
    case 'hips': {
      for (const s of [-1, 1]) {
        const sh = s < 0 ? L : R;
        limb(ctx, [sh, [cx + s * (bw / 2 + 60), top + 200], [cx + s * (bw / 2 - 10), top + 290]]);
        hand(ctx, cx + s * (bw / 2 - 10), top + 290);
      }
      break;
    }
    case 'cross': {
      limb(ctx, [L, [cx - bw / 2 - 20, top + 190], [cx + 70, top + 205]], 17);
      limb(ctx, [R, [cx + bw / 2 + 20, top + 205], [cx - 70, top + 225]], 17);
      hand(ctx, cx + 72, top + 205);
      hand(ctx, cx - 72, top + 225);
      break;
    }
    case 'belly': {
      const s = Math.sin(t * 14) * 8;
      for (const k of [-1, 1]) {
        const sh = k < 0 ? L : R;
        limb(ctx, [sh, [cx + k * (bw / 2 + 50), top + 210 + s], [cx + k * 55, top + 270 + s]]);
        hand(ctx, cx + k * 55, top + 270 + s);
      }
      break;
    }
    case 'shrug': {
      for (const k of [-1, 1]) {
        const sh = k < 0 ? L : R;
        limb(ctx, [sh, [cx + k * (bw / 2 + 70), top + 170], [cx + k * (bw / 2 + 110), top + 80]]);
        hand(ctx, cx + k * (bw / 2 + 110), top + 80);
      }
      break;
    }
    case 'sling': {
      limb(ctx, [L, [cx - bw / 2 - 25, top + 200], [cx - bw / 2 - 12, top + 300]]);
      hand(ctx, cx - bw / 2 - 12, top + 300);
      // white sling + cast across the chest
      ctx.beginPath(); ctx.moveTo(cx + bw / 2 - 30, top + 25); ctx.lineTo(cx - 70, top + 200); ctx.lineTo(cx + bw / 2 - 10, top + 210); ctx.closePath();
      fillStroke(ctx, '#f6f3ec', 9);
      rrect(ctx, cx - 40, top + 160, bw / 2 + 30, 56, 26); fillStroke(ctx, '#ffffff', 9);
      ctx.beginPath(); ctx.moveTo(cx + 10, top + 165); ctx.lineTo(cx + 10, top + 212); stroke(ctx, 5, '#c9c4ba');
      ctx.beginPath(); ctx.moveTo(cx + 50, top + 165); ctx.lineTo(cx + 50, top + 212); stroke(ctx, 5, '#c9c4ba');
      break;
    }
    default: {
      const sw = Math.sin(t * 2.2) * 4;
      for (const k of [-1, 1]) {
        const sh = k < 0 ? L : R;
        limb(ctx, [sh, [cx + k * (bw / 2 + 28), top + 200], [cx + k * (bw / 2 + 14), top + 300 + sw]]);
        hand(ctx, cx + k * (bw / 2 + 14), top + 300 + sw);
      }
    }
  }
}

function hairBack(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  circle(ctx, x, y - 18, r + 6);
  ctx.fillStyle = c;
  ctx.fill();
  stroke(ctx);
}
function hairTop(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  // side-parted cap of hair over the top of the head
  ctx.beginPath();
  ctx.moveTo(x - r - 4, y - 10);
  ctx.bezierCurveTo(x - r - 6, y - r - 40, x + r + 6, y - r - 40, x + r + 4, y - 14);
  ctx.bezierCurveTo(x + r * 0.6, y - r * 0.55, x + r * 0.1, y - r * 0.75, x - r * 0.25, y - r * 0.5);
  ctx.bezierCurveTo(x - r * 0.55, y - r * 0.35, x - r * 0.8, y - r * 0.3, x - r - 4, y - 10);
  ctx.closePath();
  ctx.fillStyle = c;
  ctx.fill();
  stroke(ctx);
  // highlight strand
  ctx.beginPath(); ctx.moveTo(x - r * 0.3, y - r * 0.85); ctx.quadraticCurveTo(x + r * 0.2, y - r * 1.05, x + r * 0.6, y - r * 0.75); stroke(ctx, 7, shade(c, 1.6));
}

function hat(ctx: CanvasRenderingContext2D, h: string, x: number, y: number, r: number) {
  if (h === 'officer') {
    ctx.beginPath();
    ctx.moveTo(x - r - 18, y - r * 0.45);
    ctx.bezierCurveTo(x - r - 40, y - r * 1.55, x + r + 40, y - r * 1.6, x + r + 18, y - r * 0.5);
    ctx.closePath();
    fillStroke(ctx, '#7a5c3e');
    rrect(ctx, x - r - 14, y - r * 0.62, 2 * r + 28, 46, 14); fillStroke(ctx, '#3e2a1f');
    ctx.beginPath();
    ctx.ellipse(x + 20, y - r * 0.42, r * 0.95, 30, 0, 0, Math.PI);
    fillStroke(ctx, '#211a24', 10);
    circle(ctx, x, y - r * 0.92, 26); fillStroke(ctx, '#e8c25a', 9);
    circle(ctx, x, y - r * 0.92, 10); ctx.fillStyle = '#b8862f'; ctx.fill();
  } else if (h.startsWith('cap')) {
    const c = h === 'cap_red' ? '#d9483b' : '#e8b93a';
    ctx.beginPath();
    ctx.moveTo(x - r - 6, y - r * 0.35);
    ctx.bezierCurveTo(x - r, y - r * 1.45, x + r, y - r * 1.45, x + r + 6, y - r * 0.35);
    ctx.closePath();
    fillStroke(ctx, c);
    ctx.beginPath(); ctx.ellipse(x + r * 0.5, y - r * 0.36, r * 0.75, 24, 0, 0, Math.PI); fillStroke(ctx, shade(c, 0.75), 10);
    circle(ctx, x, y - r * 1.07, 12); fillStroke(ctx, shade(c, 0.8), 6);
  }
}

function face(ctx: CanvasRenderingContext2D, sp: Spec, st: CharState, x: number, y: number, r: number) {
  const ex = x + st.look * 18;
  const ey = y - 5;
  const gap = 52;
  ctx.fillStyle = OUT;
  const brow = (dx: number, y1: number, y2: number, w = 15) => {
    ctx.beginPath(); ctx.moveTo(ex + dx - 30, y1); ctx.lineTo(ex + dx + 30, y2); stroke(ctx, w);
  };
  switch (st.expr) {
    case 'laugh':
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(ex + s * gap - 26, ey + 6); ctx.quadraticCurveTo(ex + s * gap, ey - 30, ex + s * gap + 26, ey + 6); stroke(ctx, 14);
      }
      brow(-gap, ey - 58, ey - 62); brow(gap, ey - 62, ey - 58);
      break;
    case 'shock':
      for (const s of [-1, 1]) {
        circle(ctx, ex + s * gap, ey - 4, 34); fillStroke(ctx, '#ffffff', 11);
        circle(ctx, ex + s * gap + st.look * 6, ey - 2, 12); ctx.fillStyle = OUT; ctx.fill();
      }
      brow(-gap, ey - 70, ey - 80); brow(gap, ey - 80, ey - 70);
      break;
    case 'calm':
    case 'smug': {
      // half-lidded, unbothered
      for (const s of [-1, 1]) {
        if (st.blink) { ctx.beginPath(); ctx.moveTo(ex + s * gap - 18, ey); ctx.lineTo(ex + s * gap + 18, ey); stroke(ctx, 11); continue; }
        ctx.save();
        ctx.beginPath(); ctx.rect(ex + s * gap - 30, ey - 4, 60, 40); ctx.clip();
        circle(ctx, ex + s * gap, ey + 2, 17); ctx.fillStyle = OUT; ctx.fill();
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(ex + s * gap - 26, ey - 4); ctx.lineTo(ex + s * gap + 26, ey - 4); stroke(ctx, 10);
      }
      brow(-gap, ey - 40, ey - 42, 13); brow(gap, ey - 42, ey - 40, 13);
      break;
    }
    case 'scoff':
      for (const s of [-1, 1]) {
        if (st.blink) { ctx.beginPath(); ctx.moveTo(ex + s * gap - 18, ey); ctx.lineTo(ex + s * gap + 18, ey); stroke(ctx, 11); continue; }
        circle(ctx, ex + s * gap, ey, 15); ctx.fillStyle = OUT; ctx.fill();
      }
      brow(-gap, ey - 38, ey - 34); brow(gap, ey - 58, ey - 78);
      break;
    case 'worried':
      for (const s of [-1, 1]) { circle(ctx, ex + s * gap, ey, 15); ctx.fillStyle = OUT; ctx.fill(); }
      brow(-gap, ey - 70, ey - 48); brow(gap, ey - 48, ey - 70);
      break;
    case 'grin':
    default:
      for (const s of [-1, 1]) {
        if (st.blink) { ctx.beginPath(); ctx.moveTo(ex + s * gap - 18, ey); ctx.lineTo(ex + s * gap + 18, ey); stroke(ctx, 11); continue; }
        circle(ctx, ex + s * gap, ey, 16); ctx.fillStyle = OUT; ctx.fill();
      }
      brow(-gap, ey - 50, ey - 50, 13); brow(gap, ey - 50, ey - 50, 13);
  }
  if (sp.glasses) {
    for (const s of [-1, 1]) { circle(ctx, ex + s * gap, ey - 2, 38); stroke(ctx, 8); }
    ctx.beginPath(); ctx.moveTo(ex - gap + 38, ey - 6); ctx.lineTo(ex + gap - 38, ey - 6); stroke(ctx, 8);
  }
  if (st.sweat || st.expr === 'shock') {
    ctx.beginPath();
    const sx = x + r * 0.78, sy = y - r * 0.45;
    ctx.moveTo(sx, sy - 30); ctx.bezierCurveTo(sx + 28, sy + 10, sx + 18, sy + 28, sx, sy + 28); ctx.bezierCurveTo(sx - 18, sy + 28, sx - 28, sy + 10, sx, sy - 30);
    fillStroke(ctx, '#8fd0ff', 7);
  }
  if (st.expr === 'laugh') {
    for (const s of [-1, 1]) { ellipse(ctx, ex + s * (gap + 40), ey + 20, 11, 15); fillStroke(ctx, '#8fd0ff', 5); }
  }
  // mustache
  const my = y + 62;
  if (sp.mustache) {
    ctx.beginPath();
    ctx.moveTo(x - 78, my - 4);
    ctx.bezierCurveTo(x - 60, my - 48, x - 10, my - 40, x, my - 22);
    ctx.bezierCurveTo(x + 10, my - 40, x + 60, my - 48, x + 78, my - 4);
    ctx.bezierCurveTo(x + 40, my - 14, x + 10, my - 6, x, my - 12);
    ctx.bezierCurveTo(x - 10, my - 6, x - 40, my - 14, x - 78, my - 4);
    fillStroke(ctx, '#6b4429', 9);
  }
  // mouth
  let m = st.mouth;
  if (st.expr === 'laugh') m = Math.sin(st.t * 14) > -0.3 ? 'D' : 'C';
  if (st.expr === 'shock' && m === 'X') m = 'E';
  const mx = x + (st.expr === 'scoff' ? 14 : 0);
  const mY = my + (sp.mustache ? 12 : 0);
  const open = (rx: number, ry: number, tongue = true) => {
    ctx.beginPath(); ctx.ellipse(mx, mY + ry * 0.5, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3a1420'; ctx.fill();
    if (tongue) { ctx.save(); ctx.clip(); ellipse(ctx, mx, mY + ry * 1.25, rx * 0.75, ry * 0.6); ctx.fillStyle = '#e0606a'; ctx.fill(); ctx.restore(); }
    ctx.beginPath(); ctx.ellipse(mx, mY + ry * 0.5, rx, ry, 0, 0, Math.PI * 2); stroke(ctx, 10);
  };
  switch (m) {
    case 'A': ctx.beginPath(); ctx.moveTo(mx - 26, mY + 4); ctx.lineTo(mx + 26, mY + 4); stroke(ctx, 11); break;
    case 'B': open(26, 13, false); break;
    case 'C': open(34, 22); break;
    case 'D': open(46, 38); break;
    case 'E': open(28, 30); break;
    case 'F': open(17, 17, false); break;
    case 'G':
      open(30, 16, false);
      rrect(ctx, mx - 22, mY - 9, 44, 12, 3); ctx.fillStyle = '#ffffff'; ctx.fill();
      break;
    default: {
      ctx.beginPath();
      if (st.expr === 'scoff' || st.expr === 'smug') { ctx.moveTo(mx - 28, mY + 10); ctx.quadraticCurveTo(mx + 6, mY + 14, mx + 30, mY - 6); }
      else if (st.expr === 'worried') { ctx.moveTo(mx - 24, mY + 12); ctx.quadraticCurveTo(mx, mY - 2, mx + 24, mY + 12); }
      else if (st.expr === 'calm') { ctx.moveTo(mx - 22, mY + 6); ctx.lineTo(mx + 22, mY + 6); }
      else { ctx.moveTo(mx - 26, mY + 2); ctx.quadraticCurveTo(mx, mY + 18, mx + 26, mY + 2); }
      stroke(ctx, 11);
    }
  }
}
