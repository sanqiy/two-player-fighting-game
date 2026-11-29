# Ember Clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sanqiy/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sanqiy/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A two-player fighting game, built for the make.fun bounty
**"Make the best two-player fighting game"**
([bounty page](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)).

Two fighters share one keyboard on a dusk rooftop. Pick from four original
fighters — **Kestrel** (fast dash slashes), **Gromm** (heavy shockwaves),
**Vex** (spinning multi-hit kicks), **Lumen** (fireball zoning) — and fight
best-of-three rounds with health bars, a 60-second timer, blocking, meters
and a special move each.

## How to play

Serve the game locally and open it in a desktop browser:

```sh
node serve.ts   # http://localhost:8080
```

Or open `game/index.html` through any static server. The game makes no
network requests and needs no build step.

| | Player 1 | Player 2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Light attack | F | , |
| Heavy attack | G | . |
| Special (needs 50% meter) | H | / |

**Enter** — two players · **C** — fight the CPU · **Esc / P** — pause ·
**M** — mute. Meter builds as you deal and take hits.

## Files

- `game/` — the game itself: `index.html` plus ES modules under `game/src/`
  (`config.js` roster and moves, `fighter.js` state machine, `world.js`
  match rules and CPU, `render.js` drawing, `input.js`, `audio.js`
  synthesised sound effects, `shots.js` scripted screenshot scenes).
- `screenshots/` — four screenshots, real renders of the game's own code.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `shots.json` — how each screenshot was taken.

## Screenshots

| File | Scene |
|---|---|
| `1-fight.jpg` | Mid-fight: Kestrel vs Gromm (`?shot=fight&seed=7`) |
| `2-select.jpg` | Character select (`?shot=select`) |
| `3-special.jpg` | Lumen's Foxfire meets Vex's Cyclone Dance (`?shot=special`) |
| `4-ko.jpg` | The K.O. moment (`?shot=ko`) |

## License

MIT — see `LICENSE`. An original game: no borrowed characters, art, music
or code from any existing game.
