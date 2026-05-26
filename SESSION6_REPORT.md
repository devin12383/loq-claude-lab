# Session 6 Report: Bug Fixes

## Objective
Fix 8 bugs in the Legend of Stone game identified from playtesting.

## Files Modified
- `src/game/types.ts` — Added receivingItem/receivingItemTimer to Player; added 'clock' to Item type
- `src/game/engine.ts` — BUG 4, 5, 7, 8 logic fixes
- `src/game/renderer.ts` — BUG 1, 2, 3, 6, 8 rendering fixes

---

## BUG 1: Phantom Blue Rectangle in Overworld Corners

**Root cause:** `renderHUD()` modified canvas state (fillStyle, strokeStyle, lineWidth, globalAlpha) without save/restore. State leaked into the game area rendering below.

**Fix:** Wrapped `renderHUD()` in `ctx.save()` / `ctx.restore()` with a clip to `(0, 0, CANVAS_WIDTH, HUD_HEIGHT)`.

```typescript
function renderHUD(...) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_WIDTH, HUD_HEIGHT);
  ctx.clip();
  // ... existing code ...
  ctx.restore(); // ← added at end
}
```

---

## BUG 2: Link Shrinking During Attack

**Root cause:** Attack sprite GIFs are at 2× NES scale (e.g. 32×54px for front attack). Drawing them at hardcoded 16×16 compressed the entire image — body and sword squished together.

**Fix:** Draw at `img.naturalWidth / 2` × `img.naturalHeight / 2` (half natural size = 1× NES scale). Position adjusted per direction so Link's body stays at (x, y):

| Direction | Natural size | Half size | Position offset |
|-----------|-------------|-----------|-----------------|
| down | 32×54 | 16×27 | (x, y) — sword extends below |
| up | 32×56 | 16×28 | (x, y−12) — sword extends above |
| left | 54×34 | 27×17 | (x−11, y) — sword extends left |
| right | 54×34 | 27×17 | flipH mirror — sword extends right |

Walk sprites (30×32 → 15×16) also benefit from natural-size rendering.

---

## BUG 3: Sword Not Visible During Attack

**Root cause:** Attack animation frame alternation used 200ms interval — too slow to clearly show both sword frames during the 12-frame attack window.

**Fix:** Changed attack frame rate from 200ms to 100ms:

```typescript
// Before: const atkFrame = Math.floor(Date.now() / 200) % 2;
const atkFrame = Math.floor(Date.now() / 100) % 2; // BUG 3: 100ms
```

---

## BUG 4: Sword Beam Too Slow

**Root cause:** Sword beam speed was `PROJECTILE_SPEED + 1 = 4` instead of 6.

**Fix:** Hardcoded speed to 6:

```typescript
// Before: speed: PROJECTILE_SPEED + 1,
speed: 6, // BUG 4: must be 6
```

---

## BUG 5: Link Stuck on Gravestones

**Root cause:** Gravestone tiles (tile 11) are solid. If Link spawns or moves into one through edge cases, collision detection would block all escape movement.

**Fix:** Added escape logic at the top of `updatePlayer()`. Each frame, if Link's bounding box overlaps any gravestone tile, try 8 directions and teleport him to the first clear tile:

```typescript
// BUG 5: Escape from gravestone
if (stuckInGrave) {
  const escapes = [
    [0, -TILE_SIZE], [0, TILE_SIZE], [-TILE_SIZE, 0], [TILE_SIZE, 0],
    [-TILE_SIZE, -TILE_SIZE], [TILE_SIZE, -TILE_SIZE],
    [-TILE_SIZE, TILE_SIZE], [TILE_SIZE, TILE_SIZE],
  ];
  for (const [dx, dy] of escapes) {
    if (!collidesWithTiles(p.pos.x + dx, p.pos.y + dy, ...)) {
      p.pos.x += dx; p.pos.y += dy; break;
    }
  }
}
```

---

## BUG 6: Textured Ground Tiles

**Root cause:** Sand tiles (tile 3) used `sandImg` texture and procedural dot rendering, creating a visually distinct sandy area that was inconsistent with the overworld flat color style.

**Fix:** Added tile 3 to the `needsFloorBase` list so it draws flat `#F8E8B8` (same as grass). Removed the sandImg/procedural rendering block:

```typescript
// Before: const needsFloorBase = tile === 1 || tile === 4 || ...
const needsFloorBase = tile === 1 || tile === 3 || tile === 4 || ...; // BUG 6

// tile === 3 block: no texture, base fill already handles it
} else if (tile === 3) {
  // BUG 6: Flat grass color — no sandImg, no procedural texture
}
```

---

## BUG 7: Wrong Enemy Drop Table

**Root cause:** Drop table only had `bomb_pickup`, `heart`, `rupee`. Missing `red_rupee`, `fairy`, `clock` per spec.

**Fix:** Updated both drop sites (regular enemy death + bomb explosion kill):

| Item | Probability |
|------|------------|
| rupee (blue) | 35% |
| heart | 25% |
| bomb_pickup | 15% |
| red_rupee | 15% |
| fairy | 5% |
| clock | 5% |

Added `'clock'` to `Item['type']` union in types.ts. Clock pickup stuns all enemies in current room for 90 frames (~1.5s). Clock renders as a gold procedural clock icon with hour/minute hands.

---

## BUG 8: Sword Receive Animation

**Root cause:** No sword pickup animation. Link would immediately have the sword with no visual feedback.

**Fix:** Added two fields to `Player` interface in types.ts:
```typescript
receivingItem?: boolean;
receivingItemTimer?: number;
```

When sword is collected (floor item OR NPC gift), sets `receivingItem = true`, `receivingItemTimer = 90` (1.5 seconds). During animation:
- Player movement, attacking, and combat are frozen (early return in updatePlayer)
- Renderer shows LINK_SPRITES.item_1/item_2 alternating at 150ms (hold-above-head pose)
- After timer expires: animation clears, dialog "IT'S DANGEROUS TO GO ALONE! TAKE THIS." appears for 4 seconds

---

## Technical Notes

### Sprite Scale
GIF sprites are at 2× NES pixel scale. Correct display scale is `naturalWidth / 2` × `naturalHeight / 2`. Previously all sprites were drawn at hardcoded 16×16 which compressed attack frames (32×54px) into an illegible squish.

### Clock Item
New item type added end-to-end: type union, drop table, pickup logic, rendering, and freeze effect. No gameplay changes beyond what's listed.

### TypeScript
`tsc --noEmit` exits 0. No type errors.

---

## Commit
`b737616` — "Session 6: Fix 8 gameplay and rendering bugs"

## Status: COMPLETE ✓
