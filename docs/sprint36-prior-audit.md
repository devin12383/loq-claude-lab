# Sprint 36 — Prior-Sprint Audit (Item 0)

Branched off `main` at `ca5bf2f` (Sprint 35 merge). This audit walks Sprints 33–35 commits to identify what shipped, what's partial, what's deferred, and where the Sprint 36 brief's assumptions conflict with the actual git state.

## Sprint 33 — shipped in full

All 9 items present in `git log` with matching commits:

| # | Item | Commit | Status |
|---|------|--------|--------|
| 1 | D2 (-1,-13) red_key sprite hides after pickup | 63eb299 | shipped |
| 2 | D2 (0,-14) red_door bullseye gate fully enforced | 3f00057 | shipped |
| 3 | Dodongo spec reconciliation | 38d86d9 | shipped |
| 4 | Patra HP retune 24 → 12 (3 heads × 4) | f8bbc96 | shipped |
| 5 | Delete D1 unreachable room (-2,-8) | a625057 | shipped |
| 6 | (not in commit history under "Sprint 33 Item 6" label) | — | needs verify (likely folded into another) |
| 7 | Fairy shop slot uses NPC_SPRITES.fairy sprite | 7082d65 | shipped |
| 8 | Spelling cave session-bag | be810c2 | shipped |
| 9 | Bombable rupee cache rooms × 8 (D1–D8) | 7db5133 | shipped |

`sprint29` branch deletion: not separately confirmable from commit history; no `sprint29-*` ref present in `git log` recent output.

## Sprint 34 — only 2 of 7 brief items shipped; 5 deferred

The Sprint 34 brief queued in memory had 7 items. Only two `Sprint 34` commits exist:

| Brief Item | Description | Sprint 34 commit | Real status |
|-----------|-------------|------------------|-------------|
| 1 | Water-walkability audit (single-tile walkable rule) | none | **shipped instead in Sprint 35 Item 9** (`scripts/audit-water-locks.ts`, 39afb23) — covers the water-lock side; the single-tile *walkability* rule itself was lock-in earlier (per audit results). |
| 2 | D4 full 12-room rebuild | none | **DEFERRED → Sprint 36 Item 18** |
| 3 | Gohma redesign (homing missile) | none | **DEFERRED + SUPERSEDED → Sprint 36 Item 14 (ice laser, replaces homing missile)** |
| 4 | D5 (0,-39) bullseye leak (4-BE pattern) | none | **DEFERRED — not in Sprint 36 brief** ⚠ |
| 5 | D6 entrance gate fix at (2,2) tile (7,4) | none | **shipped instead in Sprint 35 hotfix** (e999001 "D6 overworld entrance re-attached at (2,2) → (0,-61)") |
| 6 | Post-dungeon key cleanup | 26bc5ea (mislabeled "Item 4" in commit) | shipped — **commit number ≠ brief item number** |
| 7 | Sprint 33 carryover | n/a | n/a |

The Sprint 34 hotfix `7b0b4b7` ("D5 entrance warp aligned with cave-mouth tile") was a different bug — a D5 cave-mouth tile alignment, **not** the brief's Item 5 (D6 entrance). It fixed D5, was correctly labeled as D5. The Sprint 36 brief's audit question ("was wrongly labeled — it fixed D5 not D6?") presupposes a mislabel that does not appear to exist; this hotfix and the D6 entrance fix are *two different fixes* and the D6 one shipped later in Sprint 35.

**Sprint 34 deferred items still owed (not picked up by Sprint 36 brief):**
- ⚠ **D5 (0,-39) bullseye leak (Item 4)** — 4-BE pattern not enforced, only 1 BE shot opens path. Not addressed by Sprint 36 Item 11 (post-triforce loop) or Item 14 (Gohma buff).

## Sprint 35 — 9 items + hotfix all shipped

| # | Item | Commit | Status |
|---|------|--------|--------|
| 1 | purple_rupee (100r tier) | 371cbdb | shipped |
| 2 | D5 (0,-39) egg mechanic | 70ca112 | shipped |
| 3–6 | red_ring + blue_ring + D6/D7 ring NPCs | 821a920 | shipped |
| 7 | Second fairy bottle + aggression scaling | dac19e8 | shipped |
| 8a | Moat Town (3×3 island) | c6163ad | **PARTIAL — only NORTH entry wired; east + south "deferred to a future overworld pass"** |
| 8b | Salmon Run river (3 screens, 3 crossings) | 3828f23 | shipped |
| 8c | Lily Pad path (ladder gap, fairy fountain, purple_rupee) | 968be4e | shipped |
| 8d/e/f | Dungeon-internal ladder world content | 5a9868a | shipped |
| 9 | Full water audit (zero locks, scripts/audit + docs) | 39afb23 | shipped |
| hotfix | D6 overworld entrance at (2,2) → (0,-61) | e999001 | shipped |

## Conflicts with Sprint 36 brief

The brief lists Items 2 (Salmon Run), 3 (Lily Pad), and Item 9 from Sprint 35 as "DEFERRED". **They are not — they shipped.** The sole Sprint 35 deferred Item 8 sub-piece is **8a east + south Moat Town entries** (Item 1 in the Sprint 36 brief).

| Sprint 36 brief item | Actual prior-sprint status | Recommended action |
|----------------------|----------------------------|--------------------|
| **Item 1** Moat Town east+south entries | Genuinely deferred from Sprint 35 8a | **Execute as written** ✓ |
| **Item 2** Salmon Run river | **Already shipped Sprint 35 8b** (3 screens, stones/bridge/ladder, all 3 crossings present) | **SKIP** — re-running would duplicate. Validate with existing `sprint35_salmon_run.test.ts`. The brief's added test "east crossing geographically closest to D5/D6 entrance (BFS comparison)" would *fail* — east of (7,0) is empty world per the 8b commit. Not adding this test. |
| **Item 3** Lily Pad path | **Already shipped Sprint 35 8c** with exact spec: row-5 ladder gap, fairy fountain at (0,183), purple_rupee at (10,3) on far island | **SKIP** — duplicate. `sprint35_lily_pad.test.ts` already covers the requirements. |
| **Item 4** Full water audit | Audit framework shipped Sprint 35 Item 9 (`scripts/audit-water-locks.ts`, `docs/water-audit-sprint35.md`, 0 hard/soft locks) | **Refresh** — re-run audit after Sprint 36 changes; emit `docs/water-audit-sprint36.md`; reuse existing framework. |
| Items 5–20 | New Sprint 36 work | Execute as written |

## Other notable carry-over (not in Sprint 36 brief)

- ⚠ **D5 (0,-39) 4-BE bullseye leak** — Sprint 34 brief Item 4 was never executed. Distinct from Sprint 35 Item 2 (egg mechanic). Recommend surfacing for a future sprint. Not addressed here unless the user redirects.

## Decisions for Sprint 36 execution

1. **Item 1 (Moat Town east+south):** execute. Pick approach screens; wire 1-tile water gaps; tests for all 3 entries.
2. **Item 2 (Salmon Run):** skip code; add a thin verification test file (`sprint36_salmon_run.test.ts`) that re-asserts the 3 crossings still work after Sprint 36 churn — but **drop** the BFS-distance test that would fail.
3. **Item 3 (Lily Pad):** skip code; add `sprint36_lily_pad.test.ts` re-asserting fountain+rupee placement to guard against regressions during D7 relocation / D4 rebuild.
4. **Item 4 (Water audit):** refresh — emit `docs/water-audit-sprint36.md` after all other items land. Re-use `scripts/audit-water-locks.ts`.
5. All other items: execute per brief.

This audit is committed as the Item 0 deliverable; subsequent items begin with Item 1.
