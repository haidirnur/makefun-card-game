// Duel rules for Emberfall Duel. Pure state transitions: the UI animates the
// event list each action returns, and headless tests drive whole games through here.
//
// A turn: energy refills (growing to a cap), draw a card, play cards into 3 lanes,
// then every READY creature you own strikes down its lane — into the opposing
// creature if one blocks, otherwise into the enemy hero. Creatures played this
// turn are not ready yet, so a fresh blocker always gets one turn to matter.
// Playing a second card of the same suit in one turn triggers that suit's Resonance.

import { CARD_BY_ID, DECK_RECIPE, HERO_HP, LANES, MAX_ENERGY, MAX_HAND } from './cards.js';
import { makeRandom, shuffle } from './random.js';

let uidCounter = 1;

export function makeInstance(cardId) {
  const base = CARD_BY_ID[cardId];
  return { uid: uidCounter++, cardId, atk: base.atk || 0, hp: base.hp || 0, maxHp: base.hp || 0, ready: false, shieldPip: 0 };
}

function makeSide(name, rand) {
  return {
    name, hp: HERO_HP, maxHp: HERO_HP, shield: 0,
    energy: 0, maxEnergy: 2,
    deck: shuffle(DECK_RECIPE, rand), hand: [], board: [null, null, null],
    suitsThisTurn: {}, fatigue: 0,
  };
}

export function createGame(seed = 1, difficulty = 'normal') {
  uidCounter = 1;
  const rand = makeRandom(seed * 7919 + 13);
  const game = {
    seed, difficulty, turn: 1, phase: 'player', winner: null,
    you: makeSide('You', rand), vex: makeSide('Vex', rand),
    log: [], lastEvents: [],
  };
  drawCards(game, 'you', 4);
  drawCards(game, 'vex', 4);
  beginTurn(game, 'you');
  game.log.push('Your move. Play cards, then END TURN to strike.');
  return game;
}

export function other(side) { return side === 'you' ? 'vex' : 'you'; }

export function drawCards(game, side, count, events = []) {
  const s = game[side];
  for (let i = 0; i < count; i++) {
    if (s.deck.length === 0) {
      s.fatigue += 1;
      damageHero(game, side, s.fatigue, events, 'fatigue');
      events.push({ type: 'log', text: `${s.name} is out of cards and takes ${s.fatigue} fatigue.` });
      continue;
    }
    const cardId = s.deck.pop();
    if (s.hand.length >= MAX_HAND) {
      events.push({ type: 'log', text: `${s.name}'s hand is full — a card burns away.` });
      continue;
    }
    s.hand.push(makeInstance(cardId));
    events.push({ type: 'draw', side });
  }
  return events;
}

export function beginTurn(game, side, events = []) {
  const s = game[side];
  s.maxEnergy = Math.min(MAX_ENERGY, s.maxEnergy + 1);
  s.energy = s.maxEnergy;
  s.suitsThisTurn = {};
  for (const c of s.board) if (c) c.ready = true;
  if (game.turn > 1 || side === 'vex') drawCards(game, side, 1, events);
  return events;
}

export function damageHero(game, side, amount, events, source = 'hit') {
  const s = game[side];
  let left = amount;
  if (s.shield > 0) {
    const absorbed = Math.min(s.shield, left);
    s.shield -= absorbed; left -= absorbed;
    if (absorbed > 0) events.push({ type: 'shieldHit', side, amount: absorbed });
  }
  if (left > 0) s.hp -= left;
  events.push({ type: 'heroDamage', side, amount, through: left, source });
  checkWinner(game, events);
}

export function healHero(game, side, amount, events) {
  const s = game[side];
  const healed = Math.min(amount, s.maxHp - s.hp);
  s.hp += healed;
  events.push({ type: 'heal', side, amount: healed });
}

function checkWinner(game, events) {
  if (game.winner) return;
  if (game.vex.hp <= 0 && game.you.hp > 0) game.winner = 'you';
  else if (game.you.hp <= 0 && game.vex.hp > 0) game.winner = 'vex';
  else if (game.you.hp <= 0 && game.vex.hp <= 0) game.winner = 'draw';
  if (game.winner) {
    game.phase = 'over';
    events.push({ type: 'gameOver', winner: game.winner });
  }
}

function applyEffect(game, side, effect, target, events) {
  if (!effect) return;
  const foe = other(side);
  if (effect.burnHero) damageHero(game, foe, effect.burnHero, events, 'burn');
  if (effect.blastAll) {
    for (let lane = 0; lane < LANES; lane++) {
      const c = game[foe].board[lane];
      if (c) hurtCreature(game, foe, lane, effect.blastAll, events);
    }
  }
  if (effect.burnCreature && target && target.lane !== undefined) {
    hurtCreature(game, target.side, target.lane, effect.burnCreature, events);
  }
  if (effect.grow && target && target.lane !== undefined) {
    const c = game[target.side].board[target.lane];
    if (c) { c.atk += effect.grow; c.hp += effect.grow; c.maxHp += effect.grow;
             events.push({ type: 'grow', side: target.side, lane: target.lane, amount: effect.grow }); }
  }
  if (effect.draw) drawCards(game, side, effect.draw, events);
  if (effect.heal) healHero(game, side, effect.heal, events);
  if (effect.shield) { game[side].shield += effect.shield; events.push({ type: 'shieldGain', side, amount: effect.shield }); }
  if (effect.energy) { game[side].energy += effect.energy; events.push({ type: 'energy', side, amount: effect.energy }); }
}

export function hurtCreature(game, side, lane, amount, events) {
  const c = game[side].board[lane];
  if (!c) return;
  c.hp -= amount;
  events.push({ type: 'creatureDamage', side, lane, amount, uid: c.uid });
  if (c.hp <= 0) {
    game[side].board[lane] = null;
    events.push({ type: 'creatureDeath', side, lane, uid: c.uid, cardId: c.cardId });
  }
}

// What a card in hand needs before it can be played: a lane, a target, or nothing.
export function cardNeeds(cardId) {
  const card = CARD_BY_ID[cardId];
  if (card.kind === 'creature') return 'lane';
  if (card.effect && card.effect.burnCreature) return 'enemyCreature';
  if (card.effect && card.effect.grow) return 'friendlyCreature';
  return 'none';
}

export function canPlay(game, side, handIndex) {
  const s = game[side];
  const inst = s.hand[handIndex];
  if (!inst || game.winner) return false;
  const card = CARD_BY_ID[inst.cardId];
  if (card.cost > s.energy) return false;
  const need = cardNeeds(inst.cardId);
  if (need === 'lane') return s.board.some((c) => !c);
  if (need === 'enemyCreature') return game[other(side)].board.some(Boolean);
  if (need === 'friendlyCreature') return s.board.some(Boolean);
  return true;
}

// Play hand[handIndex] for `side`. target = {lane} for creatures/grow/burnCreature
// (target.side says whose board). Returns events, or null if illegal.
export function playCard(game, side, handIndex, target = null) {
  if (!canPlay(game, side, handIndex)) return null;
  const s = game[side];
  const inst = s.hand[handIndex];
  const card = CARD_BY_ID[inst.cardId];
  const need = cardNeeds(inst.cardId);
  if (need === 'lane' && (!target || s.board[target.lane])) return null;
  if ((need === 'enemyCreature' || need === 'friendlyCreature') &&
      (!target || !game[target.side].board[target.lane])) return null;

  const events = [];
  s.energy -= card.cost;
  s.hand.splice(handIndex, 1);
  events.push({ type: 'play', side, cardId: card.id, lane: target ? target.lane : -1, uid: inst.uid });

  if (card.kind === 'creature') {
    inst.ready = false;
    s.board[target.lane] = inst;
    applyEffect(game, side, card.onPlay, null, events);
  } else {
    applyEffect(game, side, card.effect, target, events);
  }

  // Resonance: the second card of a suit in one turn sings.
  s.suitsThisTurn[card.suit] = (s.suitsThisTurn[card.suit] || 0) + 1;
  if (s.suitsThisTurn[card.suit] === 2 && !game.winner) {
    events.push({ type: 'resonance', side, suit: card.suit });
    if (card.suit === 'ember') damageHero(game, other(side), 2, events, 'resonance');
    if (card.suit === 'tide') drawCards(game, side, 1, events);
    if (card.suit === 'thorn') healHero(game, side, 3, events);
    if (card.suit === 'star') { s.energy += 1; events.push({ type: 'energy', side, amount: 1 }); }
  }
  game.lastEvents = events;
  return events;
}

// Every ready creature of `side` strikes down its lane. Blockers trade damage.
export function strikePhase(game, side) {
  const events = [];
  const foe = other(side);
  for (let lane = 0; lane < LANES; lane++) {
    if (game.winner) break;
    const attacker = game[side].board[lane];
    if (!attacker || !attacker.ready) continue;
    attacker.ready = false;
    const blocker = game[foe].board[lane];
    events.push({ type: 'attack', side, lane, uid: attacker.uid, blocked: Boolean(blocker) });
    if (blocker) {
      const back = blocker.atk;
      hurtCreature(game, foe, lane, attacker.atk, events);
      if (game[side].board[lane] === attacker) hurtCreature(game, side, lane, back, events);
    } else {
      damageHero(game, foe, attacker.atk, events, 'strike');
    }
  }
  game.lastEvents = events;
  return events;
}

export function boardPower(sideState) {
  return sideState.board.reduce((sum, c) => sum + (c ? c.atk + c.hp : 0), 0);
}

export function readyDamage(sideState) {
  return sideState.board.reduce((sum, c) => sum + (c && c.ready ? c.atk : 0), 0);
}
