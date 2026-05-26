# BUG_AUDIT.md — post-Sprint 16 diagnostic sweep

Branch: `audit-bugs-and-d3-visual` (off `hotfix-d2-d3-key-audit`).
Date: 2026-04-25. Author: diagnostic sprint per PR brief.

Scope: 7-area audit + D3 canon comparison. Inline fixes for trivial issues only; everything requiring design/balance/save-shape decisions is logged for follow-up. Key-economy issues are NOT audited here — `hotfix-d1-keys` and `hotfix-d2-d3-key-audit` already covered that ground.

---

## 1. Executive summary

| Severity | Total | Fixed inline | Deferred |
|---|---|---|---|
| BLOCKER | 0 | — | — |
| HIGH | 1 | 1 | 0 |
| MEDIUM | 3 | 1 | 2 |
| LOW | 4 | 2 | 2 |
| **Total** | **8** | **4** | **4** |

**Fixed inline (4 commits):**
- `d233839` — D1 (3,-7) leftover triforce floor pickup removed (HIGH).
- `0bb85c3` — Two stale comments (LOW): D3 boss room red-door wording + `isBossRoomCoord` Sprint-15b shipping note.
- `6f48399` — `respawnState` preserves school cooldown fields with gameFrame rebase (MEDIUM, promoted from §10 deferred item #1).

**Deferred:** see §10.

---

## 2. Area 1 — Math Monster spawn rules

`canSpawnMathMonsterAt` (engine.ts:634) rejects schools, dungeon entrances, hard-coded boss-room coords, and any room with `room.boss` set. The check covers D1/D2/D3 entrances (`isDungeonEntrance` engine.ts:612), three schools (`isSchoolInterior` engine.ts:618), and D3 boss (`isBossRoomCoord` engine.ts:627). D1/D2 boss rooms are caught via `room.boss` (their bosses are defined in maps.ts).

**A* pathfinding** (`aStarPath` engine.ts:548) treats tile 16 (red door) as solid via the `solid: TileType[] = [1, 4, 7, 9, 10, 11, 12, 16]` list. Same list reused in `findEdgeSpawn` (engine.ts:662) and player-movement `alwaysSolid` (engine.ts:2682). All three are consistent.

**Cross-screen respawn** (`respawnMathMonsterAfterScreenChange` engine.ts:736) checks `canSpawnMathMonster` and despawns cleanly when the new screen is a no-spawn zone (line 741-744). `checkScreenTransition` also despawns on entry to a non-spawnable target (engine.ts:2359).

**Findings:**
- ✅ All spawn-rule guards present and consistent. No bugs.
- One stale comment on `isBossRoomCoord` (re: "doesn't ship until Sprint 15b") — fixed inline in commit `0bb85c3`.

---

## 3. Area 2 — Triforce progression

**Sprint 16 unified rule:** every triforce piece drops on boss defeat. No floor pickups.

| Dungeon | Boss | Drop site (engine.ts) | Floor pickup remnant? |
|---|---|---|---|
| D1 | Aquamentus | default branch (line 2562) → drops in (2,-7) | **YES — at (3,-7)** |
| D2 | Dodongo | line 2517-2542 → drops in (0,-15) | No (verified empty (0,-16)) |
| D3 | Manhandla | line 2545-2558 → drops in (0,-25) | No (verified empty boss room base) |

**Bug found:** D1 (3,-7) had `[createItem('triforce', 7, 5)]`. Combined with the open east door of (2,-7) Aquamentus arena (`isExitBlocked` engine.ts:2404 only blocks pre-sword), the kid could walk past Aquamentus and grab the leftover triforce, skipping the boss entirely. Setting `triforcePieces[0] = true` via the pickup case (engine.ts:2119) routes by `sc.y === -7` to D1's pieceIdx 0 either way. **Fixed inline in commit `d233839`** — `(3,-7)` items array emptied to mirror D2's `(0,-16)` post-Sprint-16 pattern.

**Triforce pickup case** (engine.ts:2119-2158): routes by boss-room screen y (sc.y === -7 → D1, -15 || -16 → D2 with -16 back-compat for old saves, -25 → D3). Warp coords:
- D1 → (0,-1) [overworld north of starting screen]
- D2 → (-2,3) [Western Coast]
- D3 → (-3,5) [Southern Coast]

All three warps match their dungeon's overworld entrance neighborhood.

**Minimap waypoint** (renderer.ts:2656-2674): 0 pieces → (0,-1) D1, 1 → (-2,3) D2, 2 → (-3,5) D3, 3+ → no dot. Correct against the engine pickup paths.

---

## 4. Area 3 — Save / continue / death

**Save back-compat** (save.ts):
- New optional fields default cleanly (lines 92-99 build, 156-167 apply).
- Sprint 16 *Taken flags backfill from has<Item> for legacy saves (line 165-167) — ✅ verified.
- `hasCandle` deprecated, accepted but ignored (line 24, 168). ✅
- `selectedItem === 'candle'` coerced to `'boomerang'` (line 178). ✅

**Continue from death** (`respawnState` save.ts:232):
- Dungeon deaths respawn at the dungeon entrance interior — D1 (0,-2), D2 (0,-10), D3 (0,-18) — via `dungeonEntranceFor` (line 204-220). Avoids re-paying tolls. ✅
- Replays per-dungeon-visit tile mutations (unlocked doors, broken walls) via `applyDungeonMutationsToRooms` (line 312). ✅

**MEDIUM finding (FIXED INLINE — promoted from §10 deferred item #1): respawnState drops school cooldown fields.**
The fresh player object built in `respawnState` (save.ts:244-281) didn't copy `manSchoolCooldownEnd`, `womanSchoolCooldownEnd`, `manSchoolQuestionsAnswered`, or `womanSchoolQuestionsAnswered`. They became undefined → 0. Net effect: ALL Continues reset cooldowns regardless of where the kid died, and the Sprint 8 Item 10 D2+-only reset block in `damagePlayer` (engine.ts:2617-2621) was dead code.

**Fix applied:** added the four cooldown fields to `respawnState`'s fresh player block. Cooldown ends are absolute gameFrames so they need rebasing — `respawnState` doesn't carry `gameFrame` forward, so the fresh state starts ticking from 0 and a stale absolute cooldownEnd would lock the kid out for ~5 extra minutes. Rebase: `cooldownEnd_fresh = max(0, cooldownEnd_old - oldGameFrame)`, which yields 0 for D2+ deaths (where damagePlayer pre-zeroed it) and the correctly-remaining frame count for D1/overworld deaths. QuestionsAnswered preserved as-is so a mid-battery kid resumes at the same question.

**MEDIUM finding (deferred): math gate `passedGates` set is per-state, dropped on Continue.**
`passedGatesByState` is a `WeakMap<GameState, Set<string>>` (engine.ts:55). `respawnState` builds a new GameState, so the Set is gone. On Continue, the kid re-answers math at every cave/shop they previously passed. UX impact only — no progression breakage. Deferred per the brief's "flag UX impact" line.

---

## 5. Area 4 — Sprint 16 NPC handoff

| Dungeon | NPC location | Distance from entrance | Sprite | NPC item |
|---|---|---|---|---|
| D1 | (-2,-5) | 2W + 3N (5 rooms) | `old_man` proc (renderer.ts:1710) | fire_sword |
| D2 | (-1,-14) | 1W + 4N (5 rooms) | `old_man` proc | bow |
| D3 | (2,-23) | 2E + 5N (7 rooms) | `old_man` proc | raft |

All three NPCs are deep in the maze (>2 rooms in). All three handler paths (engine.ts:2853-2890) set the `*Taken` flag, trigger the receive animation (`receivingItem` + `receivingItemTimer = 90`), and play the item SFX. The gated red_key drop in each dungeon's pre-boss room renders/picks-up only when the corresponding flag is true (engine.ts:2026, 2063, renderer.ts:2099 all gated identically).

**Path solvability** (post-NPC → red_key → red door → boss):
- D1: NPC (-2,-5) → backtrack to (0,-4) → bomb up to (0,-6) or (1,-4) → (1,-6) red_key → (1,-6)→(2,-6) eLocked + red door at (2,-6) N → boss. Doesn't backtrack through NPC room. ✅
- D2: NPC (-1,-14) → E to (0,-14) → red_key → red door N → boss. Doesn't backtrack through NPC room. ✅
- D3: NPC (2,-23) → W back through (1,-23) → (0,-23) → N to (0,-24) red_key → red door N → boss. Doesn't backtrack through NPC room. ✅

**Findings:**
- ✅ All three NPC handoff flows behave per spec.
- No bugs.

---

## 6. Area 5 — UI / rendering

**Number bond UI** (renderer.ts:210, `renderEncounter`): clean Tri Bond Quest Elegant rendering (font stack at line 408). MedievalSharp removed from the font stack (Sprint 15a Item 5 lock — only mention left is the explanatory comment at line 406-407). No "MATH MONSTER ATTACK" banner overlay (Sprint 11 follow-up Item 3 confirmed at renderer.ts:193-196). All three encounter sources (monster, gate, school) route through the same `renderEncounter` path.

**Heart container display** (renderer.ts:2469-2495): always even-numbered hearts via `Math.ceil(maxHealth/2)`. Heart container increments are `+2` (engine.ts:2208, :2792, :2892) — never leaves a stray half-heart. Half-heart rendering for damage uses `healthInThisHeart === 1` branch.

**Minimap waypoint** (renderer.ts:2641-2674): blinks correctly per progression (0/1/2/3+ pieces case-handled).

**Sprite paths** (spriteMap.ts): cross-referenced against `public/sprites/`. Every path has a matching file:
- 53 enemy sprites → all present.
- 14 boss sprites → all present (incl. Manhandla, Gleeok, Digdogger, Gohma, Ganon for future dungeons).
- 25 Link sprites → all present (Normal + Blue variants + Wooden/White/Magical sword animations + Item-receive frames).
- 14 item sprites → all present (Heart, Key, Bomb, Boomerang, Bow, Compass, Map, Triforce, Rupy, Fire, Recorder, Raft1, Stepladder, Clock).
- 2 NPC sprites in spriteMap (Fairy, Merchant) + 1 referenced inline in renderer (`female_teacher.png` at line 1685) → all present. `old_man` is procedural — no sprite file needed.

**MedievalSharp lock** (renderer.ts:406-408): font stack is `'"Tri Bond Quest Elegant", cursive, serif'`. MedievalSharp confirmed absent from `src/`.

**Findings:**
- ✅ No bugs in UI/rendering.

---

## 7. Area 6 — Edge cases / latent issues

**Hidden shop at (0,113)** (maps.ts:1921): present, with merchant (heart_container 200r, shield 50r) and return warps to (-1,5). Warp into shop is at `(-1,5) tileCol 7 row 4` (maps.ts:1917). ✅

**`npx tsc --noEmit -p tsconfig.app.json`**: zero errors (verified after each fix).

**Heart container at (-3,5) island** (maps.ts:1836): `createItem('heart_container', 13, 5)` — col 13 row 5 is on the island (cols 12-14). Mainland (cols 0-9) is separated by water (cols 9-11). Two dock tiles (col 8 mainland, col 12 island) at row 5 connect via raft (maps.ts:1849-1850). Without raft, kid can step on dock but auto-pilot doesn't trigger (engine.ts:1188 gates on `p.hasRaft`). ✅

**Raft mechanic edge cases:**
- Stepping off mid-ride: ride is auto-pilot (engine.ts:926-948), input is suppressed for the ride duration. ✅
- Saving mid-ride: `raftRide` is in `GameState` but not in `SaveData`. Saving mid-ride loses `raftRide` state on reload. Reload position would still be on the source dock (player position is saved); kid steps onto dock again to retrigger. Acceptable. ✅
- Screen change mid-ride: ride cancels (engine.ts:2351, 2443). ✅

**D2/D3 entry charges 50 rupees per entry** (engine.ts:2298, 2317): both routes deduct 50r and enforce triforce gating. No bypass path found. ✅

**LOW finding (deferred): Pre-existing one-way overworld passages.**
The brief asks specifically about Sprint 10 SW and (-3,5) raft area. Spot-check: (-3,5) has `up: { screenX: -3, screenY: 4 }` and that's it for screen-edge exits — no bidirectional check problem (the up exit is single-direction and the only south-of-(-3,5) destination is the (0,113) potion shop reached via (-1,5)). No comprehensive grid audit performed; would require systematic 1:1 reciprocal-exit verification across all overworld rooms. Deferred — see §10.

**LOW finding (deferred): leftover `.d2bak` files in `src/game/`.**
`engine.ts.d2bak`, `maps.ts.d2bak`, `renderer.ts.d2bak`, `types.ts.d2bak` and several worktree-clones in `.claude/worktrees/`. From earlier hotfixes (per the suffix-backup convention). Cosmetic. Brief allowed `.aubak` for this branch but didn't ask to clean up older suffixes. Deferred.

**LOW finding (FIXED INLINE — Area 7 cleanup): stale D3 boss-room comment.**
Wording about "the locked door on (0,-24) was consumed by the kid's key" — that door is a RED door now (Sprint 16 Item 3) consumed by red_key. Updated in commit `0bb85c3`.

---

## 8. Area 7 — D3 visual faithfulness vs `reference/zelda-canon/dungeons/level3.gif`

**Manji shape (vertical spine + 2 horizontal arms):** canon-faithful per Sprint 15a. The brief explicitly says don't redesign — just refine interiors.

**Canon room interiors vs project D3 templates:**

Canon level3.gif is structured as a Manji cross with 14+ rooms. Each canon room has specific block-tile pillar patterns (typical NES Zelda 1 D3 "Manji-style" decorative blocks at the centre, sometimes flanked by additional pillars). The project's D3 templates (`d3_entrance` … `d3_boss` in maps.ts:1132-1212) use simplified inner patterns — typically two `t[r][c] = X` calls per room placing a couple of pillar tiles.

**Per-room comparison:**

| Project room | Canon equivalent | Visual mismatch | Fix? |
|---|---|---|---|
| (0,-18) entrance | bottom spine entrance | canon has more decorative pillars; ours has 2 corner blocks + stairs | Tolerable deviation (canon is heavily detailed; simplification is by design) |
| (0,-19) approach1 | spine corridor | canon has horizontal block strip; ours has 2 vertical blocks at row 5 | Tolerable |
| (0,-20) compass | compass chamber | canon has central pedestal + pillars; ours has small pedestal pattern | Tolerable |
| (0,-21) center hub | 4-way hub | canon has corner-corner block pattern; ours has 4 corner blocks | Close enough |
| (-1,-21) west wing | west key room | canon has horizontal strip; ours has 2 horizontal blocks | Tolerable |
| (1,-21) east wing | east map room | canon has central blocks; ours has 2 central blocks | Close enough |
| (0,-22) approach2 | spine corridor | canon has diagonal strip; ours has 2 corner blocks | Tolerable |
| (0,-23) top hub | 4-way hub | canon has 4 corner blocks; ours has 4 corner blocks | Match |
| (-1,-23), (-2,-23) | west arm rooms | canon: wallmaster + far-west key; ours: same | Match |
| (1,-23), (2,-23) | east arm rooms | canon: darknut + far-east key; ours: same + raft NPC | Match (NPC additions intentional Sprint 16) |
| (0,-24) pre-boss | pre-boss | canon has a horizontal strip block + locked door N; ours has 2 horizontal blocks + RD on N | Door type differs (canon = locked/reg, ours = red door) — Sprint 16 design, do NOT fix |
| (0,-25) boss | boss arena | canon: 4 Manhandla heads in open arena; ours: open arena | Match |

**Canon reference is too detailed for unambiguous mechanical fixes.** Most "missing" pillars in the project rooms could be restored, but each restoration is a judgement call about which 2-3 of the canon's ~6 pillars to add (canvas is 16×11 tiles — adding all canon pillars would clutter the room). Brief says: "If the canon reference is ambiguous or the project's choice is reasonable, log as 'tolerable deviation' without fixing."

**Findings:**
- Manji shape ✅ canon.
- Room interiors ✅ tolerable deviation (Sprint 15a simplification by design).
- Door types follow Sprint 16's red-door progression rule (don't fix per brief).
- Stale boss-room comment fixed inline in commit `0bb85c3` (counts as cleanup, not visual fix).
- No mechanical visual fixes applied.

---

## 9. Inline fixes applied

| # | Title | Severity | File / line | Commit | Change |
|---|---|---|---|---|---|
| 1 | D1 (3,-7) leftover triforce | HIGH | maps.ts:2104 | `d233839` | Empty items array; rely on Aquamentus defeat handler (default branch in handleBossDefeat) |
| 2 | D3 boss-room stale comment | LOW | maps.ts:2360 | `0bb85c3` | "locked door … consumed by kid's key" → "red door … consumed by kid's red_key" |
| 3 | `isBossRoomCoord` stale Sprint-15b note | LOW | engine.ts:622 | `0bb85c3` | Note that Sprint 15b shipped Manhandla; the hard-coded entry is redundant belt-and-braces |
| 4 | `respawnState` drops school cooldown fields | MEDIUM | save.ts:236-281 | `6f48399` | Promoted from §10 deferred item #1. Added the four cooldown/QuestionsAnswered fields to fresh.player; rebased `cooldownEnd` against `oldGameFrame` so the absolute frame numbers stay correct after the fresh state's `gameFrame` resets to 0 |

---

## 10. Deferred for follow-up

| # | Issue | Severity | Why deferred | Proposed fix sketch | Sprint size |
|---|---|---|---|---|---|
| ~~1~~ | ~~`respawnState` drops school cooldown fields~~ | ~~MEDIUM~~ | **Promoted to inline fix — see §9 row 4.** Cooldown rebase against `oldGameFrame` chosen over option (b) (delete dead code) because Sprint 8 Item 10's intent was to preserve D1/overworld cooldowns and that intent is now actually honoured. | — | — |
| 2 | Math gate `passedGates` Set drops on Continue — kid re-answers cave math after death | MEDIUM | Need to choose between persisting the Set in SaveData (touches save format) or moving it onto state.player. Both are 1-2 file changes but touch save shape, which is excluded from "easy obvious." | Persist `passedGates` as `string[]` on `SaveData` and move WeakMap → field on `state` (or `player`). | S (~30 LOC, save migration) |
| 3 | Sprint 10 SW + (-3,5) raft-area one-way overworld passages | LOW | Brief asked to spot-check; no systematic audit performed. Reciprocal-exit verification needs a script that walks every room.exits and asserts the destination has a return exit. | Write a one-shot audit fn run at app boot in dev that logs missing reciprocals. Or a Vitest test. | S (~50 LOC test) |
| 4 | Leftover `.d2bak` files in `src/game/` (4 files) + `.claude/worktrees/*/.d2bak` files | LOW | Cosmetic. The brief wanted `.aubak` suffix for THIS branch's edits; older suffixes might be intentional preserves from earlier hotfixes. | Confirm no longer needed → delete in a single cleanup commit. Worktree backups can stay (worktrees clean themselves up). | XS (1 commit) |
| 5 | D3 room-interior visual faithfulness vs canon level3.gif | LOW | Each canon room has ~6 decorative pillars; deciding which 2-3 to add per room is a judgement call (canvas is tight at 16×11). Brief says "if the canon reference is ambiguous, log as tolerable deviation." | Per-room pass with reference image side-by-side; ~2-3 pillar adds per room across 11 rooms. | M (~150 LOC across 14 templates, plus visual review) |

---

## 11. Verification

- `npx tsc --noEmit -p tsconfig.app.json` — zero errors after each commit.
- `git log --oneline audit-bugs-and-d3-visual..hotfix-d2-d3-key-audit` — the audit branch is 5 commits ahead of `hotfix-d2-d3-key-audit`: `d233839`, `0bb85c3`, `eab792e` (initial report), plus the cooldown-preservation commit and this report-update commit.
- No source/save format changes that affect existing saves. The (3,-7) triforce removal does not affect already-collected D1 triforces (`triforcePieces[0]` is preserved through `applySave`). The cooldown-preservation change is purely additive — old saves load identically (cooldown fields default to 0 via `?? 0` and rebase math yields 0).

## 12. Rollback

`git checkout hotfix-d2-d3-key-audit` returns to the pre-audit state. Each inline fix can be reverted independently:
- `git revert d233839` — restores the (3,-7) triforce floor pickup (re-introduces the boss-skip exploit).
- `git revert 0bb85c3` — restores the stale comments (purely cosmetic).
- `git revert <respawn>` — drops the cooldown-preservation block; Continue resumes wiping cooldowns universally and Sprint 8 Item 10 returns to dead code.
