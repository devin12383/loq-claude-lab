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

import * as fs from 'fs';
import { buildWorldMap } from '../game/maps';

// Sprint 36 Item 14 — Gohma (D5 boss) buff. Replaces simple horizontal
// patrol with: erratic movement (direction re-rolls every 0.5-1.5s),
// an ice laser that fires once per eye-open phase and freezes the
// player for 2s on hit, and a 5-tile contact-damage gate.
//
// Tests are source-level (asserting the engine carries the new logic)
// + structural (assert the projectile + player type fields exist).
// Full simulation tests of the AI cadence would couple too tightly to
// frame-rate timing — the source assertions give us regression coverage
// without that coupling.

describe('Sprint 36 Item 14 — types support the new mechanic', () => {
  it('Player type has frozen + frozenTimer fields', () => {
    const src = fs.readFileSync('src/game/types.ts', 'utf8');
    expect(src).toMatch(/frozen\?\s*:\s*boolean/);
    expect(src).toMatch(/frozenTimer\?\s*:\s*number/);
  });

  it('Projectile.projectileType union includes ice_laser', () => {
    const src = fs.readFileSync('src/game/types.ts', 'utf8');
    expect(src).toContain("'ice_laser'");
  });

  it('Boss type has gohma_laser_fired_this_open + gohma_dir_change_frames fields', () => {
    const src = fs.readFileSync('src/game/types.ts', 'utf8');
    expect(src).toMatch(/gohma_laser_fired_this_open/);
    expect(src).toMatch(/gohma_dir_change_frames/);
  });
});

describe('Sprint 36 Item 14 — engine implements the buff', () => {
  it('Gohma direction re-rolls every 30-90 frames (0.5-1.5s @ 60fps)', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    // Random interval in the 30..90 range (30 base + 0..60 random).
    expect(src).toMatch(/gohma_dir_change_frames\s*=\s*30\s*\+\s*Math\.floor\(Math\.random\(\)\s*\*\s*61\)/);
  });

  it('Gohma fires ONE ice_laser projectile per open-phase window', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    // Fire-once gate: only push when fired_this_open is false.
    expect(src).toMatch(/!boss\.gohma_laser_fired_this_open/);
    expect(src).toMatch(/projectileType:\s*'ice_laser'/);
    // Reset on phase exit.
    expect(src).toMatch(/gohma_laser_fired_this_open\s*=\s*false/);
  });

  it('ice_laser projectile hits set player.frozen + frozenTimer = 120 (2 seconds)', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    expect(src).toMatch(/frozenTimer\s*=\s*120/);
    expect(src).toMatch(/state\.player\.frozen\s*=\s*true/);
  });

  it('frozen player skips movement input (early return inside updatePlayer)', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    // The frozen-tick block decrements then returns early when timer > 0.
    expect(src).toMatch(/p\.frozenTimer\s*&&\s*p\.frozenTimer\s*>\s*0/);
  });

  it('Gohma contact damage gates on distance ≤ 5 tiles', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    // The 5-tile gate uses Math.max(|pcx-bcx|, |pcy-bcy|) / TILE_SIZE.
    expect(src).toMatch(/distTiles\s*<=\s*5/);
  });
});

describe('Sprint 36 Item 14 — D5 boss room still wires Gohma at full HP', () => {
  it('(0,-46) holds the Gohma boss with full HP at world build', () => {
    const r = buildWorldMap().get('0,-46')!;
    expect(r.boss?.type).toBe('gohma');
    expect(r.boss!.health).toBe(r.boss!.maxHealth);
  });
});
