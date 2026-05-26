import { describe, expect, it, vi } from 'vitest';

vi.mock('../game/audio', () => ({
  playSwordSfx: vi.fn(),
  playHitSfx: vi.fn(),
  playEnemyDieSfx: vi.fn(),
  playDamageSfx: vi.fn(),
  playItemSfx: vi.fn(),
  playRupeeSfx: vi.fn(),
  playHeartSfx: vi.fn(),
  playKeySfx: vi.fn(),
  playTriforceSfx: vi.fn(),
  playGameOverSfx: vi.fn(),
  playScreenTransitionSfx: vi.fn(),
  playBombPlaceSfx: vi.fn(),
  playBombExplodeSfx: vi.fn(),
  playBoomerangSfx: vi.fn(),
  startMusic: vi.fn(),
  stopMusic: vi.fn(),
  initAudio: vi.fn(),
  toggleMusic: vi.fn(() => true),
  toggleSfx: vi.fn(() => true),
  isMusicEnabled: vi.fn(() => true),
  isSfxEnabled: vi.fn(() => true),
}));

import { createInitialState, updateGame } from '../game/engine';
import { makeEncounter } from '../game/education';

// Sprint 27.1: wrong answers must not let the kid skip the problem by failing
// it. The same problem persists until answered correctly. These tests cover
// the Math Monster (overworld ambush) and the school math NPC battery.

function driveFeedbackToFinalize(state: ReturnType<typeof createInitialState>) {
  // The encounter feedback hold ticks down inside updateGame; one frame is
  // enough when feedbackTimer is set to 1.
  updateGame(state, new Set());
}

describe('Sprint 27.1 — math problem persistence on wrong answer', () => {
  it('Math Monster wrong answer keeps the SAME problem and applies hp penalty', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.encounter = makeEncounter('math', 'monster', { monsterPos: { x: 100, y: 100 } });
    const originalQuestion = state.encounter.question;
    const startHp = state.player.health;

    // Simulate the kid having submitted a wrong answer: the input handler
    // sets feedback='wrong' + feedbackTimer=60; we shortcut to timer=1 so
    // a single updateGame tick triggers finalizeEncounter(state, false).
    state.encounter.inputBuffer = '99';
    state.encounter.hasSubmitted = true;
    state.encounter.feedback = 'wrong';
    state.encounter.feedbackTimer = 1;

    driveFeedbackToFinalize(state);

    expect(state.encounter, 'encounter must persist after wrong answer').not.toBeNull();
    expect(state.encounter!.source).toBe('monster');
    expect(state.encounter!.question, 'same question object — not re-sampled').toBe(originalQuestion);
    expect(state.encounter!.inputBuffer).toBe('');
    expect(state.encounter!.hasSubmitted).toBe(false);
    expect(state.encounter!.feedback).toBe('idle');
    expect(state.player.health).toBe(startHp - 2);
  });

  it('School math NPC wrong answer keeps the SAME problem and does not advance the battery', () => {
    const state = createInitialState();
    state.gamePhase = 'playing';
    state.encounter = makeEncounter('math', 'school');
    state.encounter.schoolNpcKey = 'man';
    state.encounter.batteryQuestionIndex = 0;
    const originalQuestion = state.encounter.question;
    const startHp = state.player.health;
    const startAnswered = state.player.manSchoolQuestionsAnswered ?? 0;

    state.encounter.inputBuffer = '99';
    state.encounter.hasSubmitted = true;
    state.encounter.feedback = 'wrong';
    state.encounter.feedbackTimer = 1;

    driveFeedbackToFinalize(state);

    expect(state.encounter, 'school encounter must persist after wrong answer').not.toBeNull();
    expect(state.encounter!.source).toBe('school');
    expect(state.encounter!.question, 'same question — battery slot must not advance on wrong').toBe(originalQuestion);
    expect(state.encounter!.inputBuffer).toBe('');
    expect(state.encounter!.feedback).toBe('idle');
    expect(state.player.health, 'school wrong answer applies no hp penalty').toBe(startHp);
    expect(state.player.manSchoolQuestionsAnswered ?? 0).toBe(startAnswered);
  });
});
