# Gilded Reef — Duel of Tides

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/DigitalDreams-Px/card-game-dec18/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/DigitalDreams-Px/card-game-dec18/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A complete, original card duel for the desktop browser. Commit cards to each
clash, ride the rotating trump current, chain pairs, flushes and runs, trigger
suit powers, and read Captain Mirelle's telegraphed intent before she reads
yours. First to sink the other duelist from 30 life takes the reef.

![The reef table mid-duel](screenshots/1-table.jpg)

## How to play

- Each round, click cards in your hand (or press **1–7**) to commit up to 4,
  spending energy ◆ equal to each card's gold cost coin. Press **Space** to clash.
- The higher total strength deals the difference as damage; a tie costs both
  duelists 1 life.
- **The current:** one suit is trump each round — its cards get **+3 power**.
  It rotates Tide → Coral → Pearl → Sun, so plan a round ahead.
- **Combos stack:** pair +4, triple +9, three of a suit (flush) +6,
  run of 3 +5, run of 4 +8.
- **Suit powers** fire for the clash winner: Tide draws a card, Coral deals
  +2 damage, Pearl heals 3 life, Sun grants +1 energy next round.
- Energy grows from 4 to 7 as rounds pass; you draw 2 cards a round and may
  **swap** one card per round (**S**) for a fresh draw.
- Mirelle's intent chip (Aggressive / Guarding / Greedy / Desperate) tells you
  how she will play — counter it. Three difficulties: Calm, Storm, Tempest.
- Keys: **Space** clash · **S** swap · **H** help · **M** sound · **R** restart.

## Run it

No build step, no dependencies, no network requests — all art is procedural
SVG/CSS/canvas and all sound is procedural WebAudio.

```sh
node serve.ts          # then open http://localhost:8080
# or simply open game/index.html in desktop Chrome
```

Hand the entry in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshot staging for deterministic captures: `game/index.html?screen=game`,
`?screen=title`, `?screen=win`, `?screen=loss` (see `shots.json`).

## Structure

- `game/index.html` — page shell: duelist bars, reef table, overlays
- `game/styles.css` — deep-sea table, gilded cards, suit colours
- `game/js/cards.js` — the four reef suits, deck, costs, combos, trump current
- `game/js/engine.js` — match state, energy, clash resolution, suit effects, score
- `game/js/opponent.js` — Captain Mirelle: telegraphed intent + subset-search AI
- `game/js/audio.js` — procedural WebAudio card/clash/win sounds
- `game/js/render.js` — SVG suit art, card elements, table rendering, animated sea
- `game/js/main.js` — game flow, keyboard/mouse input, screenshot staging
- `main.ts` — entry hand-in (dossier) · `serve.ts` — local static server
- `vendor/makefun-game.ts` — vendored make.fun library, unchanged

## Licence

MIT — see [LICENSE](LICENSE).
