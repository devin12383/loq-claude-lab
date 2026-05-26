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

// Sprint 23c Item 3: every shop interior must have a SOUTH exit warp on
// row 9 or 10 cols 7-8, so the kid can walk out without needing an ESC
// shortcut. Playtest report: "Shop frozen, no instructions, no exit." —
// the warps existed but the kid didn't realise what to do. Renderer now
// shows "WALK SOUTH TO EXIT" under the slot row; this test enforces that
// the warp itself exists in every shop screen.
const SHOP_SCREENS = ['-2,0', '0,103', '0,113'] as const;

describe('shop south-exit warps (Sprint 23c Item 3)', () => {
  let rooms: ReturnType<typeof buildWorldMap>;

  beforeEach(() => {
    rooms = buildWorldMap();
  });

  for (const key of SHOP_SCREENS) {
    it(`${key} shop has at least one south-edge exit warp`, () => {
      const room = rooms.get(key)!;
      expect(room, `room ${key} should exist`).toBeTruthy();
      const exits = (room.warps ?? []).filter(
        (w) => (w.tileRow === 9 || w.tileRow === 10) && (w.tileCol === 7 || w.tileCol === 8),
      );
      expect(exits.length, `${key} south-exit warps`).toBeGreaterThan(0);
    });
  }
});
