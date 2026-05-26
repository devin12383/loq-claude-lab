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
const P = 13;

// Sprint 36 Item 2 — Salmon Run river. Per Sprint 36 prior-sprint
// audit, this content already shipped in Sprint 35 Item 8b (commit
// 3828f23): screens (5,0)/(6,0)/(7,0) form the east-west river with
// stones / bridge / ladder crossings. This is a thin regression-guard
// test pinning the geometry so subsequent Sprint 36 churn (D4 rebuild,
// D7 island relocation) doesn't accidentally redraw it.
//
// The brief's added "east crossing geographically closest to D5/D6
// entrance (BFS comparison)" test is intentionally NOT included — east
// of (7,0) was empty world per the 8b commit ("east of (7,0) is
// currently empty world; future overworld expansion can route this
// east shore back toward the canonical D5/D6 approach band"), so any
// BFS-distance comparison would not be load-bearing.

describe('Sprint 36 Item 2 — Salmon Run regression guard', () => {
  it('all 3 river screens still exist', () => {
    const rooms = buildWorldMap();
    expect(rooms.has('5,0')).toBe(true);
    expect(rooms.has('6,0')).toBe(true);
    expect(rooms.has('7,0')).toBe(true);
  });

  it('(5,0) Stepping Stones — row 5 alternates grass at cols 3/7/11 with water elsewhere', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('5,0')!;
    for (let c = 1; c <= 14; c++) {
      const isStone = c === 3 || c === 7 || c === 11;
      expect(r.tiles[5][c], `(5,0) row 5 col ${c} ${isStone ? 'should be grass' : 'should be water'}`)
        .toBe(isStone ? 0 : W);
    }
  });

  it('(6,0) Wood Bridge — row 5 mostly water with a 2-tile path bridge at cols 7-8', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('6,0')!;
    expect(r.tiles[5][7]).toBe(P);
    expect(r.tiles[5][8]).toBe(P);
    // Sample a few water cells.
    expect(r.tiles[5][1]).toBe(W);
    expect(r.tiles[5][14]).toBe(W);
  });

  it('(7,0) Lone Stepping — row 5 is full water, ladder-required', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('7,0')!;
    for (let c = 1; c <= 14; c++) {
      expect(r.tiles[5][c], `(7,0) row 5 col ${c} should be water`).toBe(W);
    }
  });

  it('(4,0) east exit still chains into Salmon Run', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('4,0')!.exits.right).toEqual({ screenX: 5, screenY: 0 });
  });

  it('east-west connectivity across (5,0) → (6,0) → (7,0)', () => {
    const rooms = buildWorldMap();
    expect(rooms.get('5,0')!.exits.right).toEqual({ screenX: 6, screenY: 0 });
    expect(rooms.get('6,0')!.exits.right).toEqual({ screenX: 7, screenY: 0 });
    expect(rooms.get('7,0')!.exits.left).toEqual({ screenX: 6, screenY: 0 });
  });
});
