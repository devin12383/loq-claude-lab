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

describe('Sprint 36 Item 6 — stale NPC removal', () => {
  it('(0,-12) D2 spine R3 has no NPC at tile (7, 3) ("BOW FOR THE WIN!" hint removed)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('0,-12')!;
    const npcs = r.npcs ?? [];
    const atTile = npcs.find(n => Math.round(n.pos.x / 16) === 7 && Math.round(n.pos.y / 16) === 3);
    expect(atTile).toBeUndefined();
  });

  it('(0,-12) keeps its 2 darknut enemies and exit wiring intact', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('0,-12')!;
    expect(r.exits.up).toEqual({ screenX: 0, screenY: -13 });
    expect(r.exits.down).toEqual({ screenX: 0, screenY: -11 });
    const darknuts = r.enemies.filter(e => e.type === 'darknut');
    expect(darknuts.length).toBe(2);
  });

  it('(0,-21) D3 center hub has no NPC at tile (3, 3) ("THERE IS MORE THAN..." hint removed)', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('0,-21')!;
    const npcs = r.npcs ?? [];
    const atTile = npcs.find(n => Math.round(n.pos.x / 16) === 3 && Math.round(n.pos.y / 16) === 3);
    expect(atTile).toBeUndefined();
  });

  it('(0,-21) keeps its stalfos pair, blue_rupee and 4-way exits', () => {
    const rooms = buildWorldMap();
    const r = rooms.get('0,-21')!;
    expect(r.exits.up).toEqual({ screenX: 0, screenY: -22 });
    expect(r.exits.down).toEqual({ screenX: 0, screenY: -20 });
    expect(r.exits.left).toEqual({ screenX: -1, screenY: -21 });
    expect(r.exits.right).toEqual({ screenX: 1, screenY: -21 });
    expect(r.enemies.filter(e => e.type === 'stalfos').length).toBe(2);
    expect(r.items.filter(i => i.type === 'blue_rupee').length).toBe(1);
  });
});
