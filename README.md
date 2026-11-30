[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/suchonamehzabin8-maker/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/suchonamehzabin8-maker/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberwood — Survive the Forest

A complete 2D survival game that runs offline in a desktop browser from static
files. You are Rowan, a forager who wakes in a forest clearing with nothing but
a hatchet. Gather wood, stone and berries by day, build a campfire before dark
— its light is the only thing the shadow wolves fear — and raise a shelter to
rest and heal. Hunger drains, night hunts, and dawn is never guaranteed.

## How to play

- **WASD / arrow keys** — move
- **Mouse click or E** — gather wood, stone and berries; fight wolves
- **1** — build a campfire (5 wood, 3 stone)
- **2** — build a shelter (8 wood; rest near it to heal)
- **F** — eat a berry (+hunger)
- **P** — pause · **M** — mute

## What is in the game

- A day/night cycle with dusk, dawn, firelight and darkness
- Health and hunger readouts, a small inventory (wood, stone, berries)
- Gathering (trees, boulders, berry bushes that regrow) and building
  (campfire, shelter)
- Shadow wolves that hunt at night and keep clear of firelight
- Synthesised WebAudio sounds — chops, pickups, howls, fire crackle — no
  audio files, no network requests

## Run it

Serve `game/` with any static server — `node serve.ts` serves it on
http://localhost:8080 — and open `game/index.html` in desktop Chrome.

## Hand in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored `vendor/makefun-game.ts` library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

An entry for the make.fun best survival game bounty
(`best-survival-game-20261130-2200`). All art, sounds and code are original.
