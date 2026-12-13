# tideglass-descent

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/VonzyCelin/tideglass-descent/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/VonzyCelin/tideglass-descent/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Tideglass Descent is a roguelike deckbuilder about the last tide-cartographer climbing a sunken chart-house. Thirteen floors of branching rooms — fights, elites, shops, rests, events, treasure and a boss — are charted on a map you route through yourself. Combat is turn-based card play: 3 Energy, a hand of five, draw/discard/exhaust piles, Block, and the Exposed, Sapped, Venom and Might statuses, against drowned automatons that telegraph every intent above their heads. Draft 1 of 3 cards after each fight, collect 14 relics and bottled potions, upgrade or cut cards, and face the Drowned Cartographer at the top. Every run is seeded (daily seed included), all art is CSS/SVG drawn in code, and every sound is synthesized with WebAudio — no assets, no network.

## Play

Open `game/index.html` in a desktop browser — no build step, no network. Or serve it:

```sh
python3 -m http.server 8000 --directory game
# then open http://localhost:8000
```

- Click a glowing room on the map to climb. 💀 elites guard relics; 👑 is the boss.
- In combat, click a card (or press 1–9); targeted cards then ask for a target — click an enemy. Tab cycles your selected card, E ends the turn.
- M peeks at the map, D opens your deck; draw/discard/exhaust piles are clickable. Potions in the top bar are click-to-use in combat.
- `?seed=...` starts a seeded run; the title screen also takes a seed or the daily seed.

## Source layout

- `game/js/cards.js` — the 36-card pool, 14 relics, potions, status definitions (all data)
- `game/js/enemies.js` — enemy roster, intent patterns, SVG sprites
- `game/js/state.js` — seeded RNG and run state
- `game/js/map.js` — branching chart of rooms generation
- `game/js/combat.js` — turn-based combat engine: energy, piles, statuses, intents
- `game/js/render.js` — every screen: title, map, combat, draft, shop, rest, event, end
- `game/js/audio.js` — synthesized WebAudio effects
- `game/js/main.js` — game flow, events, shop/rest logic, keyboard input
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
