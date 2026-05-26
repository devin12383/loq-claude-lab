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

// Tile-walkability: only grass (0), sand (3), cave (5), dungeon floor
// (6), and path (13) are foot-traversable. Rocks/trees/walls/water and
// dungeon walls/locked doors are not.
const WALKABLE = new Set<number>([0, 3, 5, 6, 13]);

describe('Sprint 36 Item 10 — overworld decoration fix', () => {
  it('(-2, 1) tile (col 7, row 0) is non-walkable', () => {
    const r = buildWorldMap().get('-2,1')!;
    const tile = r.tiles[0][7];
    expect(WALKABLE.has(tile), `tile value at [0][7] was ${tile}`).toBe(false);
  });
});
