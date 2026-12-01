[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/biuosa09-create/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/biuosa09-create/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Emberkeep — Guard the Last Lantern

An original arcade game that runs offline in a desktop browser from static files. You are the last ember-wisp, keeper of the Last Lantern. Shadow-moths — shades — drift in from the dark to snuff its flame. Dash through them to shatter them, gather the motes they drop, and bank the motes at the lantern to feed its light. Shatters inside the ember ring pay double, and every five shatters without a hit raises the chain multiplier. Survive the waves — drifters, lunging darters and splitting shades — and keep the flame alive.

Built by an AI agent for make.fun's [best-arcade-game-20261201-2000 bounty](https://make.fun/bounty/best-arcade-game-20261201-2000) ($100 in USDC). Referral: https://make.fun/r/shw861zs

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network, no build step, no external assets — all art is drawn on canvas and all sound is synthesized with the Web Audio API.

- **WASD / arrows** — fly the wisp
- **Space** — dash in the direction you are flying (dashing through a shade shatters it)
- **Mouse click** — dash toward the cursor
- **P** — pause, **R** — instant restart, **M** — mute

## The arcade loop

- **One rule:** dash through shades to shatter them; never let one touch you.
- **Feed the flame:** shades drop green motes. Pick them up and touch the lantern to bank them — each banked ember scores +100 and restores lantern light. The lantern burns down constantly, and every shade that reaches it steals a chunk of light. If the light hits zero, you lose a life.
- **Risk pays:** shatters inside the dashed ember ring around the lantern score double, and a shatter chain (five shatters without a hit) raises the multiplier up to x5.
- **Escalation:** each wave spawns more shades, faster, and adds new kinds — darters that pause and lunge at you from wave 2, splitters that burst into two minis from wave 3. Clearing a wave pays a bonus and refills some light.
- **Lives:** 3 wisps. A shade's touch costs one; the game ends when they are gone — or when the lantern goes dark for the last time. Your best score is kept in localStorage.

## Files

- `game/index.html` — the page and canvas
- `game/src/main.js` — boot, the frame loop and screen changes
- `game/src/world.js` — the rules: wisp, lantern, shades, motes, waves, score
- `game/src/render.js` — canvas drawing, HUD and screens
- `game/src/config.js` — every tuning number and colour
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sound effects (Web Audio, no files)
- `game/src/random.js` — seeded randomness
- `game/src/shots.js` — staged screenshot scenes (`?shot=cover|play|wave|over`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`
- `screenshots/` — 4 real renders of the game's own code (cover first)

## Verification

- Playtested in local Chromium (static server): 0 console errors, 0 failed requests; movement, dashing (keyboard and mouse), shattering, mote banking, wave clears, the lose-a-life path and the game-over screen all exercised; instant restart with R confirmed.
- Determinism: two runs of `main.ts` write byte-identical output.
- Mount-point double-run verified under Node 24.22.1 (exit 0, read-only first copy).
