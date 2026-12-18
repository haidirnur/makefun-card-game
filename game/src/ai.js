// Vex, the opponent. Her plan is readable on purpose: the UI shows her intent
// line before she acts, and she plays one card at a time so you can follow —
// and counter — every choice. Difficulty changes how sharply she values trades.

import { CARD_BY_ID } from './cards.js';
import { canPlay, cardNeeds, playCard, readyDamage } from './engine.js';

const DIFFICULTY = {
  easy:   { label: 'Easy',   blunder: 0.45, heroHp: 20 },
  normal: { label: 'Normal', blunder: 0.15, heroHp: 24 },
  hard:   { label: 'Hard',   blunder: 0.0,  heroHp: 27 },
};
export function difficultyInfo(name) { return DIFFICULTY[name] || DIFFICULTY.normal; }

// A plain-English read of what Vex is about to do, shown on the table.
export function vexIntent(game) {
  if (game.vex.energy === 0 && game.phase !== 'vex') return 'Vex watches your hand, saving her strength for her turn.';
  const incoming = readyDamage(game.vex);
  const yourThreat = readyDamage(game.you);
  const playable = game.vex.hand.filter((_, i) => canPlay(game, 'vex', i)).length;
  if (game.vex.hp <= 6) return 'Vex is cornered — expect healing and desperate blocks.';
  if (incoming >= game.you.hp + game.you.shield && incoming > 0)
    return `Vex smells lethal: ${incoming} damage is ready to strike!`;
  if (yourThreat >= 5) return `Vex fears your ${yourThreat} ready damage — she will block or burn.`;
  if (playable >= 2) return 'Vex is holding a combo — watch for a Resonance.';
  if (playable === 1) return 'Vex has one play in hand.';
  return 'Vex has no play — her board will simply strike.';
}

function laneScore(game, lane) {
  // Prefer empty lanes facing nothing (free hero damage next turn), then lanes
  // where her creature survives the trade, avoid feeding a bigger blocker.
  const mine = game.vex.board[lane];
  if (mine) return -Infinity;
  const foe = game.you.board[lane];
  if (!foe) return 6;
  return foe.atk >= 4 ? -2 : 2 - foe.atk * 0.4;
}

function spellScore(game, card) {
  const e = card.effect || {};
  let score = 0;
  if (e.burnCreature) {
    const targets = game.you.board.filter(Boolean);
    if (!targets.length) return -Infinity;
    const best = Math.max(...targets.map((c) => c.atk));
    const kills = targets.some((c) => c.hp <= e.burnCreature);
    score = best * 1.4 + (kills ? 3 : 0) - card.cost * 0.3;
  }
  if (e.blastAll) {
    const hits = game.you.board.filter(Boolean);
    if (!hits.length) return -Infinity;
    score = hits.reduce((s, c) => s + Math.min(c.hp, e.blastAll) + (c.hp <= e.blastAll ? 2.5 : 0), 0);
  }
  if (e.heal) score += game.vex.hp <= 10 ? e.heal * 1.2 : e.heal * 0.25;
  if (e.shield) score += readyDamage(game.you) >= 4 ? e.shield * 0.9 : e.shield * 0.4;
  if (e.draw) score += 1.6;
  if (e.energy) score += 1.2;
  if (e.grow) {
    if (!game.vex.board.some(Boolean)) return -Infinity;
    score += 3.2;
  }
  return score;
}

function creatureScore(game, card) {
  let score = card.atk * 1.15 + card.hp * 0.8 - card.cost * 0.55;
  const op = card.onPlay || {};
  if (op.burnHero) score += op.burnHero * (game.you.hp <= 6 ? 2.2 : 0.9);
  if (op.draw) score += 1.6;
  if (op.heal) score += game.vex.hp <= 10 ? op.heal : op.heal * 0.3;
  if (op.shield) score += op.shield * 0.5;
  if (op.energy) score += 1.1;
  // Resonance nudge: second card of a suit is worth more.
  if ((game.vex.suitsThisTurn[card.suit] || 0) === 1) score += 2.4;
  return score;
}

// Choose Vex's next single action, or null when she is done playing cards.
// `rand` lets easy/normal Vex occasionally blunder into a weaker line.
export function chooseVexAction(game, rand) {
  const options = [];
  game.vex.hand.forEach((inst, handIndex) => {
    if (!canPlay(game, 'vex', handIndex)) return;
    const card = CARD_BY_ID[inst.cardId];
    const need = cardNeeds(inst.cardId);
    if (need === 'lane') {
      let bestLane = -1, best = -Infinity;
      for (let lane = 0; lane < 3; lane++) {
        const s = laneScore(game, lane);
        if (s > best) { best = s; bestLane = lane; }
      }
      if (bestLane >= 0) options.push({ handIndex, target: { side: 'vex', lane: bestLane },
                                        score: creatureScore(game, card) + best * 0.35, card });
    } else if (need === 'enemyCreature') {
      let bestLane = -1, best = -Infinity;
      game.you.board.forEach((c, lane) => {
        if (!c) return;
        const s = c.atk * 1.4 + (c.hp <= (card.effect.burnCreature || 0) ? 3 : 0);
        if (s > best) { best = s; bestLane = lane; }
      });
      if (bestLane >= 0) options.push({ handIndex, target: { side: 'you', lane: bestLane },
                                        score: spellScore(game, card), card });
    } else if (need === 'friendlyCreature') {
      let bestLane = -1, best = -Infinity;
      game.vex.board.forEach((c, lane) => {
        if (c && c.atk > best) { best = c.atk; bestLane = lane; }
      });
      if (bestLane >= 0) options.push({ handIndex, target: { side: 'vex', lane: bestLane },
                                        score: spellScore(game, card), card });
    } else {
      options.push({ handIndex, target: null, score: spellScore(game, card), card });
    }
  });
  const viable = options.filter((o) => o.score > 0.4);
  if (!viable.length) return null;
  viable.sort((a, b) => b.score - a.score);
  const blunder = difficultyInfo(game.difficulty).blunder;
  if (viable.length > 1 && rand() < blunder) {
    return viable[Math.min(viable.length - 1, 1 + Math.floor(rand() * 2))];
  }
  return viable[0];
}

// Play one Vex action through the engine; returns its events or null if done.
export function vexPlayOne(game, rand) {
  const action = chooseVexAction(game, rand);
  if (!action) return null;
  const events = playCard(game, 'vex', action.handIndex, action.target);
  if (events) {
    events.unshift({ type: 'vexPlays', cardId: action.card.id, lane: action.target ? action.target.lane : -1 });
  }
  return events;
}
