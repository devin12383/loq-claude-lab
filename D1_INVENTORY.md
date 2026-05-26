# D1 "The Eagle" — Reference Inventory

Captured as the design template for the Sprint 28.9.4 D2 pacing rebuild.
D1's branched-with-purpose layout is the feel D2 should match. Source:
`src/game/maps.ts` lines 1492-1604 (templates) and 3554-3837 (rooms.set).

## Rooms (17 total)

| Coord    | Const               | Template flags          | Enemies                                                 | Items                                  | Exits                                                                  |
|----------|---------------------|-------------------------|---------------------------------------------------------|----------------------------------------|------------------------------------------------------------------------|
| (0,-2)   | d1_entrance         | nLocked, s, e, w        | 6 keese                                                 | heart                                  | up→(0,-3) locked, right→(1,-2), left→(-1,-2); warp south to overworld  |
| (-1,-2)  | d1_keese_room       | e                       | 3 keese                                                 | heart                                  | right→(0,-2)                                                           |
| (1,-2)   | d1_stalfos_east     | w                       | stalfos                                                 | —                                      | left→(0,-2)                                                            |
| (0,-3)   | d1_stalfos_above    | n, s                    | 3 stalfos                                               | —                                      | up→(0,-4), down→(0,-2)                                                 |
| (0,-4)   | d1_stalfos_key      | s, e, w                 | 3 stalfos                                               | key                                    | down→(0,-3), right→(1,-4), left→(-1,-4) (bomb wall)                    |
| (1,-4)   | d1_compass          | w                       | 6 keese                                                 | heart                                  | left→(0,-4)                                                            |
| (-1,-4)  | (inline)            | e (bombable wall west)  | 6 keese                                                 | heart                                  | right→(0,-4), up→(-1,-5), left→(-2,-4)                                 |
| (-2,-4)  | (inline)            | e                       | —                                                       | fairy                                  | right→(-1,-4)                                                          |
| (-1,-5)  | d1_gel_block        | e, s, wLocked           | 3 keese                                                 | —                                      | right→(-1,-4), left→(-2,-5)                                            |
| (-2,-5)  | d1_oldman           | e                       | —                                                       | gated red_key (hasFireSword) + NPC     | right→(-1,-5); old_man gives fire_sword                                |
| (0,-6)   | d1_map_room         | n, s, e, w              | 5 keese                                                 | heart                                  | up→(0,-7), down→(0,-4), right→(1,-6), left→(-1,-5)                     |
| (0,-7)   | d1_stalfos_narrow   | s, nLocked              | 3 stalfos                                               | fairy                                  | up→(0,-8), down→(0,-6)                                                 |
| (0,-8)   | d1_goriya           | s, wLocked              | 3 moblin                                                | heart                                  | down→(0,-7), left→(-1,-8)                                              |
| (-1,-8)  | d1_blade_trap       | e                       | 4 blade_trap                                            | —                                      | right→(0,-8); warp tile (3,5) → (-2,-8) after bombing brick (4,5)      |
| (-2,-8)  | (inline)            | (no wall doors)         | 4 keese                                                 | blue_rupee + heart                     | warp back to (-1,-8) via stair (col 2)                                 |
| (1,-6)   | d1_boomerang        | s, eLocked, w           | 3 moblin                                                | key                                    | down→(1,-4), right→(2,-6) locked, left→(0,-6)                          |
| (2,-6)   | d1_wallmaster       | w, n                    | 3 wallmaster                                            | heart                                  | left→(1,-6), up→(2,-7) (RED door — opens with red_key from -2,-5)     |
| (2,-7)   | (boss)              | s, e                    | Aquamentus (HP 9)                                       | —                                      | down→(2,-6), right→(3,-7) (unlocks on boss death)                      |
| (3,-7)   | d1_triforce         | w                       | —                                                       | —                                      | left→(2,-7)                                                            |

## Branched-with-purpose flow (the template D2 should match)

D1 has THREE meaningful arms off the spine, each with a real reward:

1. **East-arm — boomerang chain.** (0,-2) → (1,-2) (small combat) → ... actually
   (1,-2) is a single dead-end room; the real east arm runs (0,-4) → (1,-4)
   → (0,-6) → (1,-6) boomerang+key → (2,-6) wallmaster → (2,-7) boss.
   The east arm IS the critical path: kid must come this way to reach the
   boss because the red door is on the (2,-6)→(2,-7) edge.
2. **West-arm — fire-sword chain.** (0,-4) → bomb wall west → (-1,-4) → (-1,-5)
   → (-2,-5) old_man fire_sword + gated red_key. The kid MUST detour here to
   get the red_key (no red_key, no boss). The bomb-wall puzzle hides the arm
   so the kid has to discover it.
3. **North-spine — map chain.** (0,-2) → (0,-3) → (0,-4) → (0,-6) map → (0,-7)
   → (0,-8) is a dead-end vertical reward branch with hearts and a fairy.
   Optional but rewarding.

### Why this works

- Every room earns its existence — even the "dead end" combat rooms have
  hearts/fairies that compensate the kid for clearing them.
- Items spread across all three arms — kid can't get everything by just
  going north.
- The red_key gate forces a west detour. The boss gate forces an east approach.
  Compass and map go to the spine and east arm. Real left/right decisions.
- Wallmasters appear ONCE — at the boss-approach room (2,-6), where they're
  the final hurdle. Not used as filler.

## Conventions D2 should mirror

- **Locked doors gate progression, not loot.** D1 spends its 1 regular key on
  the (1,-6)→(2,-6) east-arm lock — i.e. the lock is on the critical path.
  D2 should do the same: the regular spine key gates the boss-approach, not a
  side room with a heart.
- **Red key drops in the same room as the dungeon-item NPC.** D1 colocates
  fire_sword NPC + red_key drop at (-2,-5). D2 *currently* colocates bow NPC
  + red_key drop at (-1,-14); the rebuild splits these (bow at (-1,-13),
  red_key at (1,-12) bullseye chamber) because the bullseye mechanic gates the
  drop instead.
- **Wallmaster is a guest, not a regular.** 1 wallmaster room max per dungeon
  (D1 has 1 at (2,-6)). D2's pre-rebuild had 2 ((1,-11) map + (1,-13) east
  wing); the rebuild removes both.
