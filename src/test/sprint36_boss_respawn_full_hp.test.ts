import { describe, expect, it, vi, beforeEach } from 'vitest';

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

// Sprint 36 Item 5 — boss respawn full HP audit. Per project canon
// (Sprint 28.9.6), every boss must respawn at full HP when the player
// dies. The mechanic relies on respawnState() rebuilding the rooms
// map via buildWorldMap(), which constructs each boss from a fresh
// template (boss.health = boss.maxHealth at world-build time).
//
// This test enumerates all 8 bosses and asserts full-HP respawn after
// damage + simulated death.

const BOSSES = [
  { dungeon: 'D1', boss: 'aquamentus', room: '2,-7'  },
  { dungeon: 'D2', boss: 'dodongo',    room: '0,-15' },
  { dungeon: 'D3', boss: 'manhandla',  room: '0,-25' },
  { dungeon: 'D4', boss: 'gleeok',     room: '0,-34' },
  { dungeon: 'D5', boss: 'gohma',      room: '0,-46' },
  { dungeon: 'D6', boss: 'lanmola',    room: '0,-72' },
  { dungeon: 'D7', boss: 'patra',      room: '0,-54' },
  { dungeon: 'D8', boss: 'lion',       room: '0,-60' },
];

describe('Sprint 36 Item 5 — every boss spawns at full HP at world build', () => {
  it.each(BOSSES)('$dungeon $boss boss has health === maxHealth at build', ({ boss, room }) => {
    const r = buildWorldMap().get(room)!;
    expect(r.boss, `${boss} boss should be defined at ${room}`).toBeDefined();
    expect(r.boss!.type).toBe(boss);
    expect(r.boss!.health).toBe(r.boss!.maxHealth);
    expect(r.boss!.dead).toBe(false);
    expect(r.boss!.health).toBeGreaterThan(0);
  });
});

describe('Sprint 36 Item 5 — every boss returns at full HP on a fresh world build', () => {
  it.each(BOSSES)('$dungeon $boss is fully healed after a fresh buildWorldMap (death-respawn mechanism)', ({ boss, room }) => {
    // The death-respawn flow in save.ts respawnState() rebuilds the
    // rooms map via buildWorldMap() (line 744). Boss HP returns to max
    // because each room's boss is reconstructed from its template.
    // This test simulates the mechanism: damage one build's boss, then
    // confirm a fresh buildWorldMap gives the boss back at full HP.
    const damaged = buildWorldMap();
    const bossRoom = damaged.get(room)!;
    const initialMax = bossRoom.boss!.maxHealth;
    bossRoom.boss!.health = Math.max(1, Math.floor(initialMax / 2));
    expect(bossRoom.boss!.health).toBeLessThan(initialMax);

    // The death-respawn path: a fresh buildWorldMap produces a fresh
    // boss. The damaged map's mutation does NOT leak into the fresh
    // build (each call constructs new room templates).
    const fresh = buildWorldMap();
    const freshBossRoom = fresh.get(room)!;
    expect(freshBossRoom.boss!.type).toBe(boss);
    expect(freshBossRoom.boss!.health).toBe(freshBossRoom.boss!.maxHealth);
    expect(freshBossRoom.boss!.dead).toBe(false);
  });
});
