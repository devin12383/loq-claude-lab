# Sprint 36 — Full Water Audit (Item 4)

This is a refresh of the Sprint 35 Item 9 water audit
(`docs/water-audit-sprint35.md`) re-run after Sprint 36's overworld
+ dungeon changes. The audit framework lives at
`scripts/audit-water-locks.ts` and is exercised by
`src/test/sprint35_water_audit.test.ts` + this sprint's
`src/test/sprint36_water_audit.test.ts`.

## Summary — zero locks

```
HARD LOCKS:   0
SOFT LOCKS:   0
PROGRESSION:  D1 → D8 walkable in canonical order with the correct
              dungeon-item handoff at each stage.
```

## Counts

| Metric | Sprint 35 | Sprint 36 | Δ |
|--------|-----------|-----------|---|
| Isolated single water tiles | 16 | 16 | 0 |
| Multi-tile water bodies | 58 | 58 | 0 |
| Multi-tile water cells (total) | 945 | 945 | 0 |
| Ladder-required screens | 16 | 16 | 0 |
| Raft-feature screens (have docks) | 12 | 12 | 0 |
| Progression stage reach (non-stepladder) | 192 | **200** | +8 |
| Progression stage reach (stepladder) | 208 | **216** | +8 |

The +8 reach delta accounts for Sprint 36 Item 1's 6 new Moat Town
approach screens (4,4)/(5,4)/(6,4)/(7,4)/(7,3)/(7,2) and Item 18's
2 new D4 loop rooms (-1,-32) and (1,-32). None of the new rooms add
new water — they're pure-grass (overworld approach) or pure-floor
(dungeon loop) screens, so the water-tile counts hold steady.

## Per-stage progression detail

| Stage | Reached | Expected (Stage gates) | Missing |
|-------|---------|------------------------|---------|
| bare | 200 | (0,0), (0,-1), (0,1) | 0 |
| sword | 200 | + (1,0), (-1,0) | 0 |
| fire_sword | 200 | + (-2,3) D2 | 0 |
| bow | 200 | + (-3,5) D3 | 0 |
| raft | 200 | + (0,5), (-4,5), (4,-1) | 0 |
| stepladder | 216 | + Moat Town interior, Salmon Run east, Lily Pad north | 0 |

The pre-stepladder reach number (200) holds across stages bare/sword/
fire_sword/bow/raft because none of those tools open new SCREEN-scope
content — they unlock TILE-scope content (NPCs, doors, gates) within
already-walkable screens. The +16 stepladder delta is exactly the
Sprint 35 Item 8 ladder content + Sprint 36 Item 1 (Moat Town
approach screens are reachable pre-ladder; only the ISLAND screens
themselves are ladder-gated, and those are unchanged).

## Sprint 36 changes summary

| Sprint 36 Item | Water impact | Locks introduced? |
|----------------|--------------|-------------------|
| Item 1 — Moat Town east+south approach | +6 grass screens | none |
| Items 2/3 — Salmon Run + Lily Pad guards | none (already shipped) | none |
| Item 4 — this audit | n/a | n/a |
| Item 5 — boss respawn audit | none | none |
| Item 6 — stale NPC removal | none | none |
| Item 7 — triforce audio gate | none | none |
| Item 8 — math session-bag | none | none |
| Item 9 — Patra hit indicator | none | none |
| Item 10 — (-2,1) tile (7,0) re-rocked | none (cosmetic only) | none |
| Item 11 — D5 post-triforce spawn moved | none | none |
| Item 12 — D6 (-1,-65) regression guard | none (already wired) | none |
| Item 13 — egg sprite + art prompt | none | none |
| Item 14 — Gohma buff (ice laser) | none | none |
| Item 15 — Lanmola buff | none | none |
| Item 16 — Jester teleport | none | none |
| Item 17 — D5 (-2,-37) dino egg key room | none | none |
| Item 18 — D4 scaled rebuild (+2 rooms) | +2 dungeon rooms | none |
| Item 19 — D7 island relocation DEFERRED | none (current entry preserved) | none |
| Item 20 — triforce slot audit | none | none |

## Caveats (carried over from Sprint 35)

The audit operates at the SCREEN scope; tile-level gates (bullseye
targets, sword-front darknut blocks, soft-lock raft islands) are not
modelled and would need a future tile-level pass.

## Audit invocation

Standalone: `npx tsx scripts/audit-water-locks.ts` (prints JSON,
exits non-zero on hard locks).
Test suite: vitest auto-runs `sprint36_water_audit.test.ts` which
imports `auditWaterLocks()` and asserts 0 hard/soft locks + the
full progression chain.
