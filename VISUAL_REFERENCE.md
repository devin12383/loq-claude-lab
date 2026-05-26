# Legend Open Quest — Visual Reference Document

> Compiled from source analysis of `renderer.ts`, `types.ts`, and `maps.ts`.
> Screenshots pending: run `bun run dev` and navigate to localhost:5173 to capture live frames.

---

## 1. Canvas & Scaling

| Property | Value |
|---|---|
| Native canvas width | 256 px (16 tiles × 16 px) |
| Native canvas height | 224 px (11 rows × 16 px + 48 px HUD) |
| Display scale | 3× (CSS `transform` / `width: CANVAS_WIDTH * SCALE`) |
| Displayed size | 768 × 672 px |
| Image smoothing | `imageSmoothingEnabled = false` (canvas API) |
| CSS rendering | `image-rendering: pixelated` (canvas element style) |

---

## 2. NES Color Palette (2C02-Accurate)

All colors are snapped to real NES output values (2C02 PPU palette).

### Tile Colors

| Tile Type | ID | Hex Color | NES Register | Description |
|---|---|---|---|---|
| Grass | 0 | `#00A800` | $2A | Green ground |
| Rock/Mountain | 1 | `#A81000` | $17 | Brown-orange wall |
| Water | 2 | `#0058F8` | $12 | Deep blue |
| Sand/Shore | 3 | `#F8D878` | $28 | Sandy yellow |
| Tree (base) | 4 | `#00A800` | $2A | Matches grass |
| Cave surround | 5 | `#A81000` | $17 | Brown rock |
| Dungeon floor | 6 | `#000000` | $0F | Pure black |
| Dungeon wall | 7 | `#503000` | $38 | Dark brown |
| Stairs | 8 | `#503000` | $38 | Dark brown |
| Locked door | 9 | `#E45C10` | $27 | Orange |
| Bombable wall | 10 | `#503000` | $38 | Dark brown |
| Gravestone | 11 | `#00A800` | $2A | Grass base |
| Fence | 12 | `#00A800` | $2A | Grass base |
| Path | 13 | `#F8B800` | $28 | Gold-yellow |

### UI / HUD Colors

| Element | Color |
|---|---|
| HUD background | `#000000` (black strip) |
| Heart (full) | `#F83800` (NES red) |
| Heart (empty) | `#503000` (dark outline only) |
| Rupee counter text | `#F8B800` (gold) |
| Minimap explored room | `#00A800` (green) |
| Minimap current room | `#F8F878` (bright yellow) |
| Minimap dungeon | `#503000` (brown) |
| Text / HUD labels | `#FCFCFC` (near-white) |
| Message box background | `rgba(0,0,0,0.85)` |
| Message box border | `#FCFCFC` |

### Enemy Flash / Hurt Colors

Hurt enemies flash with `globalAlpha = 0.6` on alternating 60ms frames.

---

## 3. Font Style

### HUD / In-Game Bitmap Font

- **Type:** Custom 5×5 pixel bitmap font, hand-coded pixel arrays in `renderer.ts`
- **Glyphs:** A–Z, 0–9, special chars (`:`, `-`, `!`, `?`, `.`, `'`, `×`)
- **Render method:** Each glyph drawn as 1×1 filled rects at scale 1 (canvas pixels)
- **Color:** Caller-specified, typically `#FCFCFC` (white) or `#F8B800` (gold for counts)
- **Spacing:** `GLYPH_W + 1 = 6px` per character, `GLYPH_H + 2 = 7px` per row
- **Usage:** Health display, rupee/key/bomb counts, HUD labels, messages

### UI Font (Web)

- **Family:** `'Press Start 2P', monospace` (Google Fonts)
- **Applied to:** `<body>` and all HTML elements (button, div, span, etc.)
- **Usage:** Controls panel, music/sfx buttons, page chrome (not in-game canvas)

---

## 4. Sprite Inventory

All sprites are loaded from `/public/sprites/` as PNG files.

| Sprite File | Used For |
|---|---|
| `player.png` | Link character, 4 directional facing |
| `octorok_blue.png` | Octorok enemy |
| `moblin.png` | Moblin enemy |
| `keese.png` | Keese (bat) enemy |
| `stalfos.png` | Stalfos skeleton enemy |
| `darknut.png` | Darknut enemy |
| `wizzrobe.png` | Wizzrobe enemy |
| `lynel.png` | Lynel enemy |
| `leevers.png` | Leever enemy |
| `wallmaster.png` | Wallmaster enemy |
| `blade_trap.png` | Blade Trap obstacle |
| `aquamentus.png` | Aquamentus boss |
| `rock.png` | Rock/wall tile |
| `floor.png` | Generic floor tile |
| `tree_sprite.png` | Tree / bush tile |
| `cave_entrance.png` | Cave entrance tile |
| `water.png` | Water tile |
| `sand.png` | Sand/shore tile |
| `path.png` | Path tile |
| `gravestone.png` | Gravestone tile |
| `fence.png` | Fence tile |
| `dungeon_floor.png` | Dungeon floor tile |
| `dungeon_wall.png` | Dungeon wall tile |
| `stairs.png` | Staircase tile |
| `locked_door.png` | Locked door tile |
| `heart.png` | Heart (HUD + item pickup) |
| `rupee.png` | Blue rupee item |
| `rupee_red.png` | Red rupee item (×5 value) |
| `key.png` | Small key item |
| `sword.png` | Sword item |
| `candle.png` | Candle item + NPC fire sprite |
| `shield.png` | Shield item |
| `boomerang.png` | Boomerang item |
| `bomb_pickup.png` | Bomb pickup item |
| `fairy.png` | Fairy item (respawns after 10s) |
| `triforce.png` | Triforce (win condition) |
| `fire.png` | Fire / candle projectile |
| `fireball.png` | Enemy/boss fireball projectile |
| `explosion.png` | Bomb explosion effect |
| `oldman.png` | Old Man NPC |
| `merchant.png` | Merchant NPC |

---

## 5. Enemy Appearances

| Enemy | Sprite | Size | NES Damage | Notes |
|---|---|---|---|---|
| Octorok | `octorok_blue.png` | 16×16 | ½ heart | Shoots rocks, random walk |
| Moblin | `moblin.png` | 16×16 | ½ heart | Shoots arrows, random walk |
| Keese | `keese.png` | 16×16 | ½ heart | Erratic flutter, semi-random |
| Stalfos | `stalfos.png` | 16×16 | ½ heart | Random walk |
| Darknut | `darknut.png` | 16×16 | 1 heart | Shielded front, invulnerable from front |
| Wizzrobe | `wizzrobe.png` | 16×16 | 1 heart | Teleports every 120f, shoots at player |
| Lynel | `lynel.png` | 16×16 | 1 heart | Fast charge, shoots sword beams every 70f |
| Leever | `leevers.png` | 16×16 | ½ heart | Circles in sinusoidal pattern |
| Wallmaster | `wallmaster.png` | 16×16 | ½ heart | Spawns from walls, charges player |
| Blade Trap | `blade_trap.png` | 16×16 | 1 heart | Charges when player within 3 tiles (aligned) |

### Boss: Aquamentus

| Property | Value |
|---|---|
| Sprite | `aquamentus.png` |
| Size | 32×32 px |
| Health | 6 hits |
| Attack | Fireball spread (3-way), charge |
| Drop | Triforce fragment (win condition) |
| Hurt visual | `globalAlpha = 0.6` flash, 15-frame stun |

---

## 6. HUD Layout

Canvas dimensions: 256 × 48 px HUD area (top strip).

```
┌──────────────────────────────────────────────────────────────────┐
│  ♥♥♥♥♥  (hearts row, max 8 shown)          [MINIMAP 48×32 px]  │
│  ★ 00  KEY:0  BMP:3  ITEM:[boomerang icon]                       │
└──────────────────────────────────────────────────────────────────┘
```

| HUD Element | Position | Size | Color |
|---|---|---|---|
| Hearts (full) | x=4, y=4, spacing 10px | 8×8 px each | `#F83800` |
| Hearts (empty, outline only) | same positions | 8×8 px each | `#503000` |
| Rupee icon | x=4, y=22 | 6×6 px | `#0058F8` (blue) |
| Rupee count | x=14, y=22 | 5×5 bitmap font | `#F8B800` |
| Key icon | x=40, y=22 | 6×6 px | `#F8B800` |
| Key count | x=50, y=22 | 5×5 bitmap font | `#FCFCFC` |
| Bomb icon | x=76, y=22 | 8×8 px | dark |
| Bomb count | x=88, y=22 | 5×5 bitmap font | `#FCFCFC` |
| Selected item | x=120, y=18 | 16×16 px sprite | — |
| Minimap | top-right corner | 48×32 px | see colors above |

---

## 7. Screen Transitions

| Transition Type | Mechanic | Duration |
|---|---|---|
| Room scroll | Slide old room out, new room in — 4px/frame | ~64 frames (256px ÷ 4px) |
| Cave warp | Teleport + walk-out animation (player moves down from entrance) | Varies |
| Screen direction | Left/right/up/down — rooms slide in from edge | ~64 or ~44 frames |

Transition uses `ctx.translate(offsetX, offsetY)` to slide both old and new room simultaneously in opposite directions.

---

## 8. Game Phases / Screens

| Phase | Renderer Function | Trigger |
|---|---|---|
| `title` | `renderTitle()` | Game start |
| `continue_screen` | `renderContinueScreen()` | Enter on title when save exists |
| `playing` | Full render pipeline | Enter pressed on title |
| `gameover` | `renderGameOver()` | Player health → 0 |
| `win` | `renderWin()` | Triforce collected |

---

## 9. Items

| Item | Sprite | Effect | Respawn? |
|---|---|---|---|
| Heart | `heart.png` | +1 health | No |
| Rupee | `rupee.png` | +1 rupee | No |
| Red Rupee | `rupee_red.png` | +5 rupees | No |
| Key | `key.png` | +1 key | No |
| Sword | `sword.png` | Enables sword attack + sword beam | No (permanent pickup) |
| Boomerang | `boomerang.png` | Unlocks boomerang item | No (permanent pickup) |
| Candle | `candle.png` | Unlocks candle item | No (permanent pickup) |
| Shield | `shield.png` | Upgrades shield, 10-hit durability | No |
| Heart Container | `heart.png` (lg) | +1 max health | No |
| Bomb Pickup | `bomb_pickup.png` | +4 bombs | No |
| **Fairy** | `fairy.png` | Full health restore | **YES — 10 seconds (600 frames)** |
| Triforce | `triforce.png` | Win condition | No |

---

## 10. Fire / Candle Flame Animation

The NPC `fire` type (cave torches) uses a 3-frame flicker cycle:

| Frame | Cycle Time | Y Offset | Glow Alpha |
|---|---|---|---|
| 0 | 0–119ms | 0 px | 0.15 |
| 1 | 120–239ms | −1 px | 0.22 (brightest) |
| 2 | 240–359ms | −2 px | 0.10 (dimmest) |

Candle projectiles use the same flicker pattern (sampled from `Date.now()`).

---

## 11. Projectile Types

| Source | projectileType | Visual | Speed | Lifetime |
|---|---|---|---|---|
| Player (full health sword) | `sword_beam` | Yellow-white rect (10×10 + 6×6 center) | 4 px/frame | 80 frames |
| Player (candle) | `candle_flame` | Fire sprite w/ flicker | 3 px/frame | 60 frames |
| Enemy/Octorok/Lynel | — | Fireball sprite | 3 px/frame | 100–120 frames |
| Boss (Aquamentus) | — | Fireball sprite | 3 px/frame | varies |

---

## Screenshot Capture Guide

To capture screenshots, run `bun run dev` in `C:\dev\legend-open-quest` and visit:

| Screen | How to Reach | URL |
|---|---|---|
| Title | App loads | `localhost:5173` |
| Gameplay / Overworld | Press Enter on title | — |
| Dungeon | Enter cave at (0, -1) | — |
| HUD detail | Any gameplay screen | — |
| Game Over | Let health reach 0 | — |
| Win Screen | Collect Triforce | — |
| Sprites page | Navigate directly | `localhost:5173/sprites` |
