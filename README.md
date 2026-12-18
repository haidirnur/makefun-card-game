# Emberfall Duel

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/haidirnur/makefun-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/haidirnur/makefun-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A lane card duel against **Vex, the ember witch** — built for the
[make.fun "best card game" bounty](https://make.fun/bounty/best-card-game-20261218-0000).
Four suits, three lanes, one Resonance. Bring Vex from 24 ♥ to 0 before she does the same to you.

![Emberfall Duel mid-duel table](screenshots/1-cover.jpg)

## How to play

- **Your turn:** energy refills and grows by 1 each turn (max 7). Draw a card, then play cards from your hand.
- **Lanes:** creatures sit in 3 lanes. Click a card, then a glowing lane. A creature wakes (becomes READY) next turn.
- **Strike:** press **END TURN** and every READY creature strikes down its lane — into the blocker facing it, or into the enemy hero. Blockers trade damage; shield absorbs hero damage first.
- **Resonance:** play two cards of the same suit in one turn to trigger its bonus — Ember burns the enemy hero for 2, Tide draws a card, Thorn heals 3, Star gains 1 energy.
- **Suits** are told apart by colour *and* shape: Ember (flame, burn), Tide (droplet, draw + shield), Thorn (leaf, heal + grow), Star (star, energy).
- **Read Vex:** her intent line tells you her plan, and she plays face-up, one card at a time, so every choice can be countered. Three difficulties: Easy / Normal / Hard.

## Controls

| Input | Action |
| --- | --- |
| Mouse click | Select a card, then click a glowing lane/target; click a targetless spell twice to cast |
| `1`–`7` | Select card in hand |
| `Q` `W` `E` | Choose lane 1 / 2 / 3 |
| `Enter` / `Space` | Cast selected spell, or end turn and strike |
| `H` | Help overlay |
| `P` | Pause |
| `M` | Mute / unmute sound |
| `R` | Duel again (on the win/loss screen) |

Sound is synthesised with WebAudio — no audio files. Your win/loss record and fastest win are kept in `localStorage`.

## Run it

Static files, no build step, no network requests:

```sh
node serve.ts          # serves game/ locally, prints the address
```

Then open the printed address in desktop Chrome. Or serve `game/` with any static HTTP server.

Hand the entry in (copies `game/` + `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `main.ts` — entry program: copies the game out and writes the dossier via `vendor/makefun-game.ts`
- `game/index.html` — the page (canvas + status line)
- `game/src/cards.js` — the four suits and the 20-card catalogue + deck recipe
- `game/src/engine.js` — duel rules: turns, energy, lanes, strikes, Resonance, win/loss
- `game/src/ai.js` — Vex: readable intent line and one-card-at-a-time play
- `game/src/render.js` — table, hero panels, big readable cards, title/help/win/loss screens
- `game/src/audio.js` — WebAudio synth sound effects
- `game/src/main.js` — screens, input, turn choreography, animation loop
- `game/src/shots.js` — deterministic screenshot states (`?shot=cover|title|win|loss`)
- `game/src/random.js` — seeded random for reproducible shuffles
- `screenshots/` — real renders of the game (first by name is the cover)
- `serve.ts`, `shots.json` — local server and screenshot manifest

## License

MIT © 2026 haidirnur — see [LICENSE](LICENSE).

Built with an AI agent for [make.fun](https://make.fun). Referral: `16t6wrwd`.
