import { describe, expect, it } from 'vitest';
import { buildWorldMap } from '../game/maps';
import { runDockDevCheck } from '../game/devChecks';

// Sprint 28.9.1 Item F — (-3, 5) east-bound dock disembark.
//
// The brief's literal assertion: kid lands on (12, 5), tile is walkable
// AND has at least one walkable neighbor. Both are true in current data
// (DK is walkable, (13, 5) grass O is the neighbor). This test pins
// that contract.
//
// IMPORTANT — actual soft-lock is engine-level, not caught here:
// `canTraverseWaterTile` (engine.ts:5104-5118) treats any dock-target
// approach with a non-water/non-dock fromTile as a "boarding attempt,"
// even when the kid is LEAVING the dock onto adjacent land. Once the
// kid's bbox crosses the col-12/13 boundary (pos.x ≈ 200), fromCol
// jumps to 13 (grass) but bbox still overlaps col 12 (dock); the
// boarding logic fires for (12, 5), findRaftPath returns null (no
// water east), and movement is blocked. Kid wiggles ~8 px and stops.
// Tile-data is fine; the fix needs to live in canTraverseWaterTile —
// out of scope for Sprint 28.9.1 per brief.
const SOLID = new Set([1, 2, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21, 23, 24]);

describe('Sprint 28.9.1 Item F — (-3, 5) east-bound dock disembark', () => {
  it('disembark tile (12, 5) is itself walkable (DK = 17)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('-3,5')!;
    expect(room).toBeTruthy();
    const tile = room.tiles[5][12];
    expect(SOLID.has(tile)).toBe(false);
  });

  it('disembark tile (12, 5) has at least one walkable cardinal neighbor', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('-3,5')!;
    const neighbors: Array<[number, number]> = [
      [12, 4], [12, 6], [11, 5], [13, 5],
    ];
    const walkable = neighbors.filter(([c, r]) => {
      const t = room.tiles[r]?.[c];
      return t !== undefined && !SOLID.has(t);
    });
    expect(walkable.length).toBeGreaterThan(0);
  });

  it('east-bound dock pair on (-3, 5) is registered with the expected coords', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('-3,5')!;
    const east = room.docks?.find(d => d.tileCol === 8 && d.tileRow === 5 && d.rideDir === 'right');
    expect(east).toBeTruthy();
    expect(east!.endCol).toBe(12);
    expect(east!.endRow).toBe(5);
  });
});

describe('Sprint 28.9.1 — dock dev-check still green after C + F changes', () => {
  it('runDockDevCheck reports 0 failures', () => {
    const result = runDockDevCheck();
    expect(result.failures).toEqual([]);
    expect(result.pairsChecked).toBeGreaterThan(0);
  });
});
