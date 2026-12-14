# makefun-fishing-game

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/zhoulh115-a11y/makefun-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/zhoulh115-a11y/makefun-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Heron Cove

An original fishing game: one angler, one cove, one day from first light to last. Cast into three different waters — the reed-bed Shallows, the Old Jetty, and the Deep Channel — and what bites depends on where you are, what hour it is, and how far your cast lands. Ten original species, from the Puddle Minnow to the legendary Gilded Old King, each with its own temper in the fight: work the reel while the line's tension sits in the green, because red snaps the line and slack shakes the hook free. Every catch is counted in the log and sold on the spot, and the quay shop turns the day's earnings into better tackle.

## Run it

```sh
node main.ts
```

## How to play

Open `game/index.html` in a desktop browser (static files, no build step, no
network), or serve it locally:

```
node serve.ts          # http://localhost:8080
```

- **Hold Space / mouse** to charge a cast, release to throw.
- **Watch the float**: small dips are nibbles — strike (**Space / click**)
  when the real bite comes.
- **Reel** with Space held; keep tension in the green band.
- **1 / 2 / 3** switch fishing spots, **B** opens the quay shop (1–4 buy).
- The day runs 06:00–18:30; the clock moves while your line is out.

## Layout

- `game/` — the game itself: `index.html`, `style.css`, and ES modules in
  `game/src/`, one job each (`config.js` tunes the day and the fight,
  `species.js` holds the fish table, `spots.js` the three waters, `gear.js`
  the shop's tackle, `state.js` runs the cast–wait–bite–fight state machine,
  `render.js` paints sky, water, fish and panels, `input.js` gathers
  keyboard and mouse, `audio.js` synthesizes every sound, `shots.js` stages
  the screenshot scenes, `main.js` boots and loops).
- `screenshots/` — real screenshots of the game running, staged by its own
  `?shot=` scenes.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library in
  `vendor/makefun-game.ts` (the kit's copy, unchanged).

MIT licensed — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9xdkwwm7&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
