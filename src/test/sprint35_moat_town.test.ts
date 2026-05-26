import { describe, expect, it, vi } from 'vitest';

vi.mock('../game/audio', () => ({
  playSwordSfx: vi.fn(), playHitSfx: vi.fn(), playEnemyDieSfx: vi.fn(),
  playDamageSfx: vi.fn(), playItemSfx: vi.fn(), playRupeeSfx: vi.fn(),
  playHeartSfx: vi.fn(), playKeySfx: vi.fn(), playTriforceSfx: vi.fn(),
  playGameOverSfx: vi.fn(), playScreenTransitionSfx: vi.fn(),
  playBombPlaceSfx: vi.fn(), playBombExplodeSfx: vi.fn(),
  playBoomerangSfx: vi.fn(), playShieldPlinkSfx: vi.fn(),
  startMusic: vi.fn(), stopMusic: vi.fn(), playFanfare: vi.fn(),
  initAudio: vi.fn(), toggleMusic: vi.fn(() => true),
  toggleSfx: vi.fn(() => true), isMusicEnabled: vi.fn(() => true),
  isSfxEnabled: vi.fn(() => true),
  startJesterPlaylist: vi.fn(), stopJesterPlaylist: vi.fn(),
  isJesterPlaylistActive: vi.fn(() => false),
  MusicTrack: {},
}));
vi.mock('../game/sfx', () => ({
  playBombSecretSfx: vi.fn(), playBombDudSfx: vi.fn(),
  playPuzzleSolvedSfx: vi.fn(), playArrowReadySfx: vi.fn(),
  playRedDoorSfx: vi.fn(),
}));

import { buildWorldMap } from '../game/maps';
import type { Room } from '../game/types';

const ISLAND_KEYS = [
  '4,1', '5,1', '6,1',
  '4,2', '5,2', '6,2',
  '4,3', '5,3', '6,3',
];
const W = 2; // water tile
const C = 5; // cave_entrance tile

// Sprint 35 Item 8a — Moat Town: 3×3 island of late-game shop screens
// at (4,1)-(6,3). The currently-reachable approach is the north entry
// from (4,0) → (4,1); south + east entries are designed (water gaps in
// place) but their approach screens (5,4) / (7,2) are deferred.

describe('Sprint 35 Item 8a — Moat Town shape', () => {
  it('all 9 island screens exist', () => {
    const rooms = buildWorldMap();
    for (const k of ISLAND_KEYS) {
      expect(rooms.has(k), `expected island screen ${k}`).toBe(true);
    }
  });

  it('(4,0) gains a south exit pointing at (4,1)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('4,0')!;
    expect(room.exits.down).toBeDefined();
    expect(room.exits.down).toEqual({ screenX: 4, screenY: 1 });
  });

  it('(4,1) NW corner has water bands at row 1 and col 1', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('4,1')!;
    for (let c = 1; c <= 14; c++) expect(r.tiles[1][c]).toBe(W);
    for (let row = 1; row <= 9; row++) expect(r.tiles[row][1]).toBe(W);
  });

  it('(5,1) N edge has water at row 1 only', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('5,1')!;
    for (let c = 1; c <= 14; c++) expect(r.tiles[1][c]).toBe(W);
  });

  it('(6,1) NE corner has water at row 1 and col 14', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('6,1')!;
    for (let c = 1; c <= 14; c++) expect(r.tiles[1][c]).toBe(W);
    for (let row = 1; row <= 9; row++) expect(r.tiles[row][14]).toBe(W);
  });

  it('(4,2) W edge has water at col 1 only', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('4,2')!;
    for (let row = 1; row <= 9; row++) expect(r.tiles[row][1]).toBe(W);
  });

  it('(5,2) C centre has 3 cave-mouth shop entries at row 5 cols 4/7/10', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('5,2')!;
    expect(r.tiles[5][4]).toBe(C);
    expect(r.tiles[5][7]).toBe(C);
    expect(r.tiles[5][10]).toBe(C);
  });

  it('(6,2) E edge has water at col 14 only', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('6,2')!;
    for (let row = 1; row <= 9; row++) expect(r.tiles[row][14]).toBe(W);
  });

  it('south-row screens (4,3)/(5,3)/(6,3) all carry the south water band at row 9', () => {
    const rooms = buildWorldMap();
    for (const k of ['4,3', '5,3', '6,3']) {
      const r = rooms.get(k)!;
      for (let c = 1; c <= 14; c++) {
        expect(r.tiles[9][c], `${k} row 9 col ${c} should be water`).toBe(W);
      }
    }
  });
});

describe('Sprint 35 Item 8a — Moat Town shop entries', () => {
  it('(5,2) has 3 warps targeting the new shop interiors at (0,180/181/182)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('5,2')!;
    const targets = (r.warps ?? [])
      .map(w => `${w.targetScreen.x},${w.targetScreen.y}`)
      .sort();
    expect(targets).toEqual(['0,180', '0,181', '0,182']);
  });

  it('(0,180) bait shop stocks fairy at 50r', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('0,180')!;
    const merchant = r.npcs.find(n => n.type === 'merchant');
    expect(merchant).toBeDefined();
    const fairy = merchant!.shopItems!.find(s => s.type === 'fairy');
    expect(fairy).toBeDefined();
    expect(fairy!.cost).toBe(50);
  });

  it('(0,181) arrow shop stocks heart placeholder at 200r (silver_arrow not yet implemented)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('0,181')!;
    const merchant = r.npcs.find(n => n.type === 'merchant');
    expect(merchant).toBeDefined();
    const slot = merchant!.shopItems!.find(s => s.cost === 200);
    expect(slot).toBeDefined();
    expect(slot!.type).toBe('heart');
  });

  it('(0,182) heart container shop stocks heart_container at 250r', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('0,182')!;
    const merchant = r.npcs.find(n => n.type === 'merchant');
    expect(merchant).toBeDefined();
    const hc = merchant!.shopItems!.find(s => s.type === 'heart_container');
    expect(hc).toBeDefined();
    expect(hc!.cost).toBe(250);
  });

  it('each shop interior warps the kid back to (5,2) on stair-out', () => {
    const rooms = buildWorldMap();
    for (const k of ['0,180', '0,181', '0,182']) {
      const r = rooms.get(k)!;
      const back = (r.warps ?? []).find(w => w.targetScreen.x === 5 && w.targetScreen.y === 2);
      expect(back, `${k} should warp back to (5,2)`).toBeDefined();
    }
  });
});

describe('Sprint 35 Item 8a — Moat Town reachability', () => {
  // Helpers — BFS over the room-exit graph + warps.
  function bfs(rooms: Map<string, Room>, start: string): Set<string> {
    const visited = new Set<string>([start]);
    const queue: string[] = [start];
    while (queue.length) {
      const k = queue.shift()!;
      const r = rooms.get(k);
      if (!r) continue;
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const e = r.exits[dir];
        if (!e) continue;
        const nk = `${e.screenX},${e.screenY}`;
        if (!visited.has(nk)) { visited.add(nk); queue.push(nk); }
      }
      for (const w of r.warps ?? []) {
        const nk = `${w.targetScreen.x},${w.targetScreen.y}`;
        if (!visited.has(nk)) { visited.add(nk); queue.push(nk); }
      }
    }
    return visited;
  }

  it('the room-exit graph from (0,0) DOES reach all 3 island shops (BFS ignores water)', () => {
    // The room-graph BFS treats water tiles as transparent — once the
    // kid is on (4,1) the screen-exit graph carries them to every other
    // island screen and into the 3 shop interiors. Pre-ladder gating is
    // tested separately at the engine level (canTraverseWaterTile);
    // here we verify the topology connects.
    const rooms = buildWorldMap();
    const reach = bfs(rooms, '0,0');
    expect(reach.has('0,180')).toBe(true); // bait
    expect(reach.has('0,181')).toBe(true); // arrow
    expect(reach.has('0,182')).toBe(true); // heart container
  });

  it('all 9 island screens are connected to each other via interior exits', () => {
    const rooms = buildWorldMap();
    // BFS within the island only — start at (5,2), follow only exits
    // that land on island keys.
    const islandSet = new Set(ISLAND_KEYS);
    const visited = new Set<string>(['5,2']);
    const queue: string[] = ['5,2'];
    while (queue.length) {
      const k = queue.shift()!;
      const r = rooms.get(k);
      if (!r) continue;
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const e = r.exits[dir];
        if (!e) continue;
        const nk = `${e.screenX},${e.screenY}`;
        if (islandSet.has(nk) && !visited.has(nk)) {
          visited.add(nk);
          queue.push(nk);
        }
      }
    }
    for (const k of ISLAND_KEYS) {
      expect(visited.has(k), `${k} should be reachable from (5,2) within the island`).toBe(true);
    }
  });
});
