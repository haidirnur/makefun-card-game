// Deterministic screenshot states (?shot=cover|title|win|loss&seed=N).
// Each builds a real game through the engine, then arranges a rich, honest
// mid-duel table so the screenshots show the game exactly as it plays.

import { createGame, makeInstance } from './engine.js';

function setHand(side, cardIds) {
  side.hand = cardIds.map((id) => makeInstance(id));
}
function setBoard(side, cardIds) {
  side.board = cardIds.map((id) => {
    if (!id) return null;
    const inst = makeInstance(id);
    inst.ready = true;
    return inst;
  });
}

export function shotState(name, seed = 7) {
  const game = createGame(seed, 'normal');
  if (name === 'title') return { screen: 'title', game };
  if (name === 'cover' || name === 'play') {
    game.turn = 5;
    game.you.hp = 17; game.you.shield = 3; game.you.energy = 4; game.you.maxEnergy = 6;
    game.vex.hp = 14; game.vex.shield = 2; game.vex.energy = 2; game.vex.maxEnergy = 6;
    setBoard(game.you, ['thorn-stag', 'ash-hound', 'reef-guard']);
    game.you.board[1].hp = 1; // wounded, shows red HP badge
    setBoard(game.vex, ['magma-brute', null, 'wave-rider']);
    game.vex.board[0].hp = 2;
    setHand(game.you, ['cinder-imp', 'emberfall', 'comet-knight', 'second-bloom', 'spark-fox']);
    setHand(game.vex, ['flare-bolt', 'briar-cub', 'tidal-veil', 'spark-fox']);
    game.you.deck = game.you.deck.slice(0, 14);
    game.vex.deck = game.vex.deck.slice(0, 13);
    return { screen: 'table', game, banner: { title: 'EMBER RESONANCE!', sub: 'Second Ember card this turn — Vex burns for 2', color: '#ff8a5c', t: 0.3 },
             log: ['You played Cinder Imp — burn 1.', 'EMBER RESONANCE! Vex burns for 2.', 'Vex intends to block Lane 2.'] };
  }
  if (name === 'win') {
    game.turn = 8;
    game.you.hp = 11; game.you.shield = 2; game.you.energy = 3; game.you.maxEnergy = 7;
    game.vex.hp = 0; game.winner = 'you'; game.phase = 'over';
    setBoard(game.you, ['comet-knight', 'nova-drake', 'thorn-stag']);
    setBoard(game.vex, [null, 'ash-hound', null]);
    setHand(game.you, ['starlight', 'briar-cub', 'flare-bolt']);
    setHand(game.vex, ['tidal-veil', 'cinder-imp']);
    game.you.deck = game.you.deck.slice(0, 9); game.vex.deck = game.vex.deck.slice(0, 8);
    return { screen: 'over', game, log: ['Nova Drake strikes for 7!', 'Vex falls to 0 ♥.'] };
  }
  if (name === 'loss') {
    game.turn = 9;
    game.you.hp = 0; game.vex.hp = 6; game.vex.shield = 0;
    game.winner = 'vex'; game.phase = 'over';
    game.you.energy = 0; game.you.maxEnergy = 7;
    setBoard(game.you, [null, 'mist-sprite', null]);
    setBoard(game.vex, ['magma-brute', 'comet-knight', 'ash-hound']);
    setHand(game.you, ['emberfall', 'elder-oak']);
    setHand(game.vex, ['flare-bolt', 'second-bloom', 'spark-fox']);
    game.you.deck = game.you.deck.slice(0, 7); game.vex.deck = game.vex.deck.slice(0, 8);
    return { screen: 'over', game, log: ['Magma Brute strikes for 5!', 'You fall to 0 ♥.'] };
  }
  return { screen: 'title', game };
}
