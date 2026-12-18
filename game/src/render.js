// All drawing for Emberfall Duel: the felt table, hero panels, big readable
// cards (suit = colour + shape, cost gem, attack/health badges), title, help,
// pause and win/loss screens. Canvas 2D only; no images, no fonts to load.

import { CARD_BY_ID, SUITS } from './cards.js';
import { readyDamage } from './engine.js';

export const W = 1280, H = 720;
export const LANE_X = [400, 615, 830];
export const OPP_BOARD_Y = 108, YOU_BOARD_Y = 292;
export const BOARD_W = 132, BOARD_H = 154;
export const HAND_W = 146, HAND_H = 204, HAND_Y = 492;
export const END_TURN_RECT = { x: 1006, y: 512, w: 248, h: 76 };
export const SMALL_BUTTONS = [
  { id: 'help', label: 'HELP  H', x: 1006, y: 604, w: 76, h: 40 },
  { id: 'pause', label: 'PAUSE P', x: 1092, y: 604, w: 76, h: 40 },
  { id: 'mute', label: 'SOUND M', x: 1178, y: 604, w: 76, h: 40 },
];

export function handCardRect(index, count) {
  const spacing = count <= 5 ? 154 : Math.min(154, 820 / count);
  const total = spacing * (count - 1);
  const x = 615 - total / 2 - HAND_W / 2 + index * spacing;
  const lift = Math.abs(index - (count - 1) / 2) * 4;
  return { x, y: HAND_Y + lift, w: HAND_W, h: HAND_H, rot: (index - (count - 1) / 2) * 0.022 };
}
export function boardCardRect(side, lane) {
  return { x: LANE_X[lane] - BOARD_W / 2, y: side === 'vex' ? OPP_BOARD_Y : YOU_BOARD_Y, w: BOARD_W, h: BOARD_H };
}
export function oppHandRect(index, count) {
  const spacing = 62, total = spacing * (count - 1);
  return { x: 615 - total / 2 - 28 + index * spacing, y: 12, w: 56, h: 78, rot: (index - (count - 1) / 2) * 0.03 };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 700, font = 'Georgia, serif') {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillText(str, x, y);
}
function wrapText(ctx, str, x, y, maxW, lineH, size, color, maxLines = 3) {
  ctx.font = `600 ${size}px Verdana, sans-serif`;
  const words = str.split(' '); const lines = []; let line = '';
  for (const word of words) {
    if (ctx.measureText(line + ' ' + word).width > maxW && line) { lines.push(line); line = word; }
    else line = line ? line + ' ' + word : word;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((l, i) => text(ctx, l, x, y + i * lineH, size, color, 'center', 600, 'Verdana, sans-serif'));
  return lines.length;
}

// Suit glyphs: flame / droplet / leaf / star, drawn as paths so shape alone reads.
export function drawSuitShape(ctx, shape, cx, cy, s, color) {
  ctx.fillStyle = color; ctx.beginPath();
  if (shape === 'flame') {
    ctx.moveTo(cx, cy - s);
    ctx.bezierCurveTo(cx + s * 0.75, cy - s * 0.25, cx + s * 0.62, cy + s * 0.55, cx, cy + s * 0.85);
    ctx.bezierCurveTo(cx - s * 0.62, cy + s * 0.55, cx - s * 0.75, cy - s * 0.25, cx, cy - s);
  } else if (shape === 'drop') {
    ctx.moveTo(cx, cy - s);
    ctx.bezierCurveTo(cx + s * 0.8, cy + s * 0.1, cx + s * 0.62, cy + s * 0.8, cx, cy + s * 0.85);
    ctx.bezierCurveTo(cx - s * 0.62, cy + s * 0.8, cx - s * 0.8, cy + s * 0.1, cx, cy - s);
  } else if (shape === 'leaf') {
    ctx.moveTo(cx - s * 0.7, cy + s * 0.8);
    ctx.bezierCurveTo(cx - s * 0.75, cy - s * 0.5, cx + s * 0.2, cy - s * 0.95, cx + s * 0.8, cy - s * 0.8);
    ctx.bezierCurveTo(cx + s * 0.75, cy + s * 0.45, cx - s * 0.1, cy + s * 0.9, cx - s * 0.7, cy + s * 0.8);
  } else {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill();
  if (shape === 'leaf') {
    ctx.strokeStyle = 'rgba(10,40,16,0.65)'; ctx.lineWidth = Math.max(1.5, s * 0.09);
    ctx.beginPath(); ctx.moveTo(cx - s * 0.62, cy + s * 0.72); ctx.lineTo(cx + s * 0.66, cy - s * 0.66); ctx.stroke();
  }
}

function drawCardArt(ctx, card, x, y, w, h) {
  const suit = SUITS[card.suit];
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, suit.deep); g.addColorStop(0.65, suit.color); g.addColorStop(1, '#1a1430');
  ctx.fillStyle = g; rr(ctx, x, y, w, h, 8); ctx.fill();
  ctx.save(); rr(ctx, x, y, w, h, 8); ctx.clip();
  // drifting sparks / motes, seeded by card name so art is stable
  let seed = 0; for (const ch of card.id) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 14; i++) {
    seed = (seed * 73 + 41) % 997;
    const px = x + (seed % 100) / 100 * w, py = y + ((seed >> 3) % 100) / 100 * h;
    ctx.beginPath(); ctx.arc(px, py, 1.4 + (seed % 3), 0, Math.PI * 2); ctx.fill();
  }
  // moon disc + hill silhouette + the big suit emblem as the creature's crest
  ctx.fillStyle = 'rgba(255,244,214,0.9)';
  ctx.beginPath(); ctx.arc(x + w * 0.78, y + h * 0.26, h * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(12,10,28,0.82)';
  ctx.beginPath(); ctx.moveTo(x, y + h);
  ctx.bezierCurveTo(x + w * 0.3, y + h * 0.62, x + w * 0.62, y + h * 0.78, x + w, y + h * 0.58);
  ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  ctx.shadowColor = suit.glow; ctx.shadowBlur = 16;
  drawSuitShape(ctx, suit.shape, x + w / 2, y + h * 0.46, h * 0.34, '#fff7e6');
  ctx.shadowBlur = 0;
  drawSuitShape(ctx, suit.shape, x + w / 2, y + h * 0.46, h * 0.24, suit.color);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; rr(ctx, x, y, w, h, 8); ctx.stroke();
}

// One card face. opts: {dim, selected, hover, ready, damaged flash}
export function drawCardFace(ctx, inst, rect, opts = {}) {
  const card = CARD_BY_ID[inst.cardId];
  const suit = SUITS[card.suit];
  const { x, y, w, h } = rect;
  const scale = w / HAND_W;
  ctx.save();
  if (rect.rot) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rect.rot); ctx.translate(-w / 2, -h / 2); }
  else ctx.translate(x, y);
  ctx.shadowColor = opts.selected ? suit.glow : 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.selected ? 26 : 12; ctx.shadowOffsetY = 5;
  const body = ctx.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, '#2b2344'); body.addColorStop(1, '#17122a');
  ctx.fillStyle = body; rr(ctx, 0, 0, w, h, 12 * scale + 4); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = suit.color; ctx.lineWidth = opts.selected ? 4 : 2.6;
  rr(ctx, 1.5, 1.5, w - 3, h - 3, 12 * scale + 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1;
  rr(ctx, 6, 6, w - 12, h - 12, 9 * scale + 3); ctx.stroke();

  // name banner, shrunk to fit between the cost gem and the suit tag
  let nameSize = Math.max(12.5, 17 * scale);
  ctx.font = `700 ${nameSize}px Georgia, serif`;
  while (ctx.measureText(card.name).width > w - 66 * scale - 14 && nameSize > 10) {
    nameSize -= 0.7; ctx.font = `700 ${nameSize}px Georgia, serif`;
  }
  text(ctx, card.name, w / 2 + 6 * scale, 17 * scale + 4, nameSize, '#fff6e3', 'center');
  // cost gem
  ctx.fillStyle = '#123a5e'; ctx.strokeStyle = '#6fd3ff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(19 * scale + 3, 19 * scale + 3, 15 * scale + 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text(ctx, String(card.cost), 19 * scale + 3, 20 * scale + 3, 21 * scale + 5, '#c9f1ff', 'center', 900, 'Verdana, sans-serif');
  // suit tag
  drawSuitShape(ctx, suit.shape, w - 17 * scale - 2, 18 * scale + 3, 10 * scale + 3, suit.color);

  drawCardArt(ctx, card, 10 * scale + 2, 34 * scale + 6, w - 20 * scale - 4, h * 0.33);

  const textY = 34 * scale + 6 + h * 0.33 + 15 * scale + 4;
  text(ctx, `${suit.name.toUpperCase()} ${card.kind.toUpperCase()}`, w / 2, textY, Math.max(9.5, 11.5 * scale), suit.glow, 'center', 800, 'Verdana, sans-serif');
  if (!opts.onBoard) {
    wrapText(ctx, card.text, w / 2, textY + 16 * scale + 5, w - 16, 14.5 * scale + 3, Math.max(9.5, 12 * scale), '#e8e2f5', 2);
  }

  if (card.kind === 'creature') {
    const by = h - 21 * scale - 5;
    // attack badge (sword diamond, red)
    ctx.fillStyle = '#7d1d12'; ctx.strokeStyle = '#ff8a5c'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22 * scale + 4, by - 17 * scale - 4); ctx.lineTo(39 * scale + 6, by);
    ctx.lineTo(22 * scale + 4, by + 17 * scale + 4); ctx.lineTo(5 * scale + 2, by);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    text(ctx, String(inst.atk), 22 * scale + 4, by + 1, 22 * scale + 6, '#ffe2d1', 'center', 900, 'Verdana, sans-serif');
    // health badge (heart-ish circle, green; red when wounded)
    const wounded = inst.hp < inst.maxHp;
    ctx.fillStyle = wounded ? '#6e1420' : '#14532d';
    ctx.strokeStyle = wounded ? '#ff7a8a' : '#6fe08a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(w - 22 * scale - 4, by, 17 * scale + 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(ctx, String(inst.hp), w - 22 * scale - 4, by + 1, 22 * scale + 6, '#eaffea', 'center', 900, 'Verdana, sans-serif');
    if (opts.onBoard) {
      ctx.fillStyle = opts.ready ? 'rgba(120,80,10,0.85)' : 'rgba(40,36,70,0.85)';
      rr(ctx, w / 2 - 34, by - 13, 68, 24, 12); ctx.fill();
      ctx.strokeStyle = opts.ready ? '#ffd76a' : '#6a6288'; ctx.lineWidth = 1.4;
      rr(ctx, w / 2 - 34, by - 13, 68, 24, 12); ctx.stroke();
      text(ctx, opts.ready ? 'READY' : 'WAKING', w / 2, by, 11.5,
           opts.ready ? '#ffd76a' : '#b9b0d8', 'center', 900, 'Verdana, sans-serif');
    }
  } else {
    text(ctx, '✦ SPELL ✦', w / 2, h - 20 * scale - 4, Math.max(10, 13 * scale), suit.glow, 'center', 900, 'Verdana, sans-serif');
  }
  if (opts.dim) { ctx.fillStyle = 'rgba(8,8,20,0.58)'; rr(ctx, 0, 0, w, h, 12 * scale + 4); ctx.fill(); }
  if (opts.flash > 0) { ctx.fillStyle = `rgba(255,70,50,${0.45 * opts.flash})`; rr(ctx, 0, 0, w, h, 12 * scale + 4); ctx.fill(); }
  ctx.restore();
}

export function drawCardBack(ctx, rect, label = '') {
  const { x, y, w, h } = rect;
  ctx.save();
  if (rect.rot) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rect.rot); ctx.translate(-w / 2, -h / 2); }
  else ctx.translate(x, y);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#4a1f3d'); g.addColorStop(0.55, '#2b2344'); g.addColorStop(1, '#141126');
  ctx.fillStyle = g; rr(ctx, 0, 0, w, h, 8); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2; rr(ctx, 2, 2, w - 4, h - 4, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(201,162,77,0.4)'; ctx.lineWidth = 1; rr(ctx, 6, 6, w - 12, h - 12, 5); ctx.stroke();
  drawSuitShape(ctx, 'flame', w / 2, h / 2 - 4, Math.min(w, h) * 0.26, '#ff8a5c');
  drawSuitShape(ctx, 'star', w / 2, h / 2 - 4, Math.min(w, h) * 0.13, '#ffe9a8');
  if (label) text(ctx, label, w / 2, h - 11, 9, '#e8d9ae', 'center', 800, 'Verdana, sans-serif');
  ctx.restore();
}

function drawTableBackground(ctx, time) {
  const g = ctx.createRadialGradient(615, 360, 120, 615, 360, 780);
  g.addColorStop(0, '#274b4a'); g.addColorStop(0.55, '#173331'); g.addColorStop(1, '#0a1620');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // felt rings + drifting embers
  ctx.strokeStyle = 'rgba(255,214,140,0.10)'; ctx.lineWidth = 2;
  for (const r of [150, 240, 335]) { ctx.beginPath(); ctx.arc(615, 372, r, 0, Math.PI * 2); ctx.stroke(); }
  for (let i = 0; i < 26; i++) {
    const px = (i * 173 + Math.sin(time * 0.0004 + i) * 26 + 1280) % 1280;
    const py = (i * 97 + time * 0.012 * (1 + (i % 3) * 0.4)) % 720;
    ctx.fillStyle = `rgba(255,${150 + (i % 5) * 18},80,${0.10 + (i % 4) * 0.05})`;
    ctx.beginPath(); ctx.arc(px, 720 - py, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  const v = ctx.createRadialGradient(640, 360, 420, 640, 360, 900);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

function heroPanel(ctx, x, y, name, title, side, accent, isTurn) {
  ctx.fillStyle = 'rgba(10,14,28,0.82)'; rr(ctx, x, y, 196, 154, 14); ctx.fill();
  ctx.strokeStyle = isTurn ? '#ffd76a' : accent; ctx.lineWidth = isTurn ? 3 : 2;
  rr(ctx, x, y, 196, 154, 14); ctx.stroke();
  // portrait medallion
  const cx = x + 42, cy = y + 44;
  const g = ctx.createRadialGradient(cx - 8, cy - 10, 6, cx, cy, 34);
  g.addColorStop(0, accent); g.addColorStop(1, '#141126');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8d9ae'; ctx.lineWidth = 2; ctx.stroke();
  drawSuitShape(ctx, name === 'VEX' ? 'flame' : 'star', cx, cy, 19, '#fff7e6');
  text(ctx, name, x + 86, y + 32, 24, '#fff6e3', 'left');
  text(ctx, title, x + 86, y + 56, 12, '#b9b0d8', 'left', 700, 'Verdana, sans-serif');
  // HP bar
  const hpFrac = Math.max(0, side.hp / side.maxHp);
  ctx.fillStyle = '#2a1430'; rr(ctx, x + 14, y + 88, 168, 24, 8); ctx.fill();
  const hg = ctx.createLinearGradient(x + 14, 0, x + 182, 0);
  hg.addColorStop(0, hpFrac > 0.35 ? '#3fae5a' : '#d64545'); hg.addColorStop(1, hpFrac > 0.35 ? '#7fe08a' : '#ff8a5c');
  ctx.fillStyle = hg; if (hpFrac > 0) { rr(ctx, x + 14, y + 88, 168 * hpFrac, 24, 8); ctx.fill(); }
  text(ctx, `♥ ${Math.max(0, side.hp)} / ${side.maxHp}`, x + 98, y + 101, 17, '#ffffff', 'center', 900, 'Verdana, sans-serif');
  // shield + energy + deck
  text(ctx, side.shield > 0 ? `⛨ Shield ${side.shield}` : '⛨ Shield 0', x + 16, y + 130, 14,
       side.shield > 0 ? '#8ad8ff' : '#7d76a3', 'left', 800, 'Verdana, sans-serif');
  text(ctx, `Deck ${side.deck.length}`, x + 180, y + 130, 14, '#b9b0d8', 'right', 800, 'Verdana, sans-serif');
  if (isTurn) text(ctx, '● TURN', x + 182, y + 18, 11.5, '#ffd76a', 'right', 900, 'Verdana, sans-serif');
}

function energyGems(ctx, side, x, y) {
  text(ctx, 'ENERGY', x, y - 14, 12, '#8ad8ff', 'left', 900, 'Verdana, sans-serif');
  for (let i = 0; i < Math.max(side.maxEnergy, side.energy); i++) {
    const cx = x + 14 + i * 26;
    const filled = i < side.energy;
    ctx.fillStyle = filled ? '#38b6e8' : 'rgba(56,182,232,0.18)';
    ctx.strokeStyle = filled ? '#c9f1ff' : 'rgba(138,216,255,0.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, y - 2); ctx.lineTo(cx + 11, y + 10); ctx.lineTo(cx, y + 24); ctx.lineTo(cx - 11, y + 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  text(ctx, `${side.energy} / ${side.maxEnergy}`, x + 118, y - 14, 14, '#c9f1ff', 'left', 900, 'Verdana, sans-serif');
}

function laneSlots(ctx, game, ui, time) {
  for (let lane = 0; lane < 3; lane++) {
    for (const side of ['vex', 'you']) {
      const r = boardCardRect(side, lane);
      const occupied = Boolean(game[side].board[lane]);
      const isTarget = ui.targetLanes && ui.targetLanes.some((t) => t.side === side && t.lane === lane);
      ctx.fillStyle = isTarget ? 'rgba(255,215,106,0.16)' : 'rgba(0,0,0,0.22)';
      rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.strokeStyle = isTarget ? `rgba(255,215,106,${0.65 + Math.sin(time * 0.008) * 0.3})`
                                 : 'rgba(232,217,174,0.28)';
      ctx.lineWidth = isTarget ? 3.4 : 1.6;
      ctx.setLineDash(occupied ? [] : [7, 6]);
      rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke();
      ctx.setLineDash([]);
      if (!occupied && !isTarget) {
        text(ctx, side === 'you' ? `LANE ${lane + 1}` : `LANE ${lane + 1}`, r.x + r.w / 2, r.y + r.h / 2,
             14, 'rgba(232,217,174,0.4)', 'center', 800, 'Verdana, sans-serif');
      }
      if (isTarget && !occupied) {
        text(ctx, 'PLAY HERE', r.x + r.w / 2, r.y + r.h / 2, 16, '#ffd76a', 'center', 900, 'Verdana, sans-serif');
      }
    }
    // lane divider arrow showing strike direction
    const cx = LANE_X[lane];
    ctx.strokeStyle = 'rgba(232,217,174,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, OPP_BOARD_Y + BOARD_H + 6); ctx.lineTo(cx, YOU_BOARD_Y - 6); ctx.stroke();
    ctx.fillStyle = 'rgba(232,217,174,0.5)';
    ctx.beginPath(); ctx.moveTo(cx - 6, YOU_BOARD_Y - 12); ctx.lineTo(cx + 6, YOU_BOARD_Y - 12); ctx.lineTo(cx, YOU_BOARD_Y - 3); ctx.closePath(); ctx.fill();
  }
}

export function drawTable(ctx, game, ui, time) {
  drawTableBackground(ctx, time);
  text(ctx, 'EMBERFALL DUEL', 615, 100 - 78, 15, 'rgba(255,230,180,0.0)', 'center'); // spacing anchor (invisible)
  // opponent hand (backs) + label
  game.vex.hand.forEach((_, i) => drawCardBack(ctx, oppHandRect(i, game.vex.hand.length)));
  text(ctx, `VEX'S HAND · ${game.vex.hand.length} CARDS`, 615, 100, 13, '#e8d9ae', 'center', 900, 'Verdana, sans-serif');

  heroPanel(ctx, 18, OPP_BOARD_Y, 'VEX', 'the ember witch', game.vex, '#8f2d12', ui.phase === 'vex');
  heroPanel(ctx, 18, YOU_BOARD_Y, 'YOU', 'the duellist', game.you, '#8a5f10', ui.phase === 'player');
  energyGems(ctx, game.you, 22, 486);
  const incoming = readyDamage(game.vex);
  if (incoming > 0) {
    text(ctx, `⚠ Vex strikes for ${incoming} next`, 18, 536, 14.5, '#ff9a7a', 'left', 900, 'Verdana, sans-serif');
  }
  const yourReady = readyDamage(game.you);
  text(ctx, yourReady > 0 ? `Your ready strike: ${yourReady}` : 'No ready creatures yet',
       18, 562, 14.5, yourReady > 0 ? '#ffd76a' : '#9d94c4', 'left', 800, 'Verdana, sans-serif');
  text(ctx, `Turn ${game.turn} · ${game.difficulty.toUpperCase()}`, 18, 590, 13.5, '#b9b0d8', 'left', 700, 'Verdana, sans-serif');
  text(ctx, 'Keys 1–7 select · Q W E lanes', 18, 664, 12.5, '#7d76a3', 'left', 600, 'Verdana, sans-serif');
  text(ctx, 'Enter = end turn · H help', 18, 686, 12.5, '#7d76a3', 'left', 600, 'Verdana, sans-serif');

  laneSlots(ctx, game, ui, time);
  for (const side of ['vex', 'you']) {
    game[side].board.forEach((inst, lane) => {
      if (!inst) return;
      const r = boardCardRect(side, lane);
      const anim = ui.cardAnim && ui.cardAnim.get(inst.uid);
      let rect = r, flash = 0;
      if (anim) {
        const t = Math.min(1, anim.t);
        const ease = 1 - Math.pow(1 - t, 3);
        rect = { x: anim.fromX + (r.x - anim.fromX) * ease, y: anim.fromY + (r.y - anim.fromY) * ease,
                 w: anim.fromW + (r.w - anim.fromW) * ease, h: anim.fromH + (r.h - anim.fromH) * ease };
        flash = anim.flash || 0;
      }
      if (ui.lunge && ui.lunge.uid === inst.uid) {
        const k = Math.sin(Math.min(1, ui.lunge.t) * Math.PI);
        rect = { ...rect, y: rect.y + (side === 'you' ? -34 : 34) * k };
      }
      drawCardFace(ctx, inst, rect, { onBoard: true, ready: inst.ready, flash,
                                      selected: ui.targetLanes && ui.targetLanes.some((t) => t.side === side && t.lane === lane) });
    });
  }

  // right rail: intent, log, buttons
  ctx.fillStyle = 'rgba(10,14,28,0.82)'; rr(ctx, 990, 108, 272, 338, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,217,174,0.35)'; ctx.lineWidth = 1.6; rr(ctx, 990, 108, 272, 338, 14); ctx.stroke();
  text(ctx, 'VEX INTENDS', 1008, 132, 13, '#ff9a7a', 'left', 900, 'Verdana, sans-serif');
  wrapText(ctx, ui.intent || '', 1126, 162, 238, 19, 14.5, '#f3ead2');
  ctx.strokeStyle = 'rgba(232,217,174,0.25)';
  ctx.beginPath(); ctx.moveTo(1008, 216); ctx.lineTo(1244, 216); ctx.stroke();
  text(ctx, 'DUEL LOG', 1008, 236, 13, '#8ad8ff', 'left', 900, 'Verdana, sans-serif');
  (ui.logLines || []).slice(-8).forEach((line, i) => {
    wrapText(ctx, line, 1126, 262 + i * 23, 240, 15, 12.5, i === (ui.logLines.length - 1) ? '#ffffff' : '#b9b0d8');
  });

  // your hand
  text(ctx, 'YOUR HAND — click a card, then a glowing lane', 615, 472, 14, '#e8d9ae', 'center', 900, 'Verdana, sans-serif');
  game.you.hand.forEach((inst, i) => {
    const r = handCardRect(i, game.you.hand.length);
    const card = CARD_BY_ID[inst.cardId];
    const affordable = card.cost <= game.you.energy && ui.phase === 'player';
    const lift = ui.selected === i ? -26 : (ui.hoverHand === i ? -14 : 0);
    drawCardFace(ctx, inst, { ...r, y: r.y + lift }, { dim: !affordable, selected: ui.selected === i });
    text(ctx, String(i + 1), r.x + r.w / 2, r.y + lift - 12, 13, '#ffd76a', 'center', 900, 'Verdana, sans-serif');
  });

  // end turn + small buttons
  const canEnd = ui.phase === 'player' && !game.winner;
  const eg = ctx.createLinearGradient(0, END_TURN_RECT.y, 0, END_TURN_RECT.y + END_TURN_RECT.h);
  eg.addColorStop(0, canEnd ? '#d98a2b' : '#4a4258'); eg.addColorStop(1, canEnd ? '#8f4d12' : '#2e2a3d');
  ctx.fillStyle = eg; rr(ctx, END_TURN_RECT.x, END_TURN_RECT.y, END_TURN_RECT.w, END_TURN_RECT.h, 16); ctx.fill();
  ctx.strokeStyle = canEnd ? '#ffd76a' : '#6a6288'; ctx.lineWidth = 2.6;
  rr(ctx, END_TURN_RECT.x, END_TURN_RECT.y, END_TURN_RECT.w, END_TURN_RECT.h, 16); ctx.stroke();
  text(ctx, canEnd ? 'END TURN ▸ STRIKE' : (ui.phase === 'vex' ? 'VEX IS PLAYING…' : ui.phase === 'over' ? 'DUEL OVER' : 'STRIKING…'),
       END_TURN_RECT.x + END_TURN_RECT.w / 2, END_TURN_RECT.y + 30, 21, '#fff6e3', 'center', 900, 'Verdana, sans-serif');
  text(ctx, canEnd ? 'ready creatures attack down their lanes' : 'watch her cards — then counter',
       END_TURN_RECT.x + END_TURN_RECT.w / 2, END_TURN_RECT.y + 56, 12, '#ffe9c9', 'center', 600, 'Verdana, sans-serif');
  for (const b of SMALL_BUTTONS) {
    ctx.fillStyle = 'rgba(20,26,48,0.9)'; rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(232,217,174,0.45)'; ctx.lineWidth = 1.4; rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    const label = b.id === 'mute' && ui.muted ? 'MUTED M' : b.label;
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 12.5, '#e8e2f5', 'center', 800, 'Verdana, sans-serif');
  }

  // revealed enemy card (she plays face-up so you can read her)
  if (ui.vexReveal) {
    const r = { x: 948, y: 150, w: 150, h: 210 };
    ctx.fillStyle = 'rgba(6,8,18,0.55)'; rr(ctx, r.x - 14, r.y - 34, r.w + 28, r.h + 52, 16); ctx.fill();
    text(ctx, 'VEX PLAYS', r.x + r.w / 2, r.y - 18, 15, '#ff9a7a', 'center', 900, 'Verdana, sans-serif');
    drawCardFace(ctx, ui.vexReveal, r, { selected: true });
  }

  drawFloatersAndParticles(ctx, ui);
  if (ui.banner) drawBanner(ctx, ui.banner);
}

function drawFloatersAndParticles(ctx, ui) {
  for (const p of ui.particles || []) {
    ctx.globalAlpha = Math.max(0, 1 - p.t);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of ui.floaters || []) {
    ctx.globalAlpha = Math.max(0, 1 - f.t * f.t);
    text(ctx, f.text, f.x, f.y - f.t * 54, f.size || 26, f.color, 'center', 900, 'Verdana, sans-serif');
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, banner) {
  const t = banner.t;
  const scale = t < 0.18 ? 0.7 + (t / 0.18) * 0.3 : 1;
  const alpha = t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.translate(615, 277); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10,10,26,0.82)'; rr(ctx, -320, -29, 640, 58, 16); ctx.fill();
  ctx.strokeStyle = banner.color || '#ffd76a'; ctx.lineWidth = 3; rr(ctx, -320, -29, 640, 58, 16); ctx.stroke();
  text(ctx, banner.title, 0, banner.sub ? -11 : 0, 29, banner.color || '#ffd76a', 'center', 900);
  if (banner.sub) text(ctx, banner.sub, 0, 15, 14.5, '#f3ead2', 'center', 700, 'Verdana, sans-serif');
  ctx.restore();
}

export function drawTitle(ctx, ui, time) {
  drawTableBackground(ctx, time);
  // fanned showcase cards behind the title
  const showcase = ['magma-brute', 'wave-rider', 'thorn-stag', 'comet-knight', 'nova-drake'];
  showcase.forEach((id, i) => {
    const inst = { cardId: id, atk: CARD_BY_ID[id].atk, hp: CARD_BY_ID[id].hp, maxHp: CARD_BY_ID[id].hp, ready: true };
    const bob = Math.sin(time * 0.0016 + i * 1.3) * 7;
    drawCardFace(ctx, inst, { x: 232 + i * 168, y: 466 + bob + Math.abs(i - 2) * 10, w: 138, h: 192,
                              rot: (i - 2) * 0.07 }, { onBoard: false });
  });
  drawSuitShape(ctx, 'flame', 640, 108, 44, '#ff6a3d');
  drawSuitShape(ctx, 'star', 640, 108, 22, '#ffe9a8');
  text(ctx, 'EMBERFALL', 640, 196, 86, '#fff6e3', 'center', 900);
  text(ctx, 'D U E L', 640, 262, 44, '#ffd76a', 'center', 900);
  text(ctx, 'A lane card duel against Vex, the ember witch. Four suits. Three lanes. One Resonance.',
       640, 312, 19, '#e8e2f5', 'center', 600, 'Verdana, sans-serif');
  text(ctx, 'Play cards into lanes — ready creatures strike down their lane. Second card of a suit sings.',
       640, 342, 16.5, '#b9b0d8', 'center', 600, 'Verdana, sans-serif');
  // suit legend
  const suits = ['ember', 'tide', 'thorn', 'star'];
  suits.forEach((key, i) => {
    const s = SUITS[key]; const x = 340 + i * 200;
    drawSuitShape(ctx, s.shape, x, 686, 13, s.color);
    text(ctx, s.name.toUpperCase(), x + 22, 687, 15, s.glow, 'left', 900, 'Verdana, sans-serif');
  });
  // difficulty + start buttons (rects shared with input via ui)
  ui.titleButtons = [];
  ['easy', 'normal', 'hard'].forEach((d, i) => {
    const r = { x: 430 + i * 150, y: 372, w: 132, h: 46, id: 'diff:' + d };
    ui.titleButtons.push(r);
    const active = ui.difficulty === d;
    ctx.fillStyle = active ? '#8f4d12' : 'rgba(20,26,48,0.9)'; rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = active ? '#ffd76a' : 'rgba(232,217,174,0.45)'; ctx.lineWidth = active ? 3 : 1.6;
    rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke();
    text(ctx, d.toUpperCase(), r.x + r.w / 2, r.y + r.h / 2 + 1, 17, '#fff6e3', 'center', 900, 'Verdana, sans-serif');
  });
  // (start hint sits above the fan so it never hides behind a card)
  ctx.fillStyle = 'rgba(10,10,26,0.72)'; rr(ctx, 415, 426, 450, 38, 19); ctx.fill();
  text(ctx, 'CLICK A DIFFICULTY, THEN PRESS ENTER — OR CLICK HERE TO DUEL', 640, 446, 14, '#ffd76a', 'center', 900, 'Verdana, sans-serif');
  ui.titleButtons.push({ x: 415, y: 426, w: 450, h: 38, id: 'start' });
  if (ui.best) text(ctx, ui.best, 640, 706, 12.5, '#9d94c4', 'center', 700, 'Verdana, sans-serif');
  drawFloatersAndParticles(ctx, ui);
}

export function drawEndScreen(ctx, game, ui, time) {
  drawTable(ctx, game, { ...ui, banner: null, vexReveal: null }, time);
  const won = game.winner === 'you';
  const draw = game.winner === 'draw';
  ctx.fillStyle = won ? 'rgba(20,26,8,0.62)' : 'rgba(26,6,14,0.66)';
  ctx.fillRect(0, 0, W, H);
  if (won) {
    for (let i = 0; i < 40; i++) {
      const px = (i * 211 + time * 0.05 * (1 + (i % 3))) % 1280;
      const py = (i * 131 + time * 0.09) % 720;
      ctx.fillStyle = ['#ffd76a', '#ff8a5c', '#6fe08a', '#8ad8ff'][i % 4];
      ctx.save(); ctx.translate(px, py); ctx.rotate(time * 0.004 + i);
      ctx.fillRect(-5, -2.5, 10, 5); ctx.restore();
    }
  }
  drawSuitShape(ctx, won ? 'star' : 'flame', 640, 168, 52, won ? '#ffc93d' : '#ff6a3d');
  text(ctx, draw ? 'A DRAWN DUEL' : won ? 'VICTORY!' : 'DEFEAT', 640, 268, 92,
       won ? '#ffd76a' : '#ff8a7a', 'center', 900);
  text(ctx, draw ? 'Both heroes fall together. The embers settle, undecided.'
       : won ? 'Vex bows over the ashes. The table is yours, duellist.'
             : 'Vex gathers your cards into her sleeve. "Again?" she smiles.',
       640, 332, 21, '#f3ead2', 'center', 600, 'Verdana, sans-serif');
  ctx.fillStyle = 'rgba(10,14,28,0.85)'; rr(ctx, 440, 372, 400, 118, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(232,217,174,0.5)'; ctx.lineWidth = 2; rr(ctx, 440, 372, 400, 118, 16); ctx.stroke();
  text(ctx, `YOU  ♥ ${Math.max(0, game.you.hp)} / ${game.you.maxHp}`, 640, 402, 22, '#a9e8b5', 'center', 900, 'Verdana, sans-serif');
  text(ctx, `VEX  ♥ ${Math.max(0, game.vex.hp)} / ${game.vex.maxHp}`, 640, 438, 22, '#ffb59a', 'center', 900, 'Verdana, sans-serif');
  text(ctx, `Turns ${game.turn} · ${game.difficulty.toUpperCase()}${ui.best ? ' · ' + ui.best : ''}`,
       640, 470, 15, '#b9b0d8', 'center', 700, 'Verdana, sans-serif');
  const r = { x: 490, y: 528, w: 300, h: 64 };
  ui.endButton = r;
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, '#d98a2b'); g.addColorStop(1, '#8f4d12');
  ctx.fillStyle = g; rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2.6; rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.stroke();
  text(ctx, 'DUEL AGAIN  (R)', 640, r.y + r.h / 2 + 1, 23, '#fff6e3', 'center', 900, 'Verdana, sans-serif');
}

export function drawHelp(ctx, ui) {
  ctx.fillStyle = 'rgba(5,7,16,0.78)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#17122a'; rr(ctx, 290, 62, 700, 596, 20); ctx.fill();
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2.4; rr(ctx, 290, 62, 700, 596, 20); ctx.stroke();
  text(ctx, 'HOW TO DUEL', 640, 108, 38, '#ffd76a', 'center', 900);
  const lines = [
    ['GOAL', 'Bring Vex from 24 ♥ to 0 before she does the same to you.'],
    ['YOUR TURN', 'Energy refills and grows by 1 (max 7). Draw a card. Play cards from your hand.'],
    ['LANES', 'Creatures sit in 3 lanes. Click a card, then a glowing lane. A creature wakes next turn.'],
    ['STRIKE', 'END TURN: every READY creature strikes down its lane — into the blocker, or Vex herself.'],
    ['BLOCKERS', 'A blocked creature trades damage with its blocker. Shield absorbs hero damage first.'],
    ['RESONANCE', 'Play 2 cards of one suit in a turn: Ember burns 2 · Tide draws · Thorn heals 3 · Star +1 energy.'],
    ['READ VEX', 'Her intent line (top right) tells you her plan. She plays face-up, one card at a time.'],
    ['KEYS', '1–7 select card · Q W E choose lane · Enter end turn · H help · P pause · M sound · R restart.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 158 + i * 56;
    text(ctx, head, 336, y, 16, '#8ad8ff', 'left', 900, 'Verdana, sans-serif');
    wrapText(ctx, body, 640 + 90, y + 2, 520, 19, 15, '#f3ead2');
  });
  // suit legend with shapes
  ['ember', 'tide', 'thorn', 'star'].forEach((key, i) => {
    const s = SUITS[key]; const x = 380 + i * 150;
    drawSuitShape(ctx, s.shape, x, 622, 14, s.color);
    text(ctx, s.name, x + 22, 623, 15, s.glow, 'left', 800, 'Verdana, sans-serif');
  });
  text(ctx, 'Click anywhere or press H to return', 640, 690 - 46, 14, '#9d94c4', 'center', 700, 'Verdana, sans-serif');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(5,7,16,0.72)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', 640, 330, 64, '#fff6e3', 'center', 900);
  text(ctx, 'Press P or click to resume the duel', 640, 392, 19, '#b9b0d8', 'center', 600, 'Verdana, sans-serif');
}
