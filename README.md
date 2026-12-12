# Penguin Plunge

**Race down Frostpeak.** An endless 3D downhill runner for the browser, made for the Xsolla Game Jam (theme: **snow and frost**).

A little penguin slips off the top of Frostpeak and slides down an endless snowy mountain. There is no fighting. You steer, jump, collect the presents Santa drops, and survive with three hearts while the slope gets faster and frostier. Every 2000 m the path runs into an icy cave and back out again.

Built with Three.js and Vite, with AI-assisted development using Claude Code. Everything you see and hear is generated in code, so there are no art or audio files.

## Play

```bash
npm install
npm run dev        # open http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve the production build
```

Desktop browsers, keyboard only. Audio starts after your first key press or click.

## Controls

| Action | Keys |
|---|---|
| Steer | `A` / `D` or `Left` / `Right` |
| Jump | `Space`, `W` or `Up` |
| Pause | `Esc` or `P` |
| Mute | `M` |
| Retry (game over) | `Space` or `Enter` |

## How it plays

- **Evade only.** No enemies and no combat. You have 3 hearts and they can't be regained. A hit gives 1.5 s of invincibility, a speed drop and a screen shake.
- **Obstacles.** Trees, snowmen and ice walls must be dodged. Rocks and holes can be jumped. Crevasses must be jumped. Small bumps are harmless and launch you a little.
- **Presents.** Santa flies ahead and drops a line of 4-5 presents along the safe path. A present is +10 and a golden one is +25. Distance in metres also counts toward the score, and your best score is saved.
- **Ice boosters.** Cyan ice patches make you much faster but steering gets slippery. They are rare at the start and show up more often, and longer, as you progress. Some sit on the sides of the slope, so taking one is a choice.
- **Frost levels.** Every 500 m the frost level rises (up to level 5). The base speed climbs from 14 to 38 units/s, new obstacles appear, and the screen edges frost over.
- **Ice caves.** Every 2000 m the slope alternates: 0-2000 m outside, 2000-4000 m in an ice cave, and so on, forever. Caves swap trees and snowmen for ice spikes and boulders, with a rocky mouth at each end, a dark blue atmosphere and muffled, echoing music.

## What's under the hood

- **Endless, fair generation.** The path is built in 40-unit chunks from a library of hand-written patterns (pure data), with seeded randomness (`?seed=1234` reproduces a run). The generator follows fairness rules: a safe corridor at least 3.2 units wide, reaction distance at the maximum possible speed (including ice boosts), reachable lateral shifts, jumpable gaps, and no impossible combinations. Single scattered obstacles keep the slope from ever being empty.
- **One art style.** Toy-like low-poly: primitives only, flat-shaded Lambert materials, a fixed 16-colour palette, blob shadows and light blue fog. No textures, no outlines, no external models.
- **Performance.** Obstacles, pickups, ice patches and cave pieces are object-pooled and chunks behind the player are recycled, so memory stays flat. Particles use a single instanced mesh. Cave geometry is built once at load and merged per colour.
- **Sound.** Music and effects are synthesised with the Web Audio API (through Howler's audio context). The music speeds up and adds layers with the frost level.
- **No physics library.** Collisions are circles, boxes and a simple height check.

## Testing the generator

An autoplay bot follows the safe corridor and jumps at gaps. If it ever takes a hit, the generator has a fairness bug. It runs without a browser:

```bash
node test/run-bot.mjs [seeds=20] [seconds=300] [startDistance=2800]
node test/run-bot.mjs 20 300 2800 --greedy   # also takes every reachable ice booster
```

The default run is 20 seeds for 5 minutes each at maximum speed. Other scripts in `test/` check obstacle density, Santa's drops and memory use, and take screenshots (they need `npm run dev` running and Chrome installed).

## Debug tools

| | |
|---|---|
| `F3` | show collision shapes, corridor lines and a stats readout |
| `F4` | restart at the next frost level |
| `?seed=1234` | reproduce a run |
| `?level=3` | start at a frost level |
| `?zone=cave` or `?dist=2500` | start in the cave, or at any distance in metres |

## Project structure

```
src/
  main.js, config.js            entry point and every tuning number
  core/    Game, Run, Input, Audio, Score, Debug
  world/   Generator, patterns, Chunk, Scenery, Cave
  entities/ Penguin, Sleigh, Obstacles, Pickups, IcePatch
  kit/     Materials (palette), Primitives, Pool
  fx/      Particles, FrostOverlay, SpeedLines
  ui/      HUD, Menus, ui.css
  test/    Bot (autoplay fairness test)
test/      node scripts for the bot, density, drops, screenshots
plan.txt   the design plan this game was built from
```

All gameplay tuning (speeds, jump, hearts, frost levels, obstacle spacing, booster and cave settings) lives in `src/config.js`.

## How it was made

I wrote a design plan first (`plan.txt`): the art rules and palette, the pattern library and the fairness rules. Then I had Claude Code build the game one step at a time while I tested each step and steered the design. Changes after the first playable version, such as a wider slope, holes, ice caves, Santa dropping the presents and dropping the combo idea, came from playing and giving feedback.

## Credits

- Game design and direction: Haziq Mikail
- Code written with Claude Code (AI agent)
- Built with [three.js](https://threejs.org), [Vite](https://vitejs.dev) and [Howler.js](https://howlerjs.com)
- Font: Fredoka (SIL Open Font License)
- All art and sound are generated in code
