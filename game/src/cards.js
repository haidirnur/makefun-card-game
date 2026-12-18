// Card catalogue: four suits told apart by colour AND shape.
// Ember = flame (burn), Tide = droplet (draw + shield), Thorn = leaf (heal + grow),
// Star = star (energy + copies of power). Every card is original to Emberfall Duel.

export const SUITS = {
  ember: { name: 'Ember', shape: 'flame', color: '#ff6a3d', deep: '#8f2d12', glow: '#ffb37a',
           resonance: 'Resonance: burn the enemy hero for 2.' },
  tide:  { name: 'Tide', shape: 'drop', color: '#38b6e8', deep: '#125a7d', glow: '#a5e3ff',
           resonance: 'Resonance: draw a card.' },
  thorn: { name: 'Thorn', shape: 'leaf', color: '#5fce62', deep: '#22662b', glow: '#c2f2b8',
           resonance: 'Resonance: heal your hero for 3.' },
  star:  { name: 'Star', shape: 'star', color: '#ffc93d', deep: '#8a5f10', glow: '#ffe9a8',
           resonance: 'Resonance: gain 1 energy.' },
};

// kind: 'creature' sits in a lane with atk/hp. kind: 'spell' resolves at once.
// effect keys are interpreted by engine.js: burnHero, burnCreature, draw, heal, shield,
// grow (buff a friendly creature), energy, blastAll (hit every enemy creature).
export const CARDS = [
  { id: 'cinder-imp',   name: 'Cinder Imp',   suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1,
    text: 'On play: burn hero 1.', onPlay: { burnHero: 1 }, art: 'imp' },
  { id: 'ash-hound',    name: 'Ash Hound',    suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2,
    text: 'A loyal spark with teeth.', art: 'hound' },
  { id: 'magma-brute',  name: 'Magma Brute',  suit: 'ember', kind: 'creature', cost: 4, atk: 5, hp: 4,
    text: 'On play: burn hero 2.', onPlay: { burnHero: 2 }, art: 'brute' },
  { id: 'emberfall',    name: 'Emberfall',    suit: 'ember', kind: 'spell', cost: 3,
    text: 'Burn every enemy creature for 2.', effect: { blastAll: 2 }, art: 'rain' },
  { id: 'flare-bolt',   name: 'Flare Bolt',   suit: 'ember', kind: 'spell', cost: 2,
    text: 'Burn a creature for 3.', effect: { burnCreature: 3 }, art: 'bolt' },

  { id: 'mist-sprite',  name: 'Mist Sprite',  suit: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 2,
    text: 'On play: draw a card.', onPlay: { draw: 1 }, art: 'sprite' },
  { id: 'reef-guard',   name: 'Reef Guard',   suit: 'tide', kind: 'creature', cost: 2, atk: 1, hp: 5,
    text: 'On play: gain 2 shield.', onPlay: { shield: 2 }, art: 'guard' },
  { id: 'wave-rider',   name: 'Wave Rider',   suit: 'tide', kind: 'creature', cost: 3, atk: 3, hp: 3,
    text: 'On play: draw a card.', onPlay: { draw: 1 }, art: 'rider' },
  { id: 'tidal-veil',   name: 'Tidal Veil',   suit: 'tide', kind: 'spell', cost: 2,
    text: 'Gain 5 shield. Draw a card.', effect: { shield: 5, draw: 1 }, art: 'veil' },
  { id: 'undertow',     name: 'Undertow',     suit: 'tide', kind: 'spell', cost: 3,
    text: 'Burn a creature for 4.', effect: { burnCreature: 4 }, art: 'wave' },

  { id: 'briar-cub',    name: 'Briar Cub',    suit: 'thorn', kind: 'creature', cost: 1, atk: 1, hp: 3,
    text: 'On play: heal hero 2.', onPlay: { heal: 2 }, art: 'cub' },
  { id: 'thorn-stag',   name: 'Thorn Stag',   suit: 'thorn', kind: 'creature', cost: 3, atk: 3, hp: 4,
    text: 'On play: heal hero 2.', onPlay: { heal: 2 }, art: 'stag' },
  { id: 'elder-oak',    name: 'Elder Oak',    suit: 'thorn', kind: 'creature', cost: 5, atk: 4, hp: 7,
    text: 'On play: heal hero 4.', onPlay: { heal: 4 }, art: 'oak' },
  { id: 'wild-growth',  name: 'Wild Growth',  suit: 'thorn', kind: 'spell', cost: 2,
    text: 'A friendly creature gets +2/+2.', effect: { grow: 2 }, art: 'sprout' },
  { id: 'second-bloom', name: 'Second Bloom', suit: 'thorn', kind: 'spell', cost: 2,
    text: 'Heal hero 5. Draw a card.', effect: { heal: 5, draw: 1 }, art: 'bloom' },

  { id: 'spark-fox',    name: 'Spark Fox',    suit: 'star', kind: 'creature', cost: 2, atk: 2, hp: 2,
    text: 'On play: gain 1 energy.', onPlay: { energy: 1 }, art: 'fox' },
  { id: 'comet-knight', name: 'Comet Knight', suit: 'star', kind: 'creature', cost: 4, atk: 4, hp: 4,
    text: 'On play: gain 1 energy.', onPlay: { energy: 1 }, art: 'knight' },
  { id: 'nova-drake',   name: 'Nova Drake',   suit: 'star', kind: 'creature', cost: 6, atk: 7, hp: 6,
    text: 'The sky, falling on purpose.', art: 'drake' },
  { id: 'starlight',    name: 'Starlight',    suit: 'star', kind: 'spell', cost: 1,
    text: 'Gain 2 energy. Draw a card.', effect: { energy: 2, draw: 1 }, art: 'light' },
  { id: 'falling-star', name: 'Falling Star', suit: 'star', kind: 'spell', cost: 4,
    text: 'Burn a creature for 6.', effect: { burnCreature: 6 }, art: 'meteor' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// A 26-card duelling deck: cheap plays early, one drake as the finisher.
export const DECK_RECIPE = [
  'cinder-imp', 'cinder-imp', 'ash-hound', 'ash-hound', 'magma-brute', 'emberfall', 'flare-bolt',
  'mist-sprite', 'mist-sprite', 'reef-guard', 'wave-rider', 'wave-rider', 'tidal-veil', 'undertow',
  'briar-cub', 'briar-cub', 'thorn-stag', 'thorn-stag', 'elder-oak', 'wild-growth', 'second-bloom',
  'spark-fox', 'spark-fox', 'comet-knight', 'starlight', 'falling-star', 'nova-drake',
];

export const HERO_HP = 24;
export const LANES = 3;
export const MAX_HAND = 7;
export const MAX_ENERGY = 7;
