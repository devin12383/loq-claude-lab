# D5 (0,-39) Dino Egg — Sprite Art Prompt

This is a written prompt for generating production sprite art for the
D5 dino egg (currently rendered procedurally in `src/game/renderer.ts`
`renderEgg()`). Use as input to Claude image gen, ChatGPT image gen, or
hand it to a pixel-art commission.

## Required outputs

A 5-frame atlas at **16×16 pixels per frame** in NES-Zelda colour
palette, vertically stacked (16×80 PNG total) or horizontally stacked
(80×16 PNG total) — frames in order:

1. **pristine** — undamaged, no cracks. Hp 8-10 of 10.
2. **hairline** — 2-3 thin cracks visible. Hp 5-7.
3. **broken** — 4-5 cracks plus one small dark "interior showing"
   spot near the top half. Hp 2-4.
4. **shattered** — broad fault lines, larger dark void in the centre,
   one or two flakes visibly missing. Hp 1.
5. **hatched** — *blank/transparent.* The hatched stage renders nothing
   (the room spawns red_key + purple_rupee at the egg's tile post-hatch
   and the standard item pass draws those instead). Frame 5 exists in
   the atlas as transparent so the renderer can index by stage without
   a special case.

## Visual direction

- **Silhouette: distinct OVAL.** Wider at the bottom, narrower at the
  top — classic chicken/dino egg silhouette so a 5-year-old recognises
  it immediately. Avoid square or perfectly circular shapes; the
  current procedural placeholder is closer to circular and the user
  has flagged that as not reading as "egg."
- **Body colour: warm cream** (`#F8E8C0`). One-pixel highlight in
  off-white (`#FFFFE8`) on the top-left arc to sell the round shape.
- **Spots: purple** (`#A040E0`, the same hue as `purple_rupee`). Six
  spots placed asymmetrically — varied size (1×1, 2×2, 1×2 mix), no
  grid pattern, reads as random freckling.
- **Cracks: black** (`#000000`) 1-pixel lines that follow plausible
  fault paths (slight zig-zags, not straight rays).
- **Interior void:** very dark purple (`#1C0820`) — implies an inner
  hatchling colour without committing to a specific sprite for
  whatever's inside.

## NES palette discipline

- Total unique colours per frame: ≤ 4 (the NES limit per 8×8 tile is 3
  colours + transparent, but the egg spans two tiles vertically; 4 is
  acceptable).
- No anti-aliasing, no diagonal pixel art half-tones, no gradients.
- Hard pixel edges only.

## Reference

The procedural `renderEgg()` in `src/game/renderer.ts` already
implements the 4-stage crack progression in code — this prompt asks
for sprite art that MATCHES that progression so the swap is purely
"replace the procedural draws with `ctx.drawImage(egg_atlas, …)`"
when the art ships.

## File location

Drop the resulting PNG at `public/sprites/egg_atlas.png` once
generated. The renderer integration patch can then add a sprite-key
import alongside the existing item / fairy atlases.
