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

const banks = vi.hoisted(() => ({
  activeBanks: { math: null, spelling: null, wordProblems: null } as {
    math: unknown; spelling: unknown; wordProblems: unknown;
  },
}));

vi.mock('../content/banks', () => ({
  activeBanks: banks.activeBanks,
}));

import { makeQuestion, _resetMathBag } from '../game/education';
import type { MathProblem } from '../content/banks/types';

// Sprint 36 Item 8 — math problem session-bag. Mirrors the Sprint 33
// Item 8 spelling fix: pre-fix the math bank was sampled uniform-
// random, so back-to-back repeats and N-encounter droughts before
// some problems appeared were common. Post-fix: shuffle the bank
// into a per-session bag, deal one per encounter, reshuffle when
// the bag empties.

const TEN_MATH_PROBLEMS: MathProblem[] = [
  { skill: 'add-1', prompt: '1+1=', answer: 2 },
  { skill: 'add-2', prompt: '2+2=', answer: 4 },
  { skill: 'add-3', prompt: '3+3=', answer: 6 },
  { skill: 'add-4', prompt: '4+4=', answer: 8 },
  { skill: 'sub-1', prompt: '5-1=', answer: 4 },
  { skill: 'sub-2', prompt: '6-2=', answer: 4 },
  { skill: 'add-5', prompt: '5+5=', answer: 10 },
  { skill: 'sub-3', prompt: '7-3=', answer: 4 },
  { skill: 'add-6', prompt: '6+6=', answer: 12 },
  { skill: 'sub-4', prompt: '8-4=', answer: 4 },
];

beforeEach(() => {
  _resetMathBag();
  banks.activeBanks.math = TEN_MATH_PROBLEMS;
  banks.activeBanks.spelling = null;
  banks.activeBanks.wordProblems = null;
});

describe('Sprint 36 Item 8 — math session-bag (Math Monster / warp gate path)', () => {
  it('all N math problems appear before any repeat (N = pool size)', () => {
    const seen = new Set<string>();
    for (let i = 0; i < TEN_MATH_PROBLEMS.length; i++) {
      const q = makeQuestion('math', 'monster');
      expect(q.kind).toBe('word_problem');
      const data = q.data as { prompt: string };
      seen.add(data.prompt);
    }
    expect(seen.size, 'first 10 encounters should yield 10 unique problems').toBe(TEN_MATH_PROBLEMS.length);
  });

  it('the (N+1)th encounter starts a fresh bag — first repeat is allowed AT the boundary', () => {
    const firstRound: string[] = [];
    for (let i = 0; i < TEN_MATH_PROBLEMS.length; i++) {
      firstRound.push((makeQuestion('math', 'monster').data as { prompt: string }).prompt);
    }
    // Second round starts; we again expect every prompt once before a repeat.
    const secondRound = new Set<string>();
    for (let i = 0; i < TEN_MATH_PROBLEMS.length; i++) {
      secondRound.add((makeQuestion('math', 'monster').data as { prompt: string }).prompt);
    }
    expect(secondRound.size).toBe(TEN_MATH_PROBLEMS.length);
  });

  it('back-to-back encounters do not repeat the same problem within a single bag pass', () => {
    let prev = '';
    for (let i = 0; i < TEN_MATH_PROBLEMS.length; i++) {
      const cur = (makeQuestion('math', 'monster').data as { prompt: string }).prompt;
      if (i > 0) {
        expect(cur, `encounter ${i} should not repeat ${prev}`).not.toBe(prev);
      }
      prev = cur;
    }
  });
});

describe('Sprint 36 Item 8 — math session-bag (school math / word_problems path)', () => {
  beforeEach(() => {
    _resetMathBag();
    banks.activeBanks.math = null;
    banks.activeBanks.spelling = null;
    banks.activeBanks.wordProblems = TEN_MATH_PROBLEMS;
  });

  it('school math also draws from the session bag — N unique problems before repeat', () => {
    const seen = new Set<string>();
    for (let i = 0; i < TEN_MATH_PROBLEMS.length; i++) {
      const q = makeQuestion('math', 'school');
      seen.add((q.data as { prompt: string }).prompt);
    }
    expect(seen.size).toBe(TEN_MATH_PROBLEMS.length);
  });
});
