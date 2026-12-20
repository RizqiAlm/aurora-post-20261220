# PATCHWORK SKIES — the noon crop run

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/RizqiAlm/aurora-post-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/RizqiAlm/aurora-post-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Entry for the make.fun bounty [Make the best flight game](https://make.fun/bounty/best-flight-game-20261220-1200).

Hard noon over a quilt of fields — spring green, wheat gold, brick-red
plough, lavender — split by a bright blue river: you fly seed in a bright
yellow crop-duster from Sunfield to Harvest, past striped hot-air balloons
and turning windmills. Thread crimson rings above the farm towns, drop seed
sacks on farm greens, squeeze through the gorge where the river pinches to a
ribbon, ride out the dust devil, and put her down on the cone-marked grass
strip before the fuel gauge dies. Eight legs, a sunlit cockpit with
brass-rimmed gauges and a paper route chart, procedural engine and breeze
sound, and a HUD with altitude, speed and heading tapes.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step, no assets — every pixel is canvas vector
art and every sound is synthesized with WebAudio.

- Arrows / WASD — pitch and roll; mouse also steers
- SHIFT / CTRL — throttle
- SPACE (or click) — drop the seed sack
- C — chase view / cockpit view
- P — pause · R — retry leg · M — mute

## Layout

- `game/index.html` — page shell
- `game/src/main.js` — patchwork valley, flight model, missions, renderer, HUD, cockpit
- `game/src/audio.js` — procedural engine, breeze and chimes
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the dossier)
- `screenshots/` — four real renders: cover, cockpit, grass landing, route chart
