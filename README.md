# Cold Core

A 2D digging game for the browser. You drive a digging machine, collect ore, sell it at your crashed ship, buy better parts and go deeper. It starts as a normal mining job. It does not stay one.

The game is complete: six chapters, 5,900 metres, four endings and two secret places. Play it online at [cold-core.vercel.app](https://cold-core.vercel.app).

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

Keys follow their place on the keyboard, so on a French keyboard you drive with Q and D and fly with Z. A gamepad works too.

On a phone or tablet, a stick appears under your left thumb: push it sideways to drive and drill, pull it down to drill down. The big button on the right is the jets, and weapons aim by themselves. Landscape gives the best view.

## What is in this version

- Eight zones: the Frost Field, the Blue Shafts, the Brine Dark, the Bloom, Hull Nine, the Red Decks, the Memory Stacks and the Cold Core. Every world is random, and a world number brings the same one back.
- An empty screen at the start. Each gauge appears the first time it matters, and stays.
- Selling, twenty-one upgrades, seven weapons, and five barriers that need equipment: Dead Air, the Crush, a wall of hot rock, the furnace door and the last hot layer.
- Ice crabs, shaft spiders, brine jaws and hedge mages. Bertha and Old Truffle can be fought or befriended. The Old Fish has to be faced.
- The Bloom: giant mushrooms you can bounce on, vents that carry you up, and tunnels that grow shut behind you.
- The Great Cap, one mushroom with a whole biome inside. Some of what grows there makes you tiny, or turns gravity around.
- Hull Nine, a sorcerers' castle inside a buried ship: halls, sealed cabins, lifts that run on spells, a night train, a deck that belongs to the bees, and forty-one parked diggers.
- The Red Decks, a furnace with lava, a bell, slimes that follow heat, a thunderstorm that froze in the middle, a reactor to restart, and an Archsorcerer whose hat grows with his temper.
- The Memory Stacks, a library in the glass: books that follow your lamp, crystal golems that want them back, a Librarian who returns things you used to know, and ten scenes from the first days.
- The Cold Core: a blue sky under the planet, floating islands, somebody who has waited 300 years for you, and a chair with a switch.
- Four endings. After most of them you go back to the moment before, so you can see the others. After one of them, you have a single life left.
- Two secret places that no map shows.
- Old Ambrose the gardener at 650 m, Camp Tallow, a base you can repair, and Murmur, a mushroom that learned to talk from your radio.
- Eight machines, three paints and eight drivers.

## Code

| File | What it holds |
|---|---|
| `src/data.ts` | Every price, size and other balance number |
| `src/story.ts` | Every line the characters say |
| `src/world.ts` | World generation |
| `src/sim.ts` | The rules of the game, without any drawing |
| `src/render.ts`, `src/art.ts` | Drawing |
| `src/ui.ts`, `src/style.css` | Gauges, shop, conversations, map |
| `src/input.ts`, `src/touch.ts` | Keyboard, mouse, gamepad and touch |
| `src/audio.ts` | Sounds, all made in code |
| `tools/build_art.py` | Turns the packs in `art/packs` into `src/assets` |

`bun run check` checks the types and runs the tests. One of them is a scripted player (`test/bot.ts`) that has to finish the game in six different worlds. Saved games depend on the order of `ITEMS` in `src/data.ts` and on how the existing zones are generated, so add new things at the end and keep `World.generate` as it is. `bun run art` rebuilds the pictures and needs Python 3 with Pillow.

## Credits

The pictures come from free CC0 packs, listed in [CREDITS.md](CREDITS.md). Thank you to everyone who made them.

## Licence

The code is under the [MIT licence](LICENSE). The art packs stay CC0 and the fonts stay under the SIL Open Font License.
