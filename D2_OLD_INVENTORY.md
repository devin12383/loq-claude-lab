# D2 "The Moon" — Pre-Sprint-28.9.4 Layout Inventory

Captured before the Sprint 28.9.4 pacing rebuild. Source: `src/game/maps.ts`
lines 1607-1689 (templates) and 3839-4039 (rooms.set).

## Rooms (12 total)

| Coord    | Const          | Template flags                  | Enemies                                                | Items                              | Exits                                                |
|----------|----------------|---------------------------------|--------------------------------------------------------|------------------------------------|------------------------------------------------------|
| (0,-10)  | d2_entrance    | n, s                            | 2 keese                                                | —                                  | up→(0,-11); warps south to overworld (-2,3)          |
| (0,-11)  | d2_r1          | n, s, e                         | 3 stalfos                                              | key (spine)                        | up→(0,-12), down→(0,-10), right→(1,-11)              |
| (1,-11)  | d2_r2_map      | w                               | 4 keese + 1 wallmaster (2×HP, aggressive)              | map                                | left→(0,-11)                                         |
| (0,-12)  | d2_r3          | nLocked, s, w                   | 3 goriya                                               | heart                              | up→(0,-13), down→(0,-11), left→(-1,-12)              |
| (-1,-12) | d2_r4          | e                               | 2 blade_trap + 2 keese                                 | —                                  | right→(0,-12)                                        |
| (1,-12)  | d2_east_wing_1 | w                               | 2 darknut + 1 wizzrobe                                 | blue_rupee                         | left→(0,-12)                                         |
| (0,-13)  | d2_r5          | n, s, e                         | 2 darknut                                              | —                                  | up→(0,-14), down→(0,-12), right→(1,-13)              |
| (1,-13)  | d2_east_wing_2 | w                               | 1 wallmaster + 2 darknut                               | key + fairy                        | left→(0,-13)                                         |
| (0,-14)  | d2_r6_compass  | n (RED door), s, w              | 4 gels                                                 | compass                            | up→(0,-15), down→(0,-13), left→(-1,-14)              |
| (-1,-14) | d2_r7_bow      | e                               | —                                                      | gated red_key (hasBow)             | right→(0,-14)                                        |
| (0,-15)  | d2_r8_boss     | nLocked, s                      | Dodongo (HP 8, speed 1.2, fireRate 165)                | —                                  | up→(0,-16), down→(0,-14)                             |
| (0,-16)  | d2_r9_triforce | s                               | —                                                      | —                                  | down→(0,-15)                                         |

## Pacing problems (motivating the rebuild)

1. **Linear spine, no real branching.** The 5-room spine (0,-10)..(0,-14)..(0,-15)
   houses entrance, key, locked-door room, compass, and red-door room. Wings
   ((1,-11), (1,-12), (1,-13), (-1,-12), (-1,-14)) are 1-room dead ends — kid
   walks in, kills everything, walks out. No real left/right decision.
2. **Items cluster.** Map (1,-11) is 1 room east; compass on the spine
   itself; bow 1 room west. Kid passes the compass and keeps going north
   without ever having to decide.
3. **East wing is no-thank-you combat.** (1,-12) has wizzrobe + 2 darknut
   guarding a blue_rupee (a token reward). (1,-13) has wallmaster + 2 darknut
   guarding a key + fairy (also off the critical path). Risk vs. reward
   is upside-down — kid skips both wings on any informed playthrough.
4. **Wallmaster everywhere.** Two of D2's rooms feature wallmaster, an
   instant-grab enemy that kills momentum and reads as cheap.

## Bow chain (preserved across the rebuild)

```
old_man NPC handoff at d2_r7_bow → hasBow + bowTaken set
  → red_key drop becomes pickable (gateFlag='hasBow')
  → kid takes red_key
  → opens RD tiles on north wall of d2_r6_compass
  → enters d2_r8_boss → Dodongo → triforce in (0,-16)
```

The Sprint 28.9.4 rebuild keeps this chain end-to-end; only the *placement*
of bow / red_key / red door moves.
