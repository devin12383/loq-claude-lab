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

const O = 0; // grass
const W = 2; // water
const P = 13; // path

// Sprint 35 Item 8b — Salmon Run river. Three new screens (5,0)/(6,0)/
// (7,0) east of (4,0), each with a 1-tile east-west river at row 5 and
// a distinct crossing affordance.

describe('Sprint 35 Item 8b — Salmon Run river', () => {
  it('three new screens exist at (5,0)/(6,0)/(7,0)', () => {
    const rooms = buildWorldMap();
    expect(rooms.has('5,0')).toBe(true);
    expect(rooms.has('6,0')).toBe(true);
    expect(rooms.has('7,0')).toBe(true);
  });

  it('(4,0) gains a right exit pointing at (5,0)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('4,0')!;
    expect(r.exits.right).toEqual({ screenX: 5, screenY: 0 });
  });

  it('(5,0) Stepping Stones — row 5 has grass at cols 3, 7, 11 and water elsewhere', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('5,0')!;
    for (let c = 1; c <= 14; c++) {
      const expected = (c === 3 || c === 7 || c === 11) ? O : W;
      expect(r.tiles[5][c], `(5,0) row 5 col ${c}`).toBe(expected);
    }
  });

  it('(6,0) Wood Bridge — row 5 has path tiles at cols 7-8 and water elsewhere', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('6,0')!;
    expect(r.tiles[5][7]).toBe(P);
    expect(r.tiles[5][8]).toBe(P);
    for (const c of [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14]) {
      expect(r.tiles[5][c], `(6,0) row 5 col ${c}`).toBe(W);
    }
  });

  it('(7,0) Lone Stepping — row 5 cols 1-14 are all water (ladder-required)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('7,0')!;
    for (let c = 1; c <= 14; c++) {
      expect(r.tiles[5][c], `(7,0) row 5 col ${c}`).toBe(W);
    }
  });

  it('(7,0) holds a 5r blue_rupee on the south shore as the ladder reward', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('7,0')!;
    const rupee = r.items.find(i => i.type === 'blue_rupee');
    expect(rupee).toBeDefined();
    expect(rupee!.pos.y).toBeGreaterThan(5 * 16); // south of the river
  });

  it('east-west connectivity: (4,0) ↔ (5,0) ↔ (6,0) ↔ (7,0)', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('5,0')!.exits.left).toEqual({ screenX: 4, screenY: 0 });
    expect(rooms.get('5,0')!.exits.right).toEqual({ screenX: 6, screenY: 0 });
    expect(rooms.get('6,0')!.exits.left).toEqual({ screenX: 5, screenY: 0 });
    expect(rooms.get('6,0')!.exits.right).toEqual({ screenX: 7, screenY: 0 });
    expect(rooms.get('7,0')!.exits.left).toEqual({ screenX: 6, screenY: 0 });
  });

  it('BFS from (0,0) reaches all three Salmon Run screens via the room graph', () => {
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
    }
    expect(visited.has('5,0')).toBe(true);
    expect(visited.has('6,0')).toBe(true);
    expect(visited.has('7,0')).toBe(true);
  });
});
