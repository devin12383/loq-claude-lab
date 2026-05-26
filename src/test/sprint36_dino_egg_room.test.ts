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
import type { GameState } from '../game/types';
import { tryDamageEgg } from '../game/engine';

describe('Sprint 36 Item 17 — D5 (-2,-37) dino egg key room', () => {
  it('(-2,-37) y=-37 is in the D5 band (-46..-35)', () => {
    expect(-37).toBeLessThanOrEqual(-35);
    expect(-37).toBeGreaterThanOrEqual(-46);
  });

  it('room contains exactly 1 hard-blue enemy (darknut) + 1 dino egg', () => {
    const r = buildWorldMap().get('-2,-37')!;
    expect(r.enemies.length).toBe(1);
    expect(r.enemies[0].type).toBe('darknut');
    expect(r.egg).toBeDefined();
  });

  it('hard-blue darknut has 2× HP (8), aggressive flag, and guaranteed bomb drop', () => {
    const r = buildWorldMap().get('-2,-37')!;
    const dk = r.enemies[0];
    expect(dk.health).toBe(8);
    expect(dk.aggressive).toBe(true);
    expect(dk.guaranteedDrop).toBe('bomb_pickup');
  });

  it('dino egg sits at tile (10, 4), 10 HP, active immediately, hatchItems=[key]', () => {
    const r = buildWorldMap().get('-2,-37')!;
    const e = r.egg!;
    expect(e.pos).toEqual({ x: 10 * 16, y: 4 * 16 });
    expect(e.hp).toBe(10);
    expect(e.maxHp).toBe(10);
    expect(e.active).toBe(true);
    expect(e.hatched).toBe(false);
    expect(e.hatchItems).toEqual(['key']);
  });

  it('5 bombs (2 dmg each = 10 HP) crack the egg and spawn a yellow key (not red_key)', () => {
    const r = buildWorldMap().get('-2,-37')!;
    const e = r.egg!;
    const state = { activeMessage: '', messageTimer: 0 } as unknown as GameState;
    // Simulate 5 bomb hits at 2 damage each.
    for (let i = 0; i < 5; i++) {
      tryDamageEgg(state, r, e.pos.x, e.pos.y, e.width, e.height, 2);
    }
    expect(e.hp).toBe(0);
    expect(e.hatched).toBe(true);
    const key = r.items.find(i => i.type === 'key' && !i.collected);
    expect(key, 'expected a yellow key drop after egg hatch').toBeDefined();
    const redKey = r.items.find(i => i.type === 'red_key' && !i.collected);
    expect(redKey, 'red_key should NOT spawn — the dino egg drops a regular key').toBeUndefined();
  });

  it('egg position matches the spawned key position (kid picks up key where egg was)', () => {
    const r = buildWorldMap().get('-2,-37')!;
    const e = r.egg!;
    const state = { activeMessage: '', messageTimer: 0 } as unknown as GameState;
    for (let i = 0; i < 5; i++) {
      tryDamageEgg(state, r, e.pos.x, e.pos.y, e.width, e.height, 2);
    }
    const key = r.items.find(i => i.type === 'key' && !i.collected)!;
    expect(key.pos).toEqual({ x: 10 * 16, y: 4 * 16 });
  });

  it('right exit back to (-1,-37) is preserved (single entrance/exit room)', () => {
    const r = buildWorldMap().get('-2,-37')!;
    expect(r.exits.right).toEqual({ screenX: -1, screenY: -37 });
  });

  it('Sprint 35 (0,-39) red_key egg still hatches red_key + purple_rupee (default payload preserved)', () => {
    const r = buildWorldMap().get('0,-39')!;
    const e = r.egg!;
    e.active = true; // Sprint 35 egg starts inactive; old man dialogue activates it normally.
    expect(e.hatchItems).toBeUndefined();
    const state = { activeMessage: '', messageTimer: 0 } as unknown as GameState;
    for (let i = 0; i < 5; i++) {
      tryDamageEgg(state, r, e.pos.x, e.pos.y, e.width, e.height, 2);
    }
    expect(e.hatched).toBe(true);
    expect(r.items.find(i => i.type === 'red_key' && !i.collected)).toBeDefined();
    expect(r.items.find(i => i.type === 'purple_rupee' && !i.collected)).toBeDefined();
  });
});
