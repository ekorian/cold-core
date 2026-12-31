# Cold Core

A 2D digging game for the browser. You drive a digging machine, collect ore, sell it at your crashed ship, buy better parts and go deeper. It starts as a normal mining job. It does not stay one.

This is the first playable version: the first 1,400 metres, about one to two hours.

## Play

You need [Bun](https://bun.sh) 1.4 or newer.

```bash
bun install
bun start
```

`bun run build` makes `dist/cold-core.html`. It is the whole game in one file, and it opens with a double click.

## Controls

| Key | What it does |
|---|---|
| A, D | Drive, and drill sideways |
| S | Drill down |
| W or space | Jets |
| Mouse | Aim. Left and right click fire the two weapons |
| E | Talk, open |
| F | Lamp on or off |
| R | Use water ice as air |
| Q | Scanner, once you own one |
| M, Tab | Map, inventory |
| H | Rescue rope: brings you home without the cargo |
| Esc | Pause, sound, gamepad controls |

Keys follow their place on the keyboard, so on a French keyboard you drive with Q and D and fly with Z. A gamepad works too. There are no touch controls yet.

## What is in this version

- Three zones: the Frost Field, the Blue Shafts and the Brine Dark. Every world is random, and a world number brings the same one back.
- An empty screen at the start. Each gauge appears the first time it matters, and stays.
- Selling, nine upgrades, three weapons, and Dead Air, a barrier you can only pass with a Rebreather.
- Ice crabs, shaft spiders, brine jaws, and Bertha, who can be fought or befriended.
- Old Ambrose the gardener at 650 m, and Camp Tallow, a base you can repair.
- Two machines, three paints and four drivers.

Planned after this: the Bloom, Hull Nine, the Red Decks, the Memory Stacks and the Cold Core.

## Code

| File | What it holds |
|---|---|
| `src/data.ts` | Every price, size and other balance number |
| `src/story.ts` | Every line the characters say |
| `src/world.ts` | World generation |
| `src/sim.ts` | The rules of the game, without any drawing |
| `src/render.ts`, `src/art.ts` | Drawing |
| `src/ui.ts`, `src/style.css` | Gauges, shop, conversations, map |
| `src/audio.ts` | Sounds, all made in code |
| `tools/build_art.py` | Turns the packs in `art/packs` into `src/assets` |

`bun run check` checks the types and runs the tests. One of them is a scripted player that has to finish the game in six different worlds. `bun run art` rebuilds the pictures and needs Python 3 with Pillow.

## Credits

The pictures come from free CC0 packs, listed in [CREDITS.md](CREDITS.md). Thank you to everyone who made them.

## Licence

The code is under the [MIT licence](LICENSE). The art packs stay CC0 and the fonts stay under the SIL Open Font License.
