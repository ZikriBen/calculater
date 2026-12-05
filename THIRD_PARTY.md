# Third-party code, data and inspiration

| What | Where in the repo | Source | License |
|---|---|---|---|
| Blockly (block editor, npm `blockly`) | `node_modules`, UI media copied to `public/blockly-media/` | https://github.com/google/blockly | Apache-2.0 |
| Country shapes, 1:110m admin-0 | `src/data/geo/world.json` (simplified, rounded) | Natural Earth, https://www.naturalearthdata.com/ | Public domain |
| Israel area shapes, 1:50m admin-0 + 1:10m lakes (Kinneret, Dead Sea) | `src/data/geo/israel.json` (simplified, rounded) | Natural Earth | Public domain |
| Country flags (4x3 SVGs, only the countries the game uses) | `src/assets/flags/*.svg` | flag-icons by Panayiotis Lipiridis, https://github.com/lipis/flag-icons (v7.6.0) | MIT — full text in `src/assets/flags/LICENSE-flag-icons.txt` |

Natural Earth data is regenerated with `node scripts/build-geo.mjs <dir>` from the
GeoJSON files in https://github.com/nvkelso/natural-earth-vector (see the script
header). Hebrew country names come from Natural Earth's `NAME_HE` field, with a
few shorter kid-friendly overrides in the script. Israeli city coordinates are
plain geographic facts typed in by hand (`src/lib/flagsLevels.js`).

## Inspiration (no code or assets copied)

- **מבוך הרובוט** (`src/lib/maze*.js`, `src/pages/drills/MazeGame.jsx`) is inspired
  by the "Maze" game of Blockly Games, https://github.com/blockly-games/blockly-games
  (Apache-2.0, © Google LLC): the idea of move/turn/if-path/repeat-until blocks and a
  progressive level structure. The maps, the robot character ("בוטי"), the art (drawn
  in code on a canvas) and the Hebrew texts are original to this project; Blockly
  Games' Hebrew translation (`json/he.json`) was only consulted for terminology.
