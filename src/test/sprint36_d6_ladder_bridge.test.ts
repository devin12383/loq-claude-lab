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
import { canTraverseWaterTile } from '../game/engine';
import type { Player } from '../game/types';

// Sprint 36 Item 12 — D6 (-1,-65) ladder bridge fix verification.
//
// Per the prior-sprint audit, this room was already rebuilt by Sprint
// 35 Item 8e: a 1-tile-wide vertical water column at col 7 (rows 1-9)
// gates a 30-blue-rupee cache (=150r) on the west half (cols 1-5
// rows 2-7). The brief's "3 blue_rupees on far side" predates that
// rebuild — the current room ships the richer reward.
//
// Tests confirm: water is exactly 1-tile-wide (col 7), surrounding
// cols 6/8 row 3 are walkable floor (so the ladder bridges row-3
// horizontal traversal), and the west half holds ≥ 3 blue rupees
// (the brief's minimum).

function ladderPlayer(): Player {
  return {
    pos: { x: 0, y: 0 }, width: 16, height: 16,
    direction: 'right' as const,
    health: 6, maxHealth: 6,
    attacking: false, attackTimer: 0, invincible: false, invincibleTimer: 0,
    rupees: 0, keys: 0, bombs: 0,
    hasSword: true, hasFireSword: false,
    hasBoomerang: false,
    hasMediumIceBoomerang: false,
    hasShield: false, hasUpgradedShield: false, hasShieldUpgrade: false,
    hasBow: false, arrows: 0,
    hasStepladder: true,
    triforcePieces: new Array(9).fill(false),
    shieldDurability: 0, shieldMaxDurability: 0,
    moveTimer: 0, selectedItem: 'boomerang' as const, knockback: null,
    swordBeamCooldown: 0,
  } as unknown as Player;
}

describe('Sprint 36 Item 12 — D6 (-1,-65) ladder bridge geometry', () => {
  it('water column at col 7 spans rows 1-9 (vertical 1-tile band)', () => {
    const r = buildWorldMap().get('-1,-65')!;
    for (let row = 1; row <= 9; row++) {
      expect(r.tiles[row][7], `(-1,-65) col 7 row ${row} should be water`).toBe(2);
    }
  });

  it('cross-direction is exactly 1 tile wide (cols 6 and 8 row 3 are walkable floor)', () => {
    const r = buildWorldMap().get('-1,-65')!;
    // Floor (6) on both sides of the water column.
    expect(r.tiles[3][6], 'col 6 row 3 should be floor').toBe(6);
    expect(r.tiles[3][8], 'col 8 row 3 should be floor').toBe(6);
    // The water column is exactly 1 cell wide (cols 6 and 8 are not water).
    expect(r.tiles[3][6]).not.toBe(2);
    expect(r.tiles[3][8]).not.toBe(2);
  });
});

describe('Sprint 36 Item 12 — engine bridges the band when player has stepladder', () => {
  it('hasStepladder + facing left across col 7 row 3 = ladder mode allowed', () => {
    const r = buildWorldMap().get('-1,-65')!;
    const player = ladderPlayer();
    // Approaching col 7 (water) from col 8 (floor), facing left → next
    // cell at col 6 is floor → ladder bridges.
    const result = canTraverseWaterTile(
      player,
      r.tiles[3][7],   // target (water)
      r.tiles[3][8],   // from (floor)
      'left',
      r,
      7, 3,
    );
    expect(result.allowed).toBe(true);
    expect(result.mode).toBe('ladder');
  });

  it('NO stepladder → blocked at the water column', () => {
    const r = buildWorldMap().get('-1,-65')!;
    const noLadder = ladderPlayer();
    noLadder.hasStepladder = false;
    const result = canTraverseWaterTile(
      noLadder,
      r.tiles[3][7],
      r.tiles[3][8],
      'left',
      r,
      7, 3,
    );
    expect(result.allowed).toBe(false);
    expect(result.mode).toBe('blocked');
  });
});

describe('Sprint 36 Item 12 — far side has rupee cache (≥ 3 blue rupees)', () => {
  it('west half (cols 1-5) holds at least 3 blue rupees as the post-ladder reward', () => {
    const r = buildWorldMap().get('-1,-65')!;
    const farSide = r.items.filter(
      i => i.type === 'blue_rupee' && (i.pos.x / 16) <= 5,
    );
    expect(farSide.length).toBeGreaterThanOrEqual(3);
  });
});
