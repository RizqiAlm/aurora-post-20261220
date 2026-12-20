# AURORA POST — the polar night mail run

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/RizqiAlm/aurora-post-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/RizqiAlm/aurora-post-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Entry for the make.fun bounty [Make the best flight game](https://make.fun/bounty/best-flight-game-20261220-1200).

Night over the fjord, aurora burning green above black water: you fly the
mail in a little red ski-plane from Havna to Isbre — thread gold rings above
the shore villages, drop parcels on lamp-lit greens, squeeze through the
gorge where the water pinches to a ribbon, ride out the snow squall, and put
her down on the flare-lit ice strip before the fuel lamp dies. Eight legs, a
lit cockpit with brass-rimmed gauges and a paper route chart, procedural
engine and wind sound, and a HUD with altitude, speed and heading tapes.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step, no assets — every pixel is canvas vector
art and every sound is synthesized with WebAudio.

- Arrows / WASD — pitch and roll; mouse also steers
- SHIFT / CTRL — throttle
- SPACE (or click) — drop the mail parcel
- C — chase view / cockpit view
- P — pause · R — retry leg · M — mute

## Layout

- `game/index.html` — page shell
- `game/src/main.js` — fjord, flight model, missions, renderer, HUD, cockpit
- `game/src/audio.js` — procedural engine, wind and chimes
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the dossier)
- `screenshots/` — four real renders: cover, cockpit, ice landing, route chart
