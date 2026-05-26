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

const W = 2;
const C = 5;

// Sprint 35 Item 8c — Lily Pad path. New (3,4) screen reachable from
// (3,5) via a new up exit. Row 5 1-tile water band gates the north
// reward island (fairy fountain cave + purple_rupee). South half has
// scattered single-tile water decorations.

describe('Sprint 35 Item 8c — Lily Pad path', () => {
  it('(3,4) screen exists', () => {
    const rooms = buildWorldMap();
    expect(rooms.has('3,4')).toBe(true);
  });

  it('(3,5) has a new up exit pointing at (3,4)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('3,5')!;
    expect(r.exits.up).toEqual({ screenX: 3, screenY: 4 });
  });

  it('(3,4) row 5 cols 1-14 are water (the ladder gate)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('3,4')!;
    for (let c = 1; c <= 14; c++) {
      expect(r.tiles[5][c], `(3,4) row 5 col ${c}`).toBe(W);
    }
  });

  it('(3,4) south half has single-tile water decorations', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('3,4')!;
    // The brief calls for atmospheric single-tile water dots scattered
    // around the south half. We assert the four placements ship.
    expect(r.tiles[7][2]).toBe(W);
    expect(r.tiles[8][6]).toBe(W);
    expect(r.tiles[9][11]).toBe(W);
    expect(r.tiles[7][13]).toBe(W);
  });

  it('(3,4) carries a fairy-fountain cave-mouth on the north reward island at (4,3)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('3,4')!;
    expect(r.tiles[3][4]).toBe(C);
    const warp = r.warps?.find(w => w.targetScreen.x === 0 && w.targetScreen.y === 183);
    expect(warp).toBeDefined();
    expect(warp!.tileCol).toBe(4);
    expect(warp!.tileRow).toBe(3);
  });

  it('(3,4) carries a purple_rupee on the north reward island at (10,3)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('3,4')!;
    const purple = r.items.find(i => i.type === 'purple_rupee');
    expect(purple).toBeDefined();
    expect(purple!.pos).toEqual({ x: 10 * 16, y: 3 * 16 });
  });

  it('(0,183) fairy fountain interior exists with a fairy NPC and stair-out warps to (3,4)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('0,183');
    expect(r).toBeDefined();
    const fairy = r!.items.find(i => i.type === 'fairy');
    expect(fairy).toBeDefined();
    const back = (r!.warps ?? []).find(w => w.targetScreen.x === 3 && w.targetScreen.y === 4);
    expect(back).toBeDefined();
  });

  it('BFS from overworld start (0,0) reaches (3,4) and (0,183) via the room graph', () => {
    const rooms = buildWorldMap();
    const visited = new Set<string>(['0,0']);
    const queue: string[] = ['0,0'];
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
    expect(visited.has('3,4')).toBe(true);
    expect(visited.has('0,183')).toBe(true);
  });
});
