# Sunset Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) [![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Rannnosekai/makefun-soccer-game-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) [![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Rannnosekai/makefun-soccer-game-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete five-a-side soccer game that plays offline in a desktop browser from its own
static files. Ember Rovers (orange) take on Harbour Blues (blue) in a two-minute match on
a neighbourhood pitch at golden hour, with a crowd that bounces and cheers when the ball
crosses the line.

## The match

- **You are Ember Rovers.** The player nearest the ball wears the white ring and the YOU
  marker; control switches to whoever is best placed.
- **Move** with WASD or the arrow keys. **Space** shoots — hold it to charge a harder
  shot. **X** passes to the most open team-mate. **Shift** sprints, and sprinting drains
  the stamina bar (bottom left). **Click** anywhere on the pitch to shoot at that spot.
  **P** pauses, **M** mutes.
- The other nine players think for themselves: the nearest defender hunts the ball, the
  rest hold a goal-side shape, the ball carrier dribbles at goal, passes to a freer
  team-mate or shoots in range, and the keepers cut the angle and charge fast balls.
- Tackles poke the ball loose, hard shots bounce off defenders, and a sprinting carrier
  is easier to catch. After a kick-off both teams play out from the back for a few
  seconds, so nobody scores straight from the restart.
- A goal brings up the GOAL! banner, a crowd surge and confetti; the team that conceded
  takes the next kick-off. The clock runs 00:00 to 02:00 and the full-time whistle ends
  the match with the final score, the shots count and a restart prompt.

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network requests, no files beyond `game/` — every sound is
synthesized with the Web Audio API.

## Screenshots

`?shot=start|play|goal|end&seed=1` stages a deterministic scene from the real
simulation (title, mid-match, goal celebration, full time) and sets
`window.__shotReady` when painted; the four images in `screenshots/` were taken that
way, in a headless browser at 1280×720.

## Hand it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` with `buildDossier`
from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page, nothing but a canvas and the module script.
- `game/src/config.js` — every tuning number, colour and team name.
- `game/src/random.js` — the seeded random generator behind repeatable matches.
- `game/src/world.js` — the rules: players, the ball, dribbling, passing, shooting,
  tackling, keepers, stamina, the clock and the full-time whistle.
- `game/src/render.js` — the drawing: stands and crowd, pitch markings, goals, kits,
  the ball, the scoreboard and the panels.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesized kicks, whistles and crowd cheers.
- `game/src/shots.js` — the four deterministic screenshot scenes.
- `game/src/main.js` — boot and the one loop.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
