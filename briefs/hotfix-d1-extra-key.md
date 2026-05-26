Hotfix — D1 missing a key. Kid stuck because not enough yellow keys drop before the first locked door.

CRITICAL — VERIFY WORKING DIRECTORY FIRST:
Run pwd / Get-Location. If not C:\dev-local\legend-open-quest, STOP and report.

Branch off `main`. New branch: `hotfix-d1-extra-key`. Single commit. Run npm test, npx tsc --noEmit, npm run build before merging.

THE PROBLEM: User playtest confirms D1 doesn't have enough keys for the locked doors the kid encounters. Add ONE additional yellow key.

THE FIX:
1. Audit D1 rooms (y=-8 to -2). For each room, count locked doors (tileTypes lockedDoor / 'L' tile / door requiring key) and key drops (createItem('key', ...)).
2. Find the FIRST locked door the kid reaches via BFS from D1 entrance (0,-2). Verify there is a key reachable BEFORE that door.
3. If keys < locked_doors, add ONE additional yellow key in a sensible location:
   - PREFER: an existing D1 room that currently has only enemies/no items, on the path BEFORE the first locked door
   - DO NOT add to: boss room, old-man fire_sword room (already gated), red_door room, heart container room
   - DO NOT touch: existing keys, existing doors, room layouts, exits
4. Commit message must include: which room got the new key, the (x,y) tile, and the BFS proof (key count = locked door count after fix).

DO NOT add multiple keys. ONE key only. If audit shows keys already match locked doors, STOP and report — the bug is something else (e.g. a key sprite not despawning, or a door not unlocking correctly).

Tests in sprint37_d1_key_count.test.ts:
- Count D1 keys (createItem('key',...) in D1 y-band)
- Count D1 locked doors (tile type or door flag in D1 rooms)
- Assert: D1 keys >= D1 locked doors
- BFS from (0,-2) entrance: confirm a key is reachable before each locked door encountered

DO NOT push or merge. User playtests, then merges.

Manual playtest checklist (in commit message):
- Enter D1 → walk to first locked door → key drops in a reachable room before the door
- Open all locked doors in D1 with collected keys
- Defeat Aquamentus → triforce → keys clear (Sprint 34 Item 4 behavior preserved)
