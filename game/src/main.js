// Emberfall Duel — entry point: screens, input (mouse + keyboard), the turn
// choreography (your plays, strike, Vex playing face-up one card at a time,
// her strike), animation state, and the render loop.

import { CARD_BY_ID, SUITS } from './cards.js';
import { beginTurn, canPlay, cardNeeds, createGame, makeInstance, playCard, strikePhase } from './engine.js';
import { difficultyInfo, vexIntent, vexPlayOne } from './ai.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { shotState } from './shots.js';
import {
  BOARD_H, BOARD_W, END_TURN_RECT, H, LANE_X, SMALL_BUTTONS, W,
  boardCardRect, drawEndScreen, drawHelp, drawPaused, drawTable, drawTitle,
  handCardRect,
} from './render.js';
import { makeRandom } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed') || 7);

const ui = {
  screen: 'title', difficulty: 'normal', phase: 'player',
  selected: -1, hoverHand: -1, targetLanes: null,
  logLines: [], intent: '', banner: null, vexReveal: null,
  floaters: [], particles: [], cardAnim: new Map(), lunge: null,
  muted: false, best: '', titleButtons: [], endButton: null,
  help: false, paused: false,
};
let game = null;
let busy = false;           // true while strike / Vex choreography runs
let aiRand = makeRandom(Date.now() % 100000);
let lastTime = performance.now();

function loadBest() {
  try {
    const raw = localStorage.getItem('emberfall-duel-best');
    if (!raw) return '';
    const b = JSON.parse(raw);
    return `Wins ${b.wins || 0} · Losses ${b.losses || 0}${b.fastest ? ` · Fastest win ${b.fastest} turns` : ''}`;
  } catch { return ''; }
}
function saveResult(won, turns) {
  try {
    const b = JSON.parse(localStorage.getItem('emberfall-duel-best') || '{}');
    if (won) { b.wins = (b.wins || 0) + 1; b.fastest = b.fastest ? Math.min(b.fastest, turns) : turns; }
    else b.losses = (b.losses || 0) + 1;
    localStorage.setItem('emberfall-duel-best', JSON.stringify(b));
  } catch { /* private mode: play on without a record */ }
  ui.best = loadBest();
}
ui.best = loadBest();

function say(text) { statusEl.textContent = text; }
function log(line) {
  ui.logLines.push(line);
  if (ui.logLines.length > 14) ui.logLines.shift();
}
function floater(x, y, textValue, color, size = 26) {
  ui.floaters.push({ x, y, text: textValue, color, size, t: 0 });
}
function burst(x, y, color, count = 16, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    ui.particles.push({ x, y, vx: Math.cos(a) * speed * (0.4 + Math.random()),
                        vy: Math.sin(a) * speed * (0.4 + Math.random()) - 40,
                        r: 2 + Math.random() * 3.4, color, t: 0, life: 0.55 + Math.random() * 0.4 });
  }
}
function showBanner(title, sub, color) { ui.banner = { title, sub, color, t: 0 }; }

function heroPoint(side) { return side === 'you' ? { x: 116, y: 340 } : { x: 116, y: 156 }; }
function lanePoint(side, lane) {
  const r = boardCardRect(side, lane);
  return { x: r.x + BOARD_W / 2, y: r.y + BOARD_H / 2 };
}

// Turn engine events into sound, floaters, particles, log lines and banners.
function presentEvents(events, actorSide) {
  for (const ev of events) {
    if (ev.type === 'play') {
      const card = CARD_BY_ID[ev.cardId];
      sfx.play(card.suit);
      log(`${actorSide === 'you' ? 'You play' : 'Vex plays'} ${card.name}.`);
      if (ev.lane >= 0) {
        const p = lanePoint(actorSide, ev.lane);
        burst(p.x, p.y, SUITS[card.suit].color, 14, 110);
        const from = actorSide === 'you' ? { x: 615, y: 560 } : { x: 615, y: 50 };
        const r = boardCardRect(actorSide, ev.lane);
        ui.cardAnim.set(ev.uid, { t: 0, fromX: from.x - 60, fromY: from.y - 80, fromW: 120, fromH: 168 });
        void r;
      }
    } else if (ev.type === 'resonance') {
      const suit = SUITS[ev.suit];
      sfx.resonance(ev.suit);
      showBanner(`${suit.name.toUpperCase()} RESONANCE!`,
                 ev.side === 'you' ? suit.resonance : `Vex triggers it — ${suit.resonance.toLowerCase()}`,
                 suit.color);
      log(`${suit.name.toUpperCase()} RESONANCE (${ev.side === 'you' ? 'you' : 'Vex'})!`);
    } else if (ev.type === 'heroDamage' && ev.amount > 0) {
      const p = heroPoint(ev.side);
      floater(p.x, p.y - 46, ev.through > 0 ? `-${ev.through} ♥` : 'BLOCKED',
              ev.side === 'you' ? '#ff8a7a' : '#ffd76a', 30);
      burst(p.x, p.y, '#ff6a3d', 12, 120);
      if (ev.source === 'burn' || ev.source === 'resonance') sfx.burn(); else sfx.hurt();
    } else if (ev.type === 'heal' && ev.amount > 0) {
      const p = heroPoint(ev.side);
      floater(p.x, p.y - 46, `+${ev.amount} ♥`, '#6fe08a', 28); sfx.heal();
    } else if (ev.type === 'shieldGain') {
      const p = heroPoint(ev.side);
      floater(p.x, p.y - 46, `⛨ +${ev.amount}`, '#8ad8ff', 26); sfx.shield();
    } else if (ev.type === 'creatureDamage') {
      const p = lanePoint(ev.side, ev.lane);
      floater(p.x, p.y - 60, `-${ev.amount}`, '#ffb59a', 26);
      burst(p.x, p.y, '#ff8a5c', 10, 100);
      const anim = ui.cardAnim.get(ev.uid) || { t: 1, fromX: 0, fromY: 0, fromW: BOARD_W, fromH: BOARD_H };
      anim.flash = 1; ui.cardAnim.set(ev.uid, anim);
    } else if (ev.type === 'creatureDeath') {
      const p = lanePoint(ev.side, ev.lane);
      floater(p.x, p.y, '✕', '#ffffff', 34);
      burst(p.x, p.y, '#c9b8ff', 22, 160); sfx.death();
      log(`${CARD_BY_ID[ev.cardId].name} is destroyed.`);
    } else if (ev.type === 'attack') {
      ui.lunge = { uid: ev.uid, t: 0 }; sfx.strike();
    } else if (ev.type === 'draw' && ev.side === 'you') {
      sfx.draw();
    } else if (ev.type === 'grow') {
      const p = lanePoint(ev.side, ev.lane);
      floater(p.x, p.y - 60, `+${ev.amount}/+${ev.amount}`, '#6fe08a', 26); sfx.heal();
    } else if (ev.type === 'energy' && ev.side === 'you') {
      floater(90, 470, `+${ev.amount} energy`, '#8ad8ff', 22);
    } else if (ev.type === 'log') {
      log(ev.text);
    }
  }
  ui.intent = game && !game.winner ? vexIntent(game) : '';
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function startDuel(difficulty) {
  ui.difficulty = difficulty;
  game = createGame((Date.now() % 90000) + 1, difficulty);
  const info = difficultyInfo(difficulty);
  game.vex.hp = info.heroHp; game.vex.maxHp = info.heroHp;
  aiRand = makeRandom(Date.now() % 100000 + 5);
  ui.screen = 'table'; ui.phase = 'player'; ui.selected = -1; ui.targetLanes = null;
  ui.logLines = [`Duel vs Vex (${info.label}). She has ${info.heroHp} ♥.`];
  ui.banner = null; ui.vexReveal = null; busy = false;
  ui.intent = vexIntent(game);
  showBanner('YOUR TURN', 'Play cards, then END TURN to strike', '#ffd76a');
  sfx.turn();
  say('Duel started. Click a card in your hand, then a glowing lane.');
}

function refreshTargets() {
  ui.targetLanes = null;
  if (ui.selected < 0 || !game) return;
  const inst = game.you.hand[ui.selected];
  if (!inst) { ui.selected = -1; return; }
  const need = cardNeeds(inst.cardId);
  if (need === 'lane') {
    ui.targetLanes = [0, 1, 2].filter((l) => !game.you.board[l]).map((lane) => ({ side: 'you', lane }));
  } else if (need === 'enemyCreature') {
    ui.targetLanes = [0, 1, 2].filter((l) => game.vex.board[l]).map((lane) => ({ side: 'vex', lane }));
  } else if (need === 'friendlyCreature') {
    ui.targetLanes = [0, 1, 2].filter((l) => game.you.board[l]).map((lane) => ({ side: 'you', lane }));
  }
}

function selectHand(index) {
  if (busy || ui.phase !== 'player' || !game || game.winner) return;
  const inst = game.you.hand[index];
  if (!inst) return;
  if (!canPlay(game, 'you', index)) {
    const card = CARD_BY_ID[inst.cardId];
    floater(615, 462, card.cost > game.you.energy ? `Needs ${card.cost} energy` : 'No valid target', '#ff9a7a', 22);
    sfx.click();
    return;
  }
  ui.selected = ui.selected === index ? -1 : index;
  sfx.select();
  refreshTargets();
  // Targetless spells cast on the second click / immediately via Enter; a
  // single click selects, clicking the card again casts it.
  if (ui.selected === index && cardNeeds(inst.cardId) === 'none' && selectHand.armed === index) {
    castSelected(null);
    selectHand.armed = -1;
  } else {
    selectHand.armed = cardNeeds(inst.cardId) === 'none' ? index : -1;
    if (cardNeeds(inst.cardId) === 'none') log('Click the spell again to cast it.');
  }
}

function castSelected(target) {
  if (ui.selected < 0) return;
  const events = playCard(game, 'you', ui.selected, target);
  ui.selected = -1; ui.targetLanes = null; selectHand.armed = -1;
  if (!events) return;
  presentEvents(events, 'you');
  afterAction();
}

function afterAction() {
  if (game.winner) finishDuel();
}

async function endTurn() {
  if (busy || ui.phase !== 'player' || !game || game.winner) return;
  busy = true; ui.selected = -1; ui.targetLanes = null;
  ui.phase = 'strike';
  log('Your creatures strike!');
  presentEvents(strikePhase(game, 'you'), 'you');
  await wait(950);
  if (game.winner) { finishDuel(); busy = false; return; }

  ui.phase = 'vex';
  const vexEvents = [];
  beginTurn(game, 'vex', vexEvents);
  presentEvents(vexEvents, 'vex');
  ui.intent = vexIntent(game);
  showBanner("VEX'S TURN", ui.intent, '#ff8a5c');
  sfx.turn();
  await wait(800);
  // She plays face-up, one card at a time.
  for (let guard = 0; guard < 10 && !game.winner; guard++) {
    const peek = game.vex.hand
      .map((inst, i) => ({ inst, i }))
      .filter(({ i }) => canPlay(game, 'vex', i));
    if (!peek.length) break;
    const events = vexPlayOne(game, aiRand);
    if (!events) break;
    const played = events.find((e) => e.type === 'vexPlays');
    if (played) ui.vexReveal = makeInstance(played.cardId);
    await wait(620);
    ui.vexReveal = null;
    presentEvents(events.filter((e) => e.type !== 'vexPlays'), 'vex');
    await wait(560);
  }
  if (game.winner) { finishDuel(); busy = false; return; }
  log("Vex's creatures strike!");
  presentEvents(strikePhase(game, 'vex'), 'vex');
  await wait(950);
  if (game.winner) { finishDuel(); busy = false; return; }

  game.turn += 1;
  const yourEvents = [];
  beginTurn(game, 'you', yourEvents);
  presentEvents(yourEvents, 'you');
  ui.phase = 'player';
  ui.intent = vexIntent(game);
  showBanner('YOUR TURN', `Turn ${game.turn} — energy ${game.you.energy}`, '#ffd76a');
  sfx.turn();
  say(`Your turn ${game.turn}. Energy ${game.you.energy}.`);
  busy = false;
}

function finishDuel() {
  ui.screen = 'over'; ui.phase = 'over'; ui.vexReveal = null;
  if (game.winner === 'you') { sfx.win(); showBanner('VICTORY!', '', '#ffd76a'); }
  else if (game.winner === 'vex') sfx.lose();
  if (!shot) saveResult(game.winner === 'you', game.turn);
  say(game.winner === 'you' ? 'Victory!' : game.winner === 'vex' ? 'Defeat.' : 'A drawn duel.');
}

// ---- input ---------------------------------------------------------------
function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) / rect.width * W,
           y: (event.clientY - rect.top) / rect.height * H };
}
function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

canvas.addEventListener('pointermove', (event) => {
  const p = toGameCoords(event);
  ui.hoverHand = -1;
  if (ui.screen === 'table' && game) {
    for (let i = game.you.hand.length - 1; i >= 0; i--) {
      if (inRect(p, handCardRect(i, game.you.hand.length))) { ui.hoverHand = i; break; }
    }
  }
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toGameCoords(event);
  if (ui.help) { ui.help = false; return; }
  if (ui.paused) { ui.paused = false; return; }
  if (ui.screen === 'title') {
    for (const b of ui.titleButtons) {
      if (!inRect(p, b)) continue;
      if (b.id.startsWith('diff:')) { ui.difficulty = b.id.slice(5); sfx.click(); }
      else if (b.id === 'start') startDuel(ui.difficulty);
      return;
    }
    return;
  }
  if (ui.screen === 'over') {
    if (ui.endButton && inRect(p, ui.endButton)) startDuel(ui.difficulty);
    return;
  }
  if (!game) return;
  for (const b of SMALL_BUTTONS) {
    if (!inRect(p, b)) continue;
    if (b.id === 'help') ui.help = true;
    if (b.id === 'pause') ui.paused = true;
    if (b.id === 'mute') { ui.muted = !ui.muted; setMuted(ui.muted); }
    sfx.click();
    return;
  }
  if (inRect(p, END_TURN_RECT)) { endTurn(); return; }
  // lane / target click
  if (ui.selected >= 0 && ui.targetLanes) {
    for (const t of ui.targetLanes) {
      if (inRect(p, boardCardRect(t.side, t.lane))) { castSelected(t); return; }
    }
  }
  for (let i = game.you.hand.length - 1; i >= 0; i--) {
    if (inRect(p, handCardRect(i, game.you.hand.length))) { selectHand(i); return; }
  }
  ui.selected = -1; ui.targetLanes = null;
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { ui.help = !ui.help; return; }
  if (ui.help) { ui.help = false; return; }
  if (key === 'p' && ui.screen === 'table') { ui.paused = !ui.paused; return; }
  if (key === 'm') { ui.muted = !ui.muted; setMuted(ui.muted); return; }
  if (ui.screen === 'title') {
    if (key === 'enter' || key === ' ') startDuel(ui.difficulty);
    if (key === '1') ui.difficulty = 'easy';
    if (key === '2') ui.difficulty = 'normal';
    if (key === '3') ui.difficulty = 'hard';
    return;
  }
  if (ui.screen === 'over') {
    if (key === 'r' || key === 'enter') startDuel(ui.difficulty);
    return;
  }
  if (!game || busy) return;
  if (key >= '1' && key <= '7') { selectHand(Number(key) - 1); return; }
  const laneKeys = { q: 0, w: 1, e: 2 };
  if (key in laneKeys && ui.selected >= 0 && ui.targetLanes) {
    const target = ui.targetLanes.find((t) => t.lane === laneKeys[key]);
    if (target) castSelected(target);
    return;
  }
  if (key === 'enter' || key === ' ') {
    if (ui.selected >= 0 && game.you.hand[ui.selected] &&
        cardNeeds(game.you.hand[ui.selected].cardId) === 'none') castSelected(null);
    else endTurn();
  }
  if (key === 'escape') { ui.selected = -1; ui.targetLanes = null; }
});

// ---- boot: screenshot state or title --------------------------------------
if (shot) {
  const state = shotState(shot, seedParam);
  game = state.game;
  ui.screen = state.screen;
  ui.phase = state.screen === 'over' ? 'over' : 'player';
  ui.difficulty = game.difficulty;
  ui.logLines = state.log || ['Duel vs Vex (Normal). She has 24 ♥.'];
  ui.intent = game.winner ? 'The duel is decided.' : vexIntent(game);
  if (state.banner) ui.banner = state.banner;
  if (shot === 'cover') {
    // A couple of live floaters so the cover shows the game mid-action.
    ui.floaters.push({ x: 116, y: 104, text: '-2 ♥', color: '#ffd76a', size: 30, t: 0.25 });
    ui.floaters.push({ x: LANE_X[0], y: 96, text: '-3', color: '#ffb59a', size: 26, t: 0.4 });
  }
} else {
  game = createGame(7, 'normal'); // backdrop state for the title fan
  ui.screen = 'title';
}

// ---- render loop ------------------------------------------------------------
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!ui.paused && !shot) {
    if (ui.banner) { ui.banner.t += dt / 1.6; if (ui.banner.t >= 1) ui.banner = null; }
    for (const f of ui.floaters) f.t += dt / 1.15;
    ui.floaters = ui.floaters.filter((f) => f.t < 1);
    for (const p of ui.particles) {
      p.t += dt / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    }
    ui.particles = ui.particles.filter((p) => p.t < 1);
    for (const [uid, anim] of ui.cardAnim) {
      anim.t = Math.min(1, anim.t + dt / 0.45);
      if (anim.flash) anim.flash = Math.max(0, anim.flash - dt * 2.2);
      if (anim.t >= 1 && !anim.flash) ui.cardAnim.delete(uid);
    }
    if (ui.lunge) { ui.lunge.t += dt / 0.5; if (ui.lunge.t >= 1) ui.lunge = null; }
  }
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0e1a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  if (ui.screen === 'title') drawTitle(ctx, ui, now);
  else if (ui.screen === 'over') drawEndScreen(ctx, game, ui, now);
  else drawTable(ctx, game, ui, now);
  if (ui.help) drawHelp(ctx, ui);
  if (ui.paused) drawPaused(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
void isMuted;
