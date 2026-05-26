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

const W = 2; // water tile

// Sprint 35 Item 8 — ladder world design (dungeon-internal sub-items only;
// the overworld sub-items 8a/8b/8c live in sprint35_ladder_overworld.test.ts
// once they ship).

describe('Sprint 35 Item 8d — D4 flooded throne', () => {
  it('(0,-34) boss room has 4 cosmetic water tiles at interior corners', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-34')!;
    expect(room.tiles[2][2]).toBe(W);
    expect(room.tiles[2][13]).toBe(W);
    expect(room.tiles[8][2]).toBe(W);
    expect(room.tiles[8][13]).toBe(W);
  });

  it('boss room still has the Gleeok boss intact', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('0,-34')!;
    expect(room.boss).toBeDefined();
    expect(room.boss!.type).toBe('gleeok');
  });
});

describe('Sprint 35 Item 8e — D6 flooded sub-basement', () => {
  it('(-1,-65) splits via a vertical water column at col 7 rows 1-9', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('-1,-65')!;
    for (let row = 1; row <= 9; row++) {
      expect(room.tiles[row][7], `row ${row} col 7 should be water`).toBe(W);
    }
  });

  it('the west cache holds 30 blue_rupees (150r total)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('-1,-65')!;
    const blueCount = room.items.filter(i => i.type === 'blue_rupee').length;
    expect(blueCount).toBe(30);
  });

  it('combat removed (no enemies in the cache room)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('-1,-65')!;
    expect(room.enemies.length).toBe(0);
  });
});

describe('Sprint 35 Item 8f — D7 sacrificial pit', () => {
  it('(1,-49) has 4 corner blue_rupees at (1,1) (14,1) (1,9) (14,9)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('1,-49')!;
    const corners = [[1, 1], [14, 1], [1, 9], [14, 9]];
    for (const [c, r] of corners) {
      const has = room.items.some(it => it.type === 'blue_rupee' &&
        it.pos.x === c * 16 && it.pos.y === r * 16);
      expect(has, `expected blue_rupee at (${c},${r})`).toBe(true);
    }
  });

  it('each corner is gated by a 1-tile water orthogonal pair', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('1,-49')!;
    expect(room.tiles[1][2]).toBe(W);
    expect(room.tiles[2][1]).toBe(W);
    expect(room.tiles[1][13]).toBe(W);
    expect(room.tiles[2][14]).toBe(W);
    expect(room.tiles[9][2]).toBe(W);
    expect(room.tiles[8][1]).toBe(W);
    expect(room.tiles[9][13]).toBe(W);
    expect(room.tiles[8][14]).toBe(W);
  });

  it('a 3×3 cosmetic pit sits at rows 4-6 cols 7-9', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('1,-49')!;
    for (let r = 4; r <= 6; r++) {
      for (let c = 7; c <= 9; c++) {
        expect(room.tiles[r][c], `(${c},${r}) should be water`).toBe(W);
      }
    }
  });

  it('combat removed (no enemies in the pit room)', () => {
    const rooms = buildWorldMap();
    const room = rooms.get('1,-49')!;
    expect(room.enemies.length).toBe(0);
  });
});
