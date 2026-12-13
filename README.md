# Nusantara Tycoon

A 3D island-market tycoon game that runs in the browser. You start with an
empty market plaza and $600, and you have 30 days to turn it into a $30,000
fortune — before the daily bills eat you.

![Gameplay](screenshots/2-play.jpg)

Build on nine plots, choosing from six shop types: Food Stall, Coffee House,
Souvenir Shop, Batik Workshop, Homestay, and Ferry Dock. Tourists walk in from
the dock, queue at the till, and pay; coins fly to your purse. Every shop can
be priced low, normal, or high (low prices draw bigger crowds, high prices pay
more per customer), upgraded through two levels, staffed with up to two named
islanders, or sold back at a 50% refund. Rain cuts the crowds, festival days
(7, 14, 21, and 28) triple them, and each day ends with a profit screen. Reach
$30,000 in 30 days to win; if a day's bills push you below $0, you are bankrupt.

![Title screen](screenshots/1-title.jpg)
![Ledger](screenshots/3-ledger.jpg)
![Daily profit](screenshots/4-profit.jpg)

## How to play

- **Enter or click START YOUR MARKET** — start from the title screen
- **Click an empty plot** — open the build menu, then pick a shop
- **1–6** — build that shop type on the selected empty plot
- **Click a shop** — set its price, upgrade it, hire staff, or sell it
- **Drag** — orbit the camera, **mouse wheel** — zoom, **R** — reset the view
- **Space** — pause, **N** — end the day, **L** — ledger, **M** — sound on/off
- **Esc** — close the open panel

The top strip always shows your money, the day and clock, progress toward the
goal, the weather, and how many people are in the plaza. The speed, pause,
end-day, ledger, and sound buttons are there too.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. `serve.ts` uses only the
Node standard library and needs a current Node.js (tested with Node 24). Any
static file server works just as well, for example:

```sh
python3 -m http.server 8080 --directory game
```

The game is static files under `game/` with no build step and no network
requests; the 3D library is vendored locally and all sound is synthesised with
WebAudio.

## About this game

Nusantara Tycoon was built in 2026 as an entry for the make.fun "Make the best
tycoon game" bounty. In the final results on 4 December 2026 it placed 104th,
scored 46.04% with the judges, and earned $0. This repository archives the game
as it was judged.

## Layout

- `game/index.html`, `game/style.css` — the page, panels, and styling
- `game/src/main.js` — wiring, the game loop, and the screen state machine
- `game/src/config.js` — every tuning number: shops, prices, weather, rules
- `game/src/economy.js` — money, days, weather, visitors, win and bankruptcy
- `game/src/buildings.js` — build, upgrade, price, staff, and sell state
- `game/src/customers.js` — tourists who walk in, queue, pay, and stroll out
- `game/src/world.js` — the 3D island, plaza, buildings, coins, and camera
- `game/src/hud.js` — everything the player reads and clicks in 2D
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js` — one job each
- `game/src/shots.js` — the `?shot=` scenes behind the screenshots, built by
  calling the game's own functions
- `game/vendor/` — Three.js, vendored locally (see `THIRD_PARTY_NOTICES.md`)
- `serve.ts` — a tiny static server for local play (Node standard library only)
- `screenshots/` — four real renders of the game's own code

## License

MIT — see `LICENSE`. Third-party code keeps its own license; see
`THIRD_PARTY_NOTICES.md`.
