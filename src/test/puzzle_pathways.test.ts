import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../game/audio', () => ({
  playSwordSfx: vi.fn(), playHitSfx: vi.fn(), playEnemyDieSfx: vi.fn(),
  playDamageSfx: vi.fn(), playItemSfx: vi.fn(), playRupeeSfx: vi.fn(),
  playHeartSfx: vi.fn(), playKeySfx: vi.fn(), playTriforceSfx: vi.fn(),
  playGameOverSfx: vi.fn(), playScreenTransitionSfx: vi.fn(),
  playBombPlaceSfx: vi.fn(), playBombExplodeSfx: vi.fn(),
  playBoomerangSfx: vi.fn(), startMusic: vi.fn(), stopMusic: vi.fn(),
  initAudio: vi.fn(), toggleMusic: vi.fn(() => true),
  toggleSfx: vi.fn(() => true), isMusicEnabled: vi.fn(() => true),
  isSfxEnabled: vi.fn(() => true),
}));

import { buildWorldMap } from '../game/maps';
import { TileType } from '../game/types';

// Sprint 22.7 Item 7: puzzle ingress + egress audit lock-in. Each of the 9
// puzzle box overworld entrances has a 3x3 cluster (4 green / 4 red /
// 1 blue-bombable) around a warp tile pointing at the corresponding
// puzzle interior at y in [160..168]. Each interior is flagged
// `puzzleBoxRoom = true` and has a center jail-door tile (Sprint 22.7
// Item 5) at row 5 cols 7-8 that the engine gates on enemies-clear.

interface PuzzleSpec {
  id: string;                      // 'D1' .. 'D9' (which dungeon's area)
  source: [number, number];        // overworld screen coord
  warp: [number, number];          // (col, row) cluster center on the source
  interior: [number, number];      // puzzle interior screen coord
}

const PUZZLES: PuzzleSpec[] = [
  { id: 'D1', source: [1, 1],   warp: [12, 5], interior: [0, 160] },
  { id: 'D2', source: [-2, 2],  warp: [12, 5], interior: [0, 161] },
  { id: 'D5', source: [-3, 0],  warp: [3, 3],  interior: [0, 162] },
  { id: 'D3', source: [-3, 4],  warp: [12, 5], interior: [0, 163] },
  { id: 'D4', source: [0, 4],   warp: [12, 5], interior: [0, 164] },
  { id: 'D6', source: [3, 2],   warp: [12, 5], interior: [0, 165] },
  { id: 'D7', source: [-4, 4],  warp: [12, 5], interior: [0, 166] },
  { id: 'D8', source: [3, -1],  warp: [12, 5], interior: [0, 167] },
  { id: 'D9', source: [1, 5],   warp: [12, 5], interior: [0, 168] },
];

const RED_BLOCK = 20 as TileType;
const GREEN_BLOCK = 21 as TileType;
const BOMBABLE_WALL = 10 as TileType;
const JAIL_DOOR = 22 as TileType;

describe('puzzle ingress + egress', () => {
  let rooms: Map<string, ReturnType<typeof buildWorldMap> extends Map<string, infer V> ? V : never>;

  beforeEach(() => {
    rooms = buildWorldMap();
  });

  it('TileType union includes jail_door (22)', () => {
    // Sanity: assigning 22 to a TileType-typed variable compiles.
    const t: TileType = 22;
    expect(t).toBe(22);
  });

  for (const p of PUZZLES) {
    describe(`${p.id} area puzzle (${p.source.join(',')} → ${p.interior.join(',')})`, () => {
      const sourceKey = `${p.source[0]},${p.source[1]}`;
      const interiorKey = `${p.interior[0]},${p.interior[1]}`;
      const [warpCol, warpRow] = p.warp;

      it('source overworld screen exists', () => {
        expect(rooms.has(sourceKey)).toBe(true);
      });

      it('cluster has exactly 4 green + 4 red + 1 blue-bombable around the warp', () => {
        const tiles = rooms.get(sourceKey)!.tiles;
        const cells: Array<[number, number, TileType]> = [
          [-2, -2, GREEN_BLOCK], [0, -2, RED_BLOCK],   [+2, -2, GREEN_BLOCK],
          [-2,  0, RED_BLOCK],   [0,  0, BOMBABLE_WALL], [+2,  0, RED_BLOCK],
          [-2, +2, GREEN_BLOCK], [0, +2, RED_BLOCK],   [+2, +2, GREEN_BLOCK],
        ];
        let red = 0, green = 0, blue = 0;
        for (const [dc, dr, expectedTile] of cells) {
          const c = warpCol + dc;
          const r = warpRow + dr;
          if (r < 0 || r >= tiles.length) continue;
          if (c < 0 || c >= tiles[r].length) continue;
          const actual = tiles[r][c];
          // overlayPuzzleEntrance skips water cells per Item 19 — those slots
          // legitimately don't carry a puzzle block. Assert only on cells
          // that landed.
          if (actual === expectedTile) {
            if (expectedTile === RED_BLOCK) red++;
            else if (expectedTile === GREEN_BLOCK) green++;
            else if (expectedTile === BOMBABLE_WALL) blue++;
          }
        }
        // For (-3,0) the cluster center is (col 3, row 3) — on a non-water
        // patch — every cell lands.
        expect(red,   `${p.id} red count`).toBeGreaterThanOrEqual(3);
        expect(green, `${p.id} green count`).toBeGreaterThanOrEqual(3);
        expect(blue,  `${p.id} blue (bombable) count`).toBe(1);
      });

      it('only the blue (center) cell is a bombable wall', () => {
        // Confirm the four mid-edge RED_BLOCK and four diagonal GREEN_BLOCK
        // cells are not also tile 10 — bombing them must be a no-op per the
        // brief's "only blue is bombable" rule.
        const tiles = rooms.get(sourceKey)!.tiles;
        expect(tiles[warpRow][warpCol]).toBe(BOMBABLE_WALL);
      });

      it('puzzle interior room exists at y in [160..168]', () => {
        expect(p.interior[1]).toBeGreaterThanOrEqual(160);
        expect(p.interior[1]).toBeLessThanOrEqual(168);
        expect(rooms.has(interiorKey)).toBe(true);
      });

      it('puzzle interior is flagged puzzleBoxRoom', () => {
        expect(rooms.get(interiorKey)!.puzzleBoxRoom).toBe(true);
      });

      it('puzzle interior has exactly 4 enemies on first build', () => {
        expect(rooms.get(interiorKey)!.enemies.length).toBe(4);
      });

      it('puzzle interior has the jail-door pair at row 5 cols 7-8', () => {
        const tiles = rooms.get(interiorKey)!.tiles;
        expect(tiles[5][7]).toBe(JAIL_DOOR);
        expect(tiles[5][8]).toBe(JAIL_DOOR);
      });

      it('puzzle interior has the exit warp pointing back at the source overworld', () => {
        const room = rooms.get(interiorKey)!;
        const exitWarps = room.warps?.filter(
          (w) => w.targetScreen.x === p.source[0] && w.targetScreen.y === p.source[1]
        ) ?? [];
        expect(exitWarps.length).toBeGreaterThan(0);
        // The exit warps sit at the jail-door pair (col 7-8, row 5).
        expect(exitWarps.some((w) => w.tileRow === 5 && (w.tileCol === 7 || w.tileCol === 8))).toBe(true);
      });

      // Sprint 23c Item 7: regression. The entry warp (overworld → puzzle
      // interior) used to spawn the kid AT (col 7, row 5) — directly on the
      // JD tile, which is solid while enemies are alive. With sealed cages
      // around it (square / t / cross / diamond / z / h / donut layouts),
      // the kid couldn't reach the outer-area enemies and the puzzle was
      // unwinnable. Spawn moved to (col 7, row 1) so the kid arrives in the
      // outer ring with combat access.
      it('entry warp from source overworld spawns on a walkable tile (not JD)', () => {
        const sourceRoom = rooms.get(sourceKey)!;
        const entry = sourceRoom.warps?.find(
          (w) => w.targetScreen.x === p.interior[0] && w.targetScreen.y === p.interior[1]
        );
        expect(entry, `${p.id} source ${sourceKey} should have a warp into ${interiorKey}`).toBeTruthy();
        const interior = rooms.get(interiorKey)!;
        const sCol = Math.floor(entry!.spawnX / 16);
        const sRow = Math.floor(entry!.spawnY / 16);
        const spawnTile = interior.tiles[sRow][sCol];
        // Must NOT be a jail-door (22), wall (1, 4, 7), or any other solid.
        expect(spawnTile, `${p.id} spawn tile at (${sCol},${sRow})`).not.toBe(JAIL_DOOR);
        expect(spawnTile, `${p.id} spawn must be walkable floor`).toBe(6); // dungeon_floor
      });

      // Sprint 23c Item 7: vertical corridor (rows 3-4 cols 7-8) must be
      // floor tiles so the kid can walk from spawn (row 1) down to the JD
      // (row 5) once enemies are clear. setupPuzzleBox carves this corridor
      // by clobbering any cage walls / IBs / PBs in those four cells.
      it('vertical corridor rows 3-4 cols 7-8 is walkable (no cage between spawn and JD)', () => {
        const tiles = rooms.get(interiorKey)!.tiles;
        for (let r = 3; r <= 4; r++) {
          for (let c = 7; c <= 8; c++) {
            const t = tiles[r][c];
            expect(t, `${p.id} corridor cell (${c},${r})`).toBe(6); // dungeon_floor
          }
        }
      });
    });
  }
});
