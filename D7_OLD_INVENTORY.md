# D7 OLD INVENTORY (pre-Sprint-32)

Pre-rebuild snapshot of every room in D7's y-band (`-47..-54`) as of commit `f1184d5`. Captured before the Sprint 32 full rebuild deletes them. Source: `src/game/maps.ts` lines 4928-5018.

8 rooms total — pure linear N-S spine, no wings.

| Coord     | Template       | Enemies                                 | Items                          | Exits        | Notes                                                                                  |
|-----------|----------------|-----------------------------------------|--------------------------------|--------------|----------------------------------------------------------------------------------------|
| `0,-47`   | d7_entrance    | —                                       | —                              | up           | South-warp tiles cols 7-8 rows 9-10 → (-4, 5) cave-mouth.                               |
| `0,-48`   | d7_approach    | keese×2, darknut×1                      | map                            | up, down     | Map on spine — violates "off-spine" principle.                                         |
| `0,-49`   | d7_compass     | wizzrobe×2, moblin×1                    | compass                        | up, down     | Compass on spine — violates "off-spine" principle.                                     |
| `0,-50`   | d7_keyroom     | darknut×2                               | key                            | up (locked), down | Key drop + N-locked door. Stacked-item filler.                                     |
| `0,-51`   | d7_corridor   | **wallmaster×2** ⚠️                      | red_key (un-gated)             | up, down     | **Sprint 30+ rule violation** (no wallmasters in D5+). red_key has no gate.             |
| `0,-52`   | d7_chamber     | lynel×1, darknut×2                      | fairy                          | up, down     | Reward filler on spine; should be a dead-end.                                         |
| `0,-53`   | d7_pre_boss   | darknut×2, wizzrobe×1                   | heart, fairy                   | up, down     | Pre-boss with heart + fairy on spine. North wall has RD tiles cols 7-8.                |
| `0,-54`   | d7_boss        | —                                       | —                              | down         | Patra boss: 3 heads × 8 HP each (24 total). Body drifts; heads fire boss_fireball.      |

## Issues that motivate the rebuild

1. **Wallmasters at (0,-51)** — directly violates the Sprint 30+ rule that D5/D6/D7/D8 must not contain wallmasters (locked in `sprint30_d5.test.ts:323` for D5; D6 covered by `sprint31_d6.test.ts`; D7/D8 had no equivalent guard).
2. **red_key un-gated** — kid grabs the key on first walk-through, no puzzle gate. (Same class of bug just patched in Sprint 28.9.10 for D5/D6.)
3. **Pure linear spine** — no wings, no branching, no "branched-with-purpose." Every room is on the critical path.
4. **Map + compass on spine** — both should sit in off-spine reward rooms.
5. **No bullseye, no bombable walls, no push blocks** — predates Sprint 28.9.4 puzzle primitives.
6. **Stacked items** — map → compass → key → red_key on consecutive screens. No effort gating.
7. **No reward dead-ends** — heart/fairy are dropped onto the spine instead of behind a detour.

Patra AI itself (engine.ts:3272 + renderer.ts:2664) is fully wired and stays untouched in Sprint 32; only the room layout is rebuilt.
