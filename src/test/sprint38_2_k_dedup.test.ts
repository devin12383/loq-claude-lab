import { describe, expect, it, beforeEach, vi } from 'vitest';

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

const banks = vi.hoisted(() => ({
  activeBanks: { math: null, spelling: null, wordProblems: null } as {
    math: unknown; spelling: unknown; wordProblems: unknown;
  },
}));

vi.mock('../content/banks', () => ({
  activeBanks: banks.activeBanks,
}));

import { makeQuestion, _resetNumberBondBag } from '../game/education';
import type { NumberBondQuestion } from '../game/types';

// Sprint 38.2 Item 1 — K-grade number-bond session dedup. K bonds are
// generated procedurally (no bank), so the Sprint 36 index-based mathBag
// couldn't dedup them and a K kid met the same problem repeatedly. Now
// makeQuestion('math','monster') runs them through a per-session Set keyed
// by bond shape. Mirrors the same uniqueness key the engine uses internally.
function bondKey(q: NumberBondQuestion): string {
  return `${q.missing}|${q.whole}|${q.partA}|${q.partB}`;
}

beforeEach(() => {
  _resetNumberBondBag();
  // null math bank → makeQuestion falls through to procedural K number bonds.
  banks.activeBanks.math = null;
  banks.activeBanks.spelling = null;
  banks.activeBanks.wordProblems = null;
});

describe('Sprint 38.2 Item 1 — K number-bond session dedup', () => {
  it('10 successive K bonds are all unique by uniqueness key', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const q = makeQuestion('math', 'monster');
      expect(q.kind).toBe('number_bond');
      seen.add(bondKey(q.data as NumberBondQuestion));
    }
    expect(seen.size, 'first 10 K bonds should be 10 distinct problems').toBe(10);
  });
});
