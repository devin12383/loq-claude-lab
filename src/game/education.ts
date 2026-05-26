// Sprint 3 — Educational features
// Shared logic for number bonds (math) and CVC spelling.
// Pure data + sampling helpers; no React, no canvas, no engine state.

import type {
  EducationalEncounter, EducationalQuestion, NumberBondQuestion, SpellingQuestion, Position, WordProblem,
} from './types';
import { makeWordProblemQuestion } from './wordProblems';
import { activeBanks } from '../content/banks';
import type { MathProblem, SpellingProblem } from '../content/banks/types';

export const NUMBER_BOND_MAX = 11; // sum cap — answers always 1..11, no zero, no negatives

/** Pick a random integer in [min, max] inclusive. */
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Build a fresh number bond question.
 *  - Addition: partA (1..10) + partB (1..11-partA) = whole (missing='whole').
 *    Top-left=partA, top-right=partB, bottom tip=?.
 *  - Subtraction: whole (2..11) minus shownPart (1..whole-1) = missingPart
 *    (missing='partB', partA=shownPart, partB=missingPart).
 *    Top-left=whole, top-right=shownPart (partA), bottom tip=? (partB).
 *  Either way the "?" is always the bottom tip and is always the player's answer.
 */
export function makeNumberBondQuestion(_maxSum = NUMBER_BOND_MAX): NumberBondQuestion {
  const addition = randInt(0, 1) === 0;
  if (addition) {
    const partA = randInt(1, 10);
    const partB = randInt(1, 11 - partA);
    return { whole: partA + partB, partA, partB, missing: 'whole' };
  }
  const whole = randInt(2, 11);
  const shownPart = randInt(1, whole - 1);
  const missingPart = whole - shownPart;
  return { whole, partA: shownPart, partB: missingPart, missing: 'partB' };
}

/** Return the correct numeric answer for a number-bond question. */
export function numberBondAnswer(q: NumberBondQuestion): number {
  if (q.missing === 'whole') return q.whole;
  if (q.missing === 'partA') return q.partA;
  return q.partB;
}

// CVC spelling list — matches the 10 words requested in the sprint brief.
export const SPELLING_WORDS: { word: string; emoji: string; hint: string }[] = [
  { word: 'cat', emoji: '🐱', hint: 'meow' },
  { word: 'hat', emoji: '🎩', hint: 'wear on head' },
  { word: 'bat', emoji: '🦇', hint: 'flies at night' },
  { word: 'dog', emoji: '🐶', hint: 'woof' },
  { word: 'sun', emoji: '☀',  hint: 'in the sky by day' },
  { word: 'bug', emoji: '🐞', hint: 'tiny crawler' },
  { word: 'pig', emoji: '🐷', hint: 'oink' },
  { word: 'cup', emoji: '🥤', hint: 'drink from it' },
  { word: 'bed', emoji: '🛏', hint: 'sleep on it' },
  { word: 'box', emoji: '📦', hint: 'put things inside' },
];

// Sprint 33 Item 8: per-session spelling word bag. Shuffles all 10
// SPELLING_WORDS into a queue; each spelling encounter pops the next
// index. When the bag empties, reshuffle and start over so the kid
// sees every word once before any repeat. Session-scoped: module state
// resets on game restart (no save persistence needed per spec).
let spellingBag: number[] = [];

function refillSpellingBag(): void {
  spellingBag = SPELLING_WORDS.map((_, i) => i);
  // Fisher-Yates shuffle.
  for (let i = spellingBag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [spellingBag[i], spellingBag[j]] = [spellingBag[j], spellingBag[i]];
  }
}

function nextSpellingIndex(): number {
  if (spellingBag.length === 0) refillSpellingBag();
  return spellingBag.shift()!;
}

// Test-only reset hook — vitest can't import a fresh module on demand.
export function _resetSpellingBag(): void {
  spellingBag = [];
}

// Sprint 36 Item 8: per-session math problem bag. Same pattern as
// spellingBag — shuffled queue keyed off the active math bank length;
// every problem appears once before any repeat. Resets on game restart
// (module-scope only). The bag is keyed by length so a bank swap (rare)
// triggers an automatic refill.
let mathBag: number[] = [];
let mathBagBankLen = 0;

function refillMathBag(bankLen: number): void {
  mathBag = Array.from({ length: bankLen }, (_, i) => i);
  for (let i = mathBag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mathBag[i], mathBag[j]] = [mathBag[j], mathBag[i]];
  }
  mathBagBankLen = bankLen;
}

function nextMathIndex(bankLen: number): number {
  if (mathBag.length === 0 || mathBagBankLen !== bankLen) refillMathBag(bankLen);
  return mathBag.shift()!;
}

// Test-only reset hook.
export function _resetMathBag(): void {
  mathBag = [];
  mathBagBankLen = 0;
}

// Sprint 38.2 Item 1: per-session bag for K-grade number bonds. G1 math is
// drawn from a fixed bank, so the index-based mathBag above dedups it. K-grade
// bonds are instead generated procedurally by makeNumberBondQuestion (line ~27,
// no bank), so the index bag can't see them — pre-fix a K kid could meet the
// same bond several times per session. Here we record the uniqueness key of
// every bond served this session in a Set and regenerate on collision. The K
// problem space is finite (110 distinct bonds: 55 addition + 55 subtraction),
// so after RETRY_LIMIT failed attempts we accept a repeat rather than spin —
// by then the kid has seen ample variety. Session-scoped (module state).
const numberBondBag = new Set<string>();
const NUMBER_BOND_RETRY_LIMIT = 20;

/** Uniqueness key for a number bond. `missing` encodes the operator
 *  ('whole' = addition, 'partB' = subtraction) and the three values fix the
 *  exact rendered problem (positions matter, so 3+4 ≠ 4+3). */
function numberBondKey(q: NumberBondQuestion): string {
  return `${q.missing}|${q.whole}|${q.partA}|${q.partB}`;
}

// Test-only reset hook.
export function _resetNumberBondBag(): void {
  numberBondBag.clear();
}

/** Build a fresh K-grade bond not yet served this session (best-effort).
 *  Retries up to NUMBER_BOND_RETRY_LIMIT times on a session-bag collision,
 *  then accepts a repeat (the finite K space can be exhausted in a long run). */
function makeUniqueNumberBondQuestion(): NumberBondQuestion {
  let q = makeNumberBondQuestion();
  for (let tries = 0; tries < NUMBER_BOND_RETRY_LIMIT && numberBondBag.has(numberBondKey(q)); tries++) {
    q = makeNumberBondQuestion();
  }
  numberBondBag.add(numberBondKey(q));
  return q;
}

/** Build a fresh spelling multiple-choice question. Sprint 33 Item 8:
 *  pulls from a per-session shuffled bag so all 10 words appear before
 *  any repeat; previously this was uniform-random with replacement and
 *  could show the same word back-to-back. */
export function makeSpellingQuestion(): SpellingQuestion {
  const idx = nextSpellingIndex();
  const correct = SPELLING_WORDS[idx];
  // 3 distractors from the rest of the list
  const distractors: string[] = [];
  while (distractors.length < 3) {
    const j = randInt(0, SPELLING_WORDS.length - 1);
    const w = SPELLING_WORDS[j].word;
    if (w !== correct.word && !distractors.includes(w)) distractors.push(w);
  }
  const choices = [correct.word, ...distractors].sort(() => Math.random() - 0.5);
  return {
    word: correct.word,
    prompt: `${correct.emoji}  ${correct.hint}`,
    choices,
  };
}

// Sprint 27: convert a g1 MathProblem (flat prompt + answer) into a
// WordProblem so the existing word_problem question kind can carry it. The
// renderer already handles word_problem cards (text prompt + digit input);
// no UI change needed for Math Monster + warp gate beyond a header tweak.
function bankToWordProblem(p: MathProblem): WordProblem {
  return {
    id: p.skill,
    operation: p.prompt.includes('-') ? 'subtraction' : 'addition',
    prompt: p.prompt,
    equation: '',
    answer: p.answer,
  };
}

// Sprint 27: convert a g1 SpellingProblem into the existing SpellingQuestion
// shape. School-spelling is free-typed (Sprint 8 Item 9), so `choices` is
// unused; `image` carries the OpenMoji filename for the renderer.
function bankToSpellingQuestion(p: SpellingProblem): SpellingQuestion {
  return {
    word: p.answer.toLowerCase(),
    prompt: '',
    choices: [],
    image: p.image,
  };
}

/** Build a generic question for the requested subject + source. Sprint 17
 *  Finishup Item 4 routes school MATH to word problems; Math Monster + math
 *  gates keep using number bonds. Sprint 27 adds a g1 branch: when the
 *  active bank for that slot is non-null, sample from it instead. */
export function makeQuestion(
  subject: 'math' | 'spelling',
  source: 'monster' | 'gate' | 'school' = 'monster',
): EducationalQuestion {
  if (subject === 'math') {
    if (source === 'school') {
      if (activeBanks.wordProblems) {
        // Sprint 36 Item 8: pull from session bag instead of uniform-random.
        const idx = nextMathIndex(activeBanks.wordProblems.length);
        return { kind: 'word_problem', data: bankToWordProblem(activeBanks.wordProblems[idx]) };
      }
      return { kind: 'word_problem', data: makeWordProblemQuestion() };
    }
    // Math Monster + warp gate. The Triforce-gold number-bond triangle is
    // K-only; g1 swaps to a flat prompt rendered via the word-problem card.
    if (activeBanks.math) {
      // Sprint 36 Item 8: per-session bag — every math problem appears
      // once before any repeat. Pre-fix: uniform-random with replacement
      // could show the same problem back-to-back, mirroring the spelling
      // pre-fix bug Sprint 33 Item 8 already addressed.
      const idx = nextMathIndex(activeBanks.math.length);
      return { kind: 'word_problem', data: bankToWordProblem(activeBanks.math[idx]) };
    }
    // Sprint 38.2 Item 1: dedup K bonds within a session (see numberBondBag).
    return { kind: 'number_bond', data: makeUniqueNumberBondQuestion() };
  }
  if (activeBanks.spelling) {
    const idx = randInt(0, activeBanks.spelling.length - 1);
    return { kind: 'spelling', data: bankToSpellingQuestion(activeBanks.spelling[idx]) };
  }
  return { kind: 'spelling', data: makeSpellingQuestion() };
}

/** Build an encounter record. */
export function makeEncounter(
  subject: 'math' | 'spelling',
  source: 'monster' | 'gate' | 'school',
  opts: { monsterPos?: Position; pendingWarp?: EducationalEncounter['pendingWarp'] } = {},
): EducationalEncounter {
  return {
    subject,
    source,
    question: makeQuestion(subject, source),
    feedback: 'idle',
    feedbackTimer: 0,
    monsterPos: opts.monsterPos,
    pendingWarp: opts.pendingWarp,
    inputBuffer: '',
    selectedChoice: -1,
  };
}

/** Check submitted answer. Number bond + word problem expect a numeric
 *  string; spelling expects the chosen word. */
export function checkAnswer(encounter: EducationalEncounter, submitted: string | number): boolean {
  const q = encounter.question;
  if (q.kind === 'number_bond') {
    const want = numberBondAnswer(q.data);
    const got = typeof submitted === 'number' ? submitted : parseInt(submitted, 10);
    return Number.isFinite(got) && got === want;
  }
  if (q.kind === 'word_problem') {
    const want = q.data.answer;
    const got = typeof submitted === 'number' ? submitted : parseInt(submitted, 10);
    return Number.isFinite(got) && got === want;
  }
  const want = q.data.word;
  const got = String(submitted).trim().toLowerCase();
  return got === want;
}

// --- Math Monster spawn pacing ---
// ~1 in 1500 frames per overworld tick ≈ one every 25s on average — gentle for kids.
export const MATH_MONSTER_SPAWN_RATE = 1 / 1500;
// After clearing a monster, give the player a long breather (~10s).
export const MATH_MONSTER_GRACE_FRAMES = 600;
