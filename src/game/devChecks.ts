import { buildWorldMap } from './maps';
import { SCREEN_COLS, SCREEN_ROWS } from './types';

// Sprint 28.9 Item 6: dev-only structural check for raft dock pairs.
//
// For every Dock in every room, verify that the disembark tile (endCol,
// endRow) is in-bounds, is itself a DOCK tile (type 17), and has at
// least one walkable cardinal neighbor so the kid can step off the
// raft after auto-pilot lands. Surfaces failures via console.error;
// does NOT mutate map data — investigation/fix is a separate sprint.
//
// Tree-shaken out of production by the `import.meta.env.DEV` gate.

// Mirrors the solid set used by aStarPath (engine.ts:887). Anything
// outside this set is treated as walkable for the disembark adjacency
// test. Tile 17 (DOCK) is itself walkable, so we don't add it here.
const SOLID: ReadonlyArray<number> = [1, 2, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21, 23];

export interface DockDevCheckResult {
  pairsChecked: number;
  failures: string[];
}

export function runDockDevCheck(): DockDevCheckResult {
  const rooms = buildWorldMap();
  const failures: string[] = [];
  let pairsChecked = 0;

  for (const [screenKey, room] of rooms) {
    const docks = room.docks;
    if (!docks || docks.length === 0) continue;
    for (const d of docks) {
      pairsChecked++;
      const { tileCol, tileRow, endCol, endRow, rideDir } = d;
      const label = `dock @ screen ${screenKey} start (${tileCol},${tileRow}) → end (${endCol},${endRow}) dir=${rideDir}`;

      if (endCol < 0 || endCol >= SCREEN_COLS || endRow < 0 || endRow >= SCREEN_ROWS) {
        failures.push(`${label}: end out of bounds`);
        continue;
      }
      const endTile = room.tiles[endRow][endCol];
      if (endTile !== 17) {
        failures.push(`${label}: end tile is ${endTile}, expected 17 (DOCK)`);
        continue;
      }

      const neighbors: Array<[number, number]> = [
        [endCol, endRow - 1],
        [endCol, endRow + 1],
        [endCol - 1, endRow],
        [endCol + 1, endRow],
      ];
      const walkableNeighbor = neighbors.some(([c, r]) => {
        if (c < 0 || c >= SCREEN_COLS || r < 0 || r >= SCREEN_ROWS) return false;
        const t = room.tiles[r][c];
        return !SOLID.includes(t);
      });
      if (!walkableNeighbor) {
        failures.push(`${label}: no walkable cardinal neighbor — kid cannot disembark`);
      }
    }
  }

  return { pairsChecked, failures };
}

// Optional-chain access so the module is also safely importable from
// non-Vite contexts (Node scripts, Vitest, tsx) where `import.meta.env`
// may be undefined. The Vite production build still tree-shakes when
// DEV resolves to a literal `false`.
if (import.meta.env?.DEV) {
  const result = runDockDevCheck();
  if (result.failures.length > 0) {
    console.error(
      `[devChecks] raft docks: ${result.failures.length} failure(s) across ${result.pairsChecked} dock(s):`,
    );
    for (const f of result.failures) console.error(`  - ${f}`);
  } else {
    console.info(`[devChecks] raft docks: ${result.pairsChecked} dock(s) OK`);
  }
}
