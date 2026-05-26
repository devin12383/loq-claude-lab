# Sprint 30 — Pre-deletion inventory of old D5 and D6

This file documents the dungeon rooms that occupied y ∈ [-46, -35] before
Sprint 30 demolished them in favor of the new 12-room D5 "Lizard" layout.
Sprint 25 shipped these as untested stubs; Sprint 30 replaces them.

## Old D5 "Lizard" (8 rooms) — Sprint 25 Item 1

Range: y = -35..-40. Boss: Gohma (single-eye, fired projectiles in burst).

| Coord | Template | Role |
|-------|----------|------|
| (0,-35) | `d5_entrance` | Entry hall + dungeon-exit warps to overworld (-4,-1) |
| (0,-36) | `d5_approach` | Map room (3 enemies + map) |
| (0,-37) | `d5_compass` | Compass + key (3 enemies) |
| (0,-38) | `d5_hub` | Hub with red_key drop, 4 exits |
| (-1,-38) | `d5_west` | West wing (2 stalfos) |
| (1,-38) | `d5_east` | East wing (2 stalfos + heart) |
| (0,-39) | `d5_pre_boss` | Pre-boss with RED door north |
| (0,-40) | `d5_boss` | Gohma boss (18 HP, eye open/closed phases firing burst projectiles) |

## Old D6 "Dragon" (8 rooms) — Sprint 25 Item 2

Range: y = -41..-46. Boss: Lanmola (fast erratic mover firing fireballs).

| Coord | Template | Role |
|-------|----------|------|
| (0,-41) | `d6_entrance` | Entry hall + dungeon-exit warps to overworld (2,2) |
| (0,-42) | `d6_approach` | Map room (3 enemies + map) |
| (0,-43) | `d6_compass` | Compass + key (3 enemies) |
| (0,-44) | `d6_hub` | Hub with red_key drop, 4 exits |
| (-1,-44) | `d6_west` | West wing (1 lynel) |
| (1,-44) | `d6_east` | East wing (1 lynel + fairy) |
| (0,-45) | `d6_pre_boss` | Pre-boss with RED door north |
| (0,-46) | `d6_boss` | Lanmola boss (12 HP) |

## What survives the deletion

- **Overworld cave-mouth at (-4,-1):** kept. Now points at the new D5 entrance at the same coord (0,-35).
- **Lanmola AI in engine.ts:** kept, comment-blocked with `Sprint 30: kept for future D6 rebuild` marker, NOT executable until a future D6 is plumbed in.
- **Boss type union in types.ts:** `'lanmola'` stays in the union for the dormant AI.
- **(2,2) overworld screen:** kept as a normal screen; the old D6 cave-mouth warp is removed from it. Future D6 sprint can re-attach a warp.
- **Triforce piece index 5:** unused after this sprint until a future D6 awards it.
- **Block Math / puzzle box rooms (0,162) and (0,165):** independent of dungeons, untouched.

## What gets deleted

- All 16 rooms above.
- All 16 templates: `d5_entrance/approach/compass/hub/west/east/pre_boss/boss`, `d6_entrance/approach/compass/hub/west/east/pre_boss/boss`.
- The (2,2) → (0,-41) D6 warp tile config.
- The D6 entrance gate in engine.ts (`targetScreen.y === -41`).
- The old D5 boss respawn range -35..-40 (replaced by -35..-46 covering the new D5).
- The old D6 boss respawn range -41..-46 (subsumed by new D5).
- The D6 triforce-pickup branch (`sc.y === -46`) is repurposed for D5 (pieceIdx 4, not 5).
- The old Gohma AI body (re-implemented per Sprint 30 spec — 4 HP, eye-only-vulnerable to arrows).

## Why delete instead of preserve

- These 16 rooms occupy exactly the y range needed by the new 12-room D5 layout (y=-35..-46).
- The old D5 was a 6-spine + 2-wing pattern, untested in playtest. The new D5 is a different shape (10-spine with a non-adjacent jump + 2 wing rooms).
- Old D6 was likewise an untested Sprint 25 stub. Re-using its screens for D5 is cheaper than relocating new D5 elsewhere and re-aligning the overworld warp.
- Lanmola AI is preserved as code-only because the future D6 sprint may want to revive it instead of re-implementing.
