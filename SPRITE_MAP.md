# Sprite Wiring Map — sprite-wiring branch

Generated 2026-04-22. Tracks how NES reference GIFs map to the paths the renderer
expects.

## Root cause

`src/game/spriteMap.ts` exports constants like `LINK_SPRITES.walk_front_1 =
'/sprites/link/Link (Normal) (Front)1.gif'`, but `public/sprites/` has **no
subdirectories**. Every `new Image()` load for link / enemies / bosses / npcs /
items silently fails, so the engine falls back to primitive canvas shapes
(green rect for Link, blue diamond for enemies).

`renderer.ts` additionally loads a set of tile PNGs via hardcoded paths
(`/sprites/rock.png`, `/sprites/floor.png`, etc). Those files exist in
`public/sprites/` but are AI-generated and don't match NES visuals.

## Fix scope on this branch

1. Create subdirectories `public/sprites/{link,enemies,bosses,npcs,items}/`
2. Copy real NES GIFs from `C:\dev\legend-open-quest\reference\sprites\` into
   those folders with the exact filenames `spriteMap.ts` references.
3. Leave AI-generated overworld tile PNGs in place for now — no clean individual
   NES tile sprites in the reference set. Documented under **Open questions**.

No changes to `renderer.ts` or `spriteMap.ts` needed — once the files live at
the expected paths, `loadImage()` succeeds and real sprites render.

## What the renderer loads

### Tile sprites — hardcoded `.png` paths in renderer.ts:53-92

| Path                                | Purpose             | Status          |
| ----------------------------------- | ------------------- | --------------- |
| `/sprites/rock.png`                 | boulder             | AI — left as-is |
| `/sprites/floor.png`                | overworld floor     | AI — left as-is |
| `/sprites/tree_sprite.png`          | overworld tree      | AI — left as-is |
| `/sprites/cave_entrance.png`        | cave mouth          | AI — left as-is |
| `/sprites/water.png`                | water tile          | AI — left as-is |
| `/sprites/sand.png`                 | sand/desert         | AI — left as-is |
| `/sprites/path.png`                 | path                | AI — left as-is |
| `/sprites/gravestone.png`           | gravestone          | AI — left as-is |
| `/sprites/fence.png`                | fence               | AI — left as-is |
| `/sprites/dungeon_floor.png`        | dungeon floor       | AI — left as-is |
| `/sprites/dungeon_wall.png`         | dungeon wall        | AI — left as-is |
| `/sprites/stairs.png`               | dungeon stairs      | AI — left as-is |
| `/sprites/locked_door.png`          | locked door         | AI — left as-is |
| `/sprites/sword.png`                | sword (HUD/pickup)  | AI — left as-is |
| `/sprites/shield.png`               | shield (HUD/pickup) | AI — left as-is |
| `/sprites/fireball.png`             | fireball projectile | AI — left as-is |
| `/sprites/explosion.png`            | bomb explosion      | AI — left as-is |
| `/sprites/candle.png`               | candle              | AI — left as-is |
| `/sprites/fire.png`                 | fire (candle burn)  | AI — left as-is |
| `/sprites/heart.png`                | heart HUD           | AI — left as-is |

### Link sprites — `LINK_SPRITES` in spriteMap.ts (all expect `/sprites/link/`)

All mapped from `reference/sprites/The Legend of Zelda Link Sprites_files/`.
Filenames match 1:1; just copy into the new `public/sprites/link/` folder.

| Code constant              | Reference source                                   |
| -------------------------- | -------------------------------------------------- |
| `walk_front_1/2`           | `Link (Normal) (Front)1.gif`, `…2.gif`             |
| `walk_left_1/2`            | `Link (Normal) (Left)1.gif`, `…2.gif`              |
| `walk_back`                | `Link (Normal) (Back).gif`                         |
| `attack_front_wooden_1/2`  | `Link (Normal) (Front) - Wooden Sword1/2.gif`      |
| `attack_left_wooden_1/2`   | `Link (Normal) (Left) - Wooden Sword1/2.gif`       |
| `attack_back_wooden`       | `Link (Normal) (Back) - Wooden Sword.gif`          |
| `attack_*_white_*`         | same pattern with `White Sword`                    |
| `attack_*_magical_*`       | same pattern with `Magical Sword`                  |
| `blue_front_1 / left_1 / back` | `Link (Blue) (Front)1.gif`, `(Left)1.gif`, `(Back).gif` |
| `item_1 / item_2`          | `Link (Normal) - Item1.gif`, `…Item2.gif`          |

Renderer walks `right` direction by reusing `walk_left_*` with `flipH = true` —
no right-facing source needed.

### Enemy sprites — `ENEMY_SPRITES` (all expect `/sprites/enemies/`)

All mapped from `reference/sprites/The Legend of Zelda Enemy Sprites_files/`.

| Code constant               | Reference source                    |
| --------------------------- | ----------------------------------- |
| `octorok_red_front/left`    | `Octorok - Red (Front/Left).gif`    |
| `octorok_blue_front/left`   | `Octorok - Blue (Front/Left).gif`   |
| `tektite_red`               | `Tektike - Red.gif` (note NES spelling) |
| `tektite_blue`              | `Tektike - Blue.gif`                |
| `lynel_red_*`               | `Lynel - Red (Front/Left/Back).gif` |
| `lynel_blue_*`              | `Lynel - Blue (Front/Left/Back).gif`|
| `moblin_red_*`              | `Moblin - Red (Front/Left/Back).gif`|
| `moblin_black_*`            | `Moblin - Black (Front/Left/Back).gif` |
| `leever_red / _blue`        | `Leever - Red2.gif` / `Leever - Blue2.gif` (frame 2, matches spriteMap) |
| `peahat`                    | `Peahat.gif`                        |
| `keese_red / _blue`         | `Keese - Red.gif` / `Keese - Blue.gif` |
| `stalfos`                   | `Stalfos.gif`                       |
| `darknut_red_*`             | `Darknut - Red (Front/Left/Back).gif` |
| `darknut_blue_*`            | `Darknut - Blue (Front/Left/Back).gif` |
| `wizzrobe_red_front/back`   | `Wizzrobe - Red (Front/Back).gif`   |
| `wizzrobe_blue_front/back`  | `Wizzrobe - Blue (Front/Back).gif`  |
| `zola_front / back`         | `Zola (Front/Back).gif`             |
| `wallmaster`                | `Wall Master.gif` (note space)      |
| `trap`                      | `Trap.gif`                          |
| `goriya_red_*`              | `Goriya - Red (Front/Left/Back).gif` |
| `goriya_blue_front`         | `Goriya - Blue (Front).gif`         |
| `gel_green / _black`        | `Gel - Green/Black.gif`             |
| `like_like`                 | `Like Like.gif`                     |
| `gibdo`                     | `Gibdo.gif`                         |
| `pols_voice`                | `Pols Voice.gif`                    |
| `rock`                      | `Rock.gif`                          |
| `rope`                      | `Rope.gif`                          |
| `armos_front / back / statue` | `Armos Knight (Front/Back).gif`, `…- Statue.gif` |

### Boss sprites — `BOSS_SPRITES` (expect `/sprites/bosses/`)

All mapped from `reference/sprites/Bosses/`. Filenames already match
`1 - Aquamentus-1.gif`, `2 - Dodongo (Front).gif`, etc — just copy.

### NPC sprites — `NPC_SPRITES` (expect `/sprites/npcs/`)

| Code constant | Reference source            |
| ------------- | --------------------------- |
| `fairy`       | `NPCs/Fairy.gif`            |
| `merchant`    | `NPCs/Merchant.gif`         |

### Item sprites — `ITEM_SPRITES` (expect `/sprites/items/`)

Source from `reference/sprites/Dungeon/` (pickup-style variants).

| Code constant | Reference source         |
| ------------- | ------------------------ |
| `heart`       | `Dungeon/Heart.gif`      |
| `key`         | `Dungeon/Key.gif`        |
| `bomb`        | `Dungeon/Bomb.gif`       |
| `boomerang`   | `Dungeon/Boomerang.gif`  |
| `bow`         | `Dungeon/Bow.gif`        |
| `compass`     | `Dungeon/Compass.gif`    |
| `map`         | `Dungeon/Map.gif`        |
| `triforce`    | `Dungeon/Triforce1.gif`  |
| `rupee`       | `Dungeon/Rupy.gif`       |
| `fire`        | `Dungeon/Fire.gif`       |
| `recorder`    | `Dungeon/Recorder.gif`   |
| `raft`        | `Dungeon/Raft1.gif`      |
| `ladder`      | `Dungeon/Stepladder.gif` |
| `clock`       | `Dungeon/Clock.gif`      |

## Existing AI placeholders in public/sprites/

Flat files like `player_generated.png`, `moblin_generated.png`,
`wizzrobe_generated.png`, etc. are **not referenced by the renderer** — the code
never loads them. They are leftover from an earlier generation pass. Left
untouched (not deleted, not renamed) because they don't cause rendering issues
and removing them is out of scope for this branch.

## Open questions for review

1. **Overworld tiles (floor / water / sand / path / cliff) remain AI.** No clean
   per-tile NES sprites in the reference folder. `reference/overworld_map.png`
   is a full composite map — tile extraction is a separate task. Recommend:
   separate branch to chop the NES overworld map into 16×16 tiles.

2. **`gravestone.png`, `fence.png`, `cave_entrance.png`, `tree_sprite.png`,
   `rock.png`** — reference has dungeon *icons* (`Dungeon/Grave.gif`,
   `Dungeon/Tree.gif`) and an enemy projectile (`Rock.gif`) but none are real
   overworld tiles. Left as AI for now.

3. **Octorok `up` direction** — renderer uses `octorok_red_front` for up (no
   back sprite exists in NES original). Intended behavior, not a bug.

4. **Wizzrobe has no `left` variant** in reference — renderer doesn't use one
   either. Matches NES.

5. **Link Blue ring** — spriteMap only has `blue_front_1`, `blue_left_1`,
   `blue_back` (no `_2` variants). Renderer only reads those three. Kept as-is.

6. **Tektite file name** is `Tektike` (typo in source archive). spriteMap
   already targets that exact filename, so copy verbatim.

7. **Wall Master** reference has a single `Wall Master.gif` (no directional
   variants). spriteMap's `wallmaster` also has no variants. Matches.
