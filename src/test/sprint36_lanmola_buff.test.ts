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

// Sprint 36 Item 15 — Lanmola (D6 boss) buff + audit.
//
// Pre-Sprint-36 Lanmola (Sprint 31 D6 build):
//   * 8 HP
//   * Sword-vulnerable always (no eye-cycle / no head gating); arrows,
//     bombs, sword melee, AND fire-sword light beam all damaged.
//   * Fast erratic mover at 1.5 speed. Direction churn every 90 frames.
//   * Contact damage: 2 HP (full heart). No projectiles fired.
//   * Stun: hurtTimer drives a one-shot direction reverse on hit.
//   * Vulnerability: any player damage source.
//
// Sprint 36 Item 15 changes:
//   * Canonical kill = ARROWS (D6 dragon-theme tradition).
//   * Sword melee → 0 dmg (plinks).
//   * Sword beam (fire_sword light beam) → 0 dmg (plinks).
//   * Pursue speed +30% (1.5 → 1.95).
//   * Direction churn +25% rate (90 → 72 frames).

describe('Sprint 36 Item 15 — Lanmola damage gating', () => {
  it('sword path has a Lanmola branch that plinks (0 dmg)', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    // The new sword-path branch precedes the default else-if and only
    // plays the hit SFX (no b.health-- inside).
    const idx = src.indexOf("} else if (b.type === 'lanmola') {");
    expect(idx, 'sword path should branch on Lanmola').toBeGreaterThan(0);
    const branch = src.slice(idx, idx + 400);
    expect(branch).toContain('playHitSfx()');
    // No health decrement inside the immediate Lanmola block.
    expect(branch.match(/b\.health\s*--/)).toBeNull();
  });

  it('projectile path: only ARROWS damage Lanmola; sword_beam plinks', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    // Locate the projectile-side Lanmola block via its sentinel comment.
    const sentinel = '// Sprint 36 Item 15: only ARROWS damage Lanmola';
    const idx = src.indexOf(sentinel);
    expect(idx, 'projectile-path Lanmola sentinel comment should exist').toBeGreaterThan(0);
    const branch = src.slice(idx, idx + 800);
    // Damage gated on projectileType === 'arrow'.
    expect(branch).toMatch(/projectileType\s*===\s*'arrow'/);
    expect(branch).toContain('b.health -= bossDmg');
  });
});

describe('Sprint 36 Item 15 — aggression numbers', () => {
  it('Lanmola pursue speed = 1.5 × 1.3 (+30%)', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    expect(src).toMatch(/SPD\s*=\s*1\.5\s*\*\s*1\.3/);
  });

  it('Lanmola direction churn cadence = 72 frames (was 90 — +25% rate)', () => {
    const src = fs.readFileSync('src/game/engine.ts', 'utf8');
    expect(src).toMatch(/boss\.moveTimer\s*>=\s*72/);
  });
});
