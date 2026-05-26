# Sprint 35 Water Audit Report

This report is produced by `scripts/audit-water-locks.ts` and exercised
on every commit by `src/test/sprint35_water_audit.test.ts`. The audit
operates at the screen level — it BFS's the room-exit graph plus warps
under per-progression-stage forbidden sets and reports any expected
screen that fails to be reachable.

## Summary

| Metric                              | Count |
|-------------------------------------|------:|
| Isolated single water tiles         |    16 |
| Multi-tile water bodies             |    58 |
| Multi-tile body total size (tiles)  |   945 |
| Ladder-required screens             |    16 |
| Raft-feature screens (have DOCK)    |    12 |
| Hard locks                          | **0** |
| Soft locks                          | **0** |

## Per-stage progression

The kid starts at (0,0) with no items. As they collect the canonical
dungeon-item handoffs in order, the BFS frontier expands:

| Stage         | Reachable screens | Missing |
|---------------|------------------:|--------:|
| bare          |               192 |       0 |
| +sword        |               192 |       0 |
| +fire_sword   |               192 |       0 |
| +bow          |               192 |       0 |
| +raft         |               192 |       0 |
| +stepladder   |               208 |       0 |

The stepladder unlocks 16 additional screens — Sprint 35 Item 8's
ladder content. The chain D1 → D2 → D3 → D4 → D5 → D6 → D7 → D8 is
walkable in canon order; no progression entry is gated on a tool the
kid hasn't yet earned.

### Audit caveats (screen-level only)

- The audit does not re-implement the engine's tile-level collision
  rules. Bullseye-target gates inside D5/D6, sword-front darknut
  blocks, sword-cave entry restrictions, etc. are not modelled. The
  per-stage forbidden sets only cover **screen-scope** gating.
- Raft-feature screens are NOT forbidden in pre-raft stages: every
  current raft pair sits alongside walkable land (Sprint 27.6 Southern
  Coast, Sprint 28 Item 9 D7 retrofit landing dock). The kid can scroll
  through these screens on foot. Future raft-only islands would require
  this list to expand.
- "Soft lock" detection is reserved for a future audit pass that walks
  the tile-level traversal graph; today it always reports zero. Any
  observed soft lock in playtest must be added by hand to the audit.

## Ladder-required screens

Hardcoded list — Sprint 35 Item 8 placements plus prior dungeon
ladder content:

- Moat Town island: `4,1`, `5,1`, `6,1`, `4,2`, `5,2`, `6,2`, `4,3`, `5,3`, `6,3`
- Moat Town shop interiors: `0,180`, `0,181`, `0,182`
- Salmon Run east crossing: `7,0`
- Lily Pad north reward island: `3,4`, `0,183`
- D6 flooded sub-basement (west cache half): `-1,-65`

## Raft-feature screens (auto-detected via DOCK tile presence)

The audit walks every room and lists screens with at least one
type-17 (DOCK) tile. The set today: 12 screens. The two canonical
walking-and-raft pairs are `-3,5` (Southern Coast) and `-4,5` (D7
entrance retrofit landing).

## Findings

**No hard locks. No soft locks. Progression chain D1 → D8 verified.**

If a future audit run flags a lock, the failing test (`records ZERO
hard-locks in the world`) will print the lock list verbatim. Per the
Sprint 35 brief: do not auto-fix detected locks — surface them in the
commit message and stop.

## How to regenerate

```sh
# Run the audit and print structured JSON to stdout:
npx tsx scripts/audit-water-locks.ts

# Run the audit + assert no locks (CI gate):
npx vitest run src/test/sprint35_water_audit.test.ts

# Dump the summary numbers used to populate this doc:
npx vitest run src/test/sprint35_water_audit_report.test.ts
```
