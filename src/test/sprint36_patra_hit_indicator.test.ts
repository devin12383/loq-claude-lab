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

import { getPatraTargetHeadIndex } from '../game/engine';
import type { Boss, ManhandlaHead } from '../game/types';

function makeHead(health: number, dead = false, idx = 0): ManhandlaHead {
  return {
    offsetX: idx * 16, offsetY: 0,
    health,
    maxHealth: 4,
    dead,
    fireTimer: 0, fireDir: 'down',
  };
}

function makePatra(heads: ManhandlaHead[]): Boss {
  return {
    type: 'patra',
    pos: { x: 7 * 16, y: 5 * 16 },
    width: 32, height: 32,
    health: heads.reduce((acc, h) => acc + h.health, 0),
    maxHealth: 12,
    direction: 'down',
    moveTimer: 0, attackTimer: 0,
    dead: false, phase: 0,
    hurtTimer: 0,
    heads,
  } as Boss;
}

describe('Sprint 36 Item 9 — Patra hit indicator target selection', () => {
  it('all 3 heads alive at full HP — first head (lowest spawn-order) is the target', () => {
    const boss = makePatra([makeHead(4, false, 0), makeHead(4, false, 1), makeHead(4, false, 2)]);
    expect(getPatraTargetHeadIndex(boss)).toBe(0);
  });

  it('middle head has the lowest HP — it is the target', () => {
    const boss = makePatra([makeHead(4, false, 0), makeHead(1, false, 1), makeHead(4, false, 2)]);
    expect(getPatraTargetHeadIndex(boss)).toBe(1);
  });

  it('two heads dead — alive head is the target regardless of HP', () => {
    const boss = makePatra([makeHead(0, true, 0), makeHead(0, true, 1), makeHead(3, false, 2)]);
    expect(getPatraTargetHeadIndex(boss)).toBe(2);
  });

  it('all heads dead — returns -1 (arrow disappears)', () => {
    const boss = makePatra([makeHead(0, true, 0), makeHead(0, true, 1), makeHead(0, true, 2)]);
    expect(getPatraTargetHeadIndex(boss)).toBe(-1);
  });

  it('boss is null or not Patra — returns -1', () => {
    expect(getPatraTargetHeadIndex(null)).toBe(-1);
    expect(getPatraTargetHeadIndex(undefined)).toBe(-1);
    const notPatra: Boss = {
      type: 'gohma',
      pos: { x: 0, y: 0 }, width: 32, height: 32,
      health: 5, maxHealth: 5, direction: 'down',
      moveTimer: 0, attackTimer: 0,
      dead: false, phase: 0, hurtTimer: 0,
    } as Boss;
    expect(getPatraTargetHeadIndex(notPatra)).toBe(-1);
  });

  it('ties broken by lowest spawn-order index', () => {
    // Two heads tied at HP=2; head 0 wins.
    const boss = makePatra([makeHead(2, false, 0), makeHead(2, false, 1), makeHead(4, false, 2)]);
    expect(getPatraTargetHeadIndex(boss)).toBe(0);
  });
});
