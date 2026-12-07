# Midnight Derby — Floodlit 5v5

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/aslfahim/soccer-game-asl666/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/aslfahim/soccer-game-asl666/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A floodlit 5v5 derby for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600).
The Midnight Owls host the Lantern Rovers under four floodlight towers for a
3:00 derby that ends at the full-time whistle.

## Play it

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

Open the page in desktop Chrome. No build step, no network requests, no
external libraries — plain static files under `game/`, all art drawn on
canvas, all sounds synthesized live with WebAudio.

## The game

- **Passing triangles** — X lays the ball off to the teammate who best opens
  a triangle: forward progress, angle and a clear lane all count.
- **Pressing traps** — the Rovers hunt in pairs: the nearest presses the
  carrier while the second cuts the passing lane.
- **Shooting** — C rises a shot at the far post; the keeper tracks the ball
  along his line.
- **Stamina** — Shift sprints, draining stamina; below the red line you
  cannot sprint and you slow down.
- **Set pieces** — corners, free kicks (after a mistimed tackle), throw-ins
  and goal kicks all play out live, with a wall for free kicks.
- **The night** — floodlight glare, long shadows, a crowd along both
  touchlines that rises for a goal, confetti, and a goal horn.
- **The match ends** — a 3:00 clock on the scoreboard; at 0:00 the
  full-time screen shows the result. Press R for another derby.

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrows | Move the controlled Owl (ringed) |
| X | Pass to the best triangle |
| C | Shoot at the far post |
| Z | Tackle (mistime it and it is a foul) |
| Shift | Sprint (drains stamina) |
| Click | Pass toward the point (click near the goal to shoot) |
| Enter | Kick off |
| R | Restart |
| M | Mute |

## Layout

- `game/index.html` — the page; loads the scripts in order.
- `game/src/config.js` — every number, colour and name of the match.
- `game/src/world.js` — physics, possession, passing, pressing, shooting,
  stamina, set pieces, goals and the clock.
- `game/src/input.js` — keyboard and mouse, turned into one input object.
- `game/src/audio.js` — WebAudio synthesized kicks, whistles, cheers, horn.
- `game/src/render.js` — the stadium, pitch, kits, ball, scoreboard, banners.
- `game/src/shots.js` — the three staged screenshot scenes (`?shot=1|2|3`).
- `game/src/main.js` — boot and the frame loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play-testing.

## License

MIT — see `LICENSE`.
