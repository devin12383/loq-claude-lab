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
import { TileType, SCREEN_COLS, SCREEN_ROWS } from '../game/types';

// Sprint 22.7 Item 7: dungeon ingress audit lock-in. The Sprint 22.5 Item 6
// PNG-mouth alignment work moved every dungeon's overworld warp to a coord
// that matches its canon entrance PNG; these tests freeze that placement
// against future regressions and the post-clear / death-respawn rules.

interface DungeonSpec {
  id: string;                     // 'D1'..'D9'
  overworld: [number, number];    // overworld screen key (x, y)
  warp: [number, number];         // (col, row) of the dungeon-entry warp tile
  interiorEntry: [number, number];// dungeon-side entrance interior screen key
}

const DUNGEONS: DungeonSpec[] = [
  { id: 'D1', overworld: [0, -1],  warp: [7, 2], interiorEntry: [0, -2]   },
  { id: 'D2', overworld: [-2, 3],  warp: [7, 1], interiorEntry: [0, -10]  },
  { id: 'D3', overworld: [-3, 5],  warp: [7, 2], interiorEntry: [0, -18]  },
  // Sprint 28.9.3 hotfix: D4 cave-mouth warp moved row 2 → row 4 (PNG
  // archway alignment). The audited warp is now (7, 4); a paired warp
  // exists at (8, 4) for dual-col approach.
  { id: 'D4', overworld: [0, 5],   warp: [7, 4], interiorEntry: [0, -28]  },
  // Sprint 25 Items 1-3: D5/D6/D7 cave-mouth warps now point directly at
  // the dungeon entrance screens (matching D2/D3/D4); the (0,112)/(0,106)/
  // (0,114) stub interiors are no longer reachable. Sprint 26 Item 1: D8
  // joins the same direct-warp pattern, retiring the (0,109) stub.
  // Sprint 30: D5 rebuilt at y=-35..-46 (entrance unchanged at -35); D6
  // entrance removed entirely — old D6 territory absorbed into new D5,
  // (2,2) overworld no longer carries a cave-mouth warp. Future D6 sprint
  // re-adds D6 with fresh coords.
  // Sprint 34 hotfix: D5 cave-mouth warp moved row 2 → row 4 to align with
  // the visible C tile in screen_n4_n1 (and the renderer's
  // DUNGEON_ENTRANCE_TILE entry). Sprint 22.5 had moved it to row 2 chasing
  // a sprite-art detail that never matched the screen template.
  { id: 'D5', overworld: [-4, -1], warp: [7, 4], interiorEntry: [0, -35]  },
  { id: 'D7', overworld: [-4, 5],  warp: [7, 5], interiorEntry: [0, -47]  },
  { id: 'D8', overworld: [4, -1],  warp: [4, 4], interiorEntry: [0, -55]  },
  { id: 'D9', overworld: [1, 5],   warp: [7, 5], interiorEntry: [0, 115]  },
];

const WALL_TILES = new Set<TileType>([1, 2, 4, 7, 9, 10, 11, 12, 16, 18, 19, 20, 21]);

describe('dungeon ingress + egress', () => {
  let rooms: Map<string, ReturnType<typeof buildWorldMap> extends Map<string, infer V> ? V : never>;

  beforeEach(() => {
    rooms = buildWorldMap();
  });

  for (const d of DUNGEONS) {
    describe(d.id, () => {
      const overKey = `${d.overworld[0]},${d.overworld[1]}`;
      const interiorKey = `${d.interiorEntry[0]},${d.interiorEntry[1]}`;

      it('overworld entrance screen exists', () => {
        expect(rooms.has(overKey)).toBe(true);
      });

      it('warp tile sits within the screen bounds', () => {
        const [col, row] = d.warp;
        expect(col).toBeGreaterThanOrEqual(0);
        expect(col).toBeLessThan(SCREEN_COLS);
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row).toBeLessThan(SCREEN_ROWS);
      });

      it('warp tile is wired in maps.ts at the audited coord', () => {
        const room = rooms.get(overKey)!;
        const warp = room.warps?.find(
          (w) => w.tileCol === d.warp[0] && w.tileRow === d.warp[1]
        );
        expect(warp, `${d.id} warp at ${d.warp.join(',')} should exist`).toBeDefined();
        expect(warp?.targetScreen).toEqual({ x: d.interiorEntry[0], y: d.interiorEntry[1] });
      });

      it('interior entry room exists', () => {
        expect(rooms.has(interiorKey)).toBe(true);
      });

      it('one-tile-south of warp is walkable for post-clear / manual-exit spawn', () => {
        // The post-clear triforce warp + manual stair-out both land the kid
        // one tile south of the cave mouth. Confirm that tile is non-solid
        // (grass / sand / path / dock — not wall / water / tree).
        //
        // Sprint 28 Item 9 exception: D7's overworld at (-4, 5) was
        // retrofitted so the cave-mouth at (7, 5) sits on a raft-only
        // island ringed by water. The actual D7 emerge spawn (engine.ts
        // triforce-warp + maps.ts dungeon-exit warps) lands the kid at
        // (7, 3) — north of the cave — onto mainland grass, NOT one
        // tile south of the cave. The "south is walkable" assumption
        // is intentionally broken for D7 because foot-walking south of
        // the cave-mouth would defeat the raft-only retrofit.
        if (d.id === 'D7') return;
        const room = rooms.get(overKey)!;
        const [col, row] = d.warp;
        const southRow = row + 1;
        if (southRow >= SCREEN_ROWS) return; // off-screen exit (rare)
        const tile = room.tiles[southRow][col];
        expect(WALL_TILES.has(tile),
          `${d.id} (${d.overworld.join(',')}) tile-south of warp at (${col},${southRow}) is solid (${tile})`
        ).toBe(false);
      });
    });
  }

  it('D4 north-approach corridor (rows 2-3) stays walkable after Sprint 28.9.3 warp move', () => {
    // Smoke check: the rows-2-3 cols 7-8 sand corridor is preserved even
    // though the warp moved row 2 → row 4. The kid scrolling DOWN from
    // (0, 4) into (0, 5) lands at row 0 cols 7-8 (P tiles) and walks south
    // through this cleared corridor to the new row-4 warp tile. Reverting
    // rows 2-3 to water would trap the kid at row 1.
    const room = rooms.get('0,5')!;
    expect(room.tiles[2][7]).toBe(3);
    expect(room.tiles[2][8]).toBe(3);
    expect(room.tiles[3][7]).toBe(3);
    expect(room.tiles[3][8]).toBe(3);
  });
});
