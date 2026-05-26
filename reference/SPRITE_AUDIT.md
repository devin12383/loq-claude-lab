# Legend Open Quest — Sprite Audit
Generated: 2026-04-10

---

## Reference Sprites (reference/sprites/) — Download Status

19 of 21 GIFs are **404 HTML error pages** from videogamesprites.net — those URLs are dead.
Only 2 actual images downloaded successfully:

| File | Result | Size |
|---|---|---|
| `peahat.gif` | ✅ Real GIF — 32×32 px | 365 bytes |
| `stalfos.gif` | ✅ Real GIF — 30×32 px | 403 bytes |
| All others (19 files) | ❌ 404 HTML page saved as .gif | 1107 bytes each |

**Action:** The videogamesprites.net URLs in `download.bat` are outdated. The 19 broken files should be deleted — they'll mislead any tool that tries to read them as images.

---

## Game Sprites (public/sprites/) — Size & Quality Audit

### 🔴 CRITICAL — Wrong size (AI-generated images used instead of pixel art)

These sprites are huge images (photo/AI scale) being drawn into 16×16 canvas slots.
They load slowly, look wrong at pixel scale, and defeat `image-rendering: pixelated`.

| File | Actual Size | Should Be | File Size | Issue |
|---|---|---|---|---|
| `candle.png` | 1024×1536 | 16×16 | 1.9 MB | AI-generated candle photo |
| `leevers.png` | 1824×1824 | 16×16 | 1.0 MB | AI-generated leever image |
| `rupee.png` | 1024×1501 | 8×16 | 1.8 MB | AI-generated rupee image |
| `rupee_red.png` | 1024×1523 | 8×16 | 1.9 MB | AI-generated red rupee image |
| `floor.png` | 1920×1920 | 16×16 | 184 KB | AI-generated floor texture |
| `tree_sprite.png` | 1920×1920 | 16×16 | 199 KB | AI-generated tree image |
| `octorok_blue.png` | 1024×1024 | 16×16 | 308 KB | AI-generated octorok image |
| `heart.png` | 148×131 | 8×8 | 2.8 KB | Oversized — should be tiny pixel heart |
| `fire.png` | 84×88 | 16×16 | 4.5 KB | Oversized — used for candle projectile |

**Combined wasted load:** ~6.4 MB for sprites that render at 16×16 or smaller.

### 🟡 INVALID

| File | Issue |
|---|---|
| `fence.png` | Not a valid PNG (corrupt or wrong format) |

### ✅ CORRECT — Properly sized pixel art sprites

| File | Size | Notes |
|---|---|---|
| `aquamentus.png` | 32×32 | ✅ Boss sprite, correct 2×2 tile |
| `blade_trap.png` | 16×16 | ✅ |
| `bomb_pickup.png` | 16×16 | ✅ |
| `boomerang.png` | 16×16 | ✅ |
| `cave_entrance.png` | 16×16 | ✅ |
| `darknut.png` | 16×16 | ✅ |
| `dungeon_floor.png` | 16×16 | ✅ |
| `dungeon_wall.png` | 16×16 | ✅ |
| `explosion.png` | 16×16 | ✅ |
| `fairy.png` | 8×10 | ✅ |
| `gravestone.png` | 16×16 | ✅ |
| `keese.png` | 16×16 | ✅ |
| `key.png` | 16×16 | ✅ |
| `locked_door.png` | 16×16 | ✅ |
| `lynel.png` | 16×16 | ✅ |
| `merchant.png` | 16×16 | ✅ |
| `moblin.png` | 16×16 | ✅ |
| `oldman.png` | 16×16 | ✅ |
| `path.png` | 16×16 | ✅ |
| `player.png` | 16×16 | ✅ |
| `rock.png` | 16×16 | ✅ |
| `sand.png` | 16×16 | ✅ |
| `shield.png` | 8×10 | ✅ |
| `stairs.png` | 16×16 | ✅ |
| `stalfos.png` | 16×16 | ✅ |
| `sword.png` | 8×16 | ✅ |
| `triforce.png` | 16×16 | ✅ |
| `wallmaster.png` | 16×16 | ✅ |
| `water.png` | 16×16 | ✅ |
| `wizzrobe.png` | 16×16 | ✅ |

### 🔵 UNUSED / EXTRA (not referenced in renderer.ts)

These files exist in public/sprites/ but are not loaded by the renderer:

| File | Notes |
|---|---|
| `cave_surround.png` | Not in renderer.ts image list |
| `cave_surround_tile.png` | Not in renderer.ts |
| `cave_tile.png` | Not in renderer.ts |
| `caves_and_cliffs.png` | 1031×121 — source/atlas, not used directly |
| `cliff_face.png` | Not in renderer.ts |
| `cliff_tile.png` | Not in renderer.ts |
| `cliff_tile2.png` | Not in renderer.ts |
| `cliff_top.png` | Not in renderer.ts |
| `dpad.png` | 48×48 mobile UI — not in renderer.ts |
| `explosion2.png` | Alternate explosion, not in renderer.ts |
| `tree_tile.png` | Not in renderer.ts |
| `tree_tile2.png` | Not in renderer.ts |
| All `*_raw.png` files | Source/reference, not used in game |
| All `*_generated.png` files | AI-generated sources, not used in game |

---

## Priority Fix List

1. **Replace `candle.png`** — redraw as 16×16 NES-accurate candle pixel art (blue candle, white flame tip). Currently loading 1.9 MB for a 16px slot.
2. **Replace `leevers.png`** — redraw as 16×16. Currently 1 MB.
3. **Replace `rupee.png` and `rupee_red.png`** — redraw as 8×8 or 8×16 pixel gems. Currently ~1.9 MB each.
4. **Replace `floor.png`** — redraw as 16×16 dungeon floor tile. Currently 184 KB.
5. **Replace `tree_sprite.png`** — redraw as 16×16 tree/bush tile. Currently 199 KB.
6. **Replace `octorok_blue.png`** — redraw as 16×16 pixel octorok. Currently 308 KB.
7. **Replace `heart.png`** — redraw as 8×8 pixel heart. Currently 148×131 px.
8. **Replace `fire.png`** — redraw as 16×16 flame sprite. Currently 84×88 px.
9. **Fix or replace `fence.png`** — invalid PNG, will silently fail to load.
10. **Delete 19 broken reference GIFs** — replace with correct NES sprites from a valid source.

---

## NES Reference Dimensions (for redraws)

All NES sprites are drawn on an 8px grid. Standard sizes:

| Category | NES Sprite Size |
|---|---|
| Standard enemy / item / tile | 16×16 px |
| Small items (rupee, heart, key) | 8×8 px |
| Sword, shield | 8×16 px |
| Boss (Aquamentus, Ganon) | 32×32 px |
| HUD heart | 8×8 px |
| Link | 16×16 px (hitbox) / 16×24 visual |
