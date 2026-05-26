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

// Sprint 36 Item 3 — Lily Pad path. Per Sprint 36 prior-sprint audit,
// this content already shipped in Sprint 35 Item 8c (commit 968be4e)
// with all the brief's specs:
//   * (3,4) screen with row 5 1-tile water band (ladder gate)
//   * fairy fountain cave-mouth at (4, 3) → (0, 183)
//   * purple_rupee on the far island at (10, 3)
//   * single-tile water decorations on the south half
// This is a thin regression-guard test pinning the geometry so
// subsequent Sprint 36 churn doesn't accidentally redraw it.

describe('Sprint 36 Item 3 — Lily Pad regression guard', () => {
  it('(3,4) screen still exists with the row 5 water band', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('3,4');
    expect(r).toBeDefined();
    for (let c = 1; c <= 14; c++) {
      expect(r!.tiles[5][c], `(3,4) row 5 col ${c} should be water`).toBe(W);
    }
  });

  it('(3,4) far-island fairy fountain cave-mouth at (4, 3) and warp to (0,183)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('3,4')!;
    expect(r.tiles[3][4]).toBe(C);
    const warp = (r.warps ?? []).find(w => w.targetScreen.x === 0 && w.targetScreen.y === 183);
    expect(warp).toBeDefined();
  });

  it('(3,4) far-island treasure: purple_rupee at (10, 3)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('3,4')!;
    const purple = r.items.find(i => i.type === 'purple_rupee');
    expect(purple).toBeDefined();
    expect(purple!.pos).toEqual({ x: 10 * 16, y: 3 * 16 });
  });

  it('(0,183) fountain interior holds the fairy NPC', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('0,183');
    expect(r).toBeDefined();
    const fairy = r!.items.find(i => i.type === 'fairy');
    expect(fairy).toBeDefined();
  });

  it('(3,5) raft island still has the up exit to (3,4)', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('3,5')!.exits.up).toEqual({ screenX: 3, screenY: 4 });
  });
});
