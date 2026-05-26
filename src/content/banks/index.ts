// Sprint 27: grade-level bank dispatch. The active bank set is picked at
// build time by VITE_GRADE (see src/config/grade.ts). When a field is null,
// the corresponding sampler in education.ts falls back to the K (Sprint 1-26)
// behavior unchanged.

import { GRADE } from "../../config/grade";
import { mathGrade1 } from "./math-grade-1";
import { spellingGrade1 } from "./spelling-grade-1";
import { wordProblemsGrade1 } from "./word-problems-grade-1";
import type { MathProblem, SpellingProblem } from "./types";

type BankSet = {
  math: MathProblem[] | null;
  spelling: SpellingProblem[] | null;
  wordProblems: MathProblem[] | null;
};

const BY_GRADE: Record<string, BankSet> = {
  k:  { math: null,         spelling: null,           wordProblems: null },
  g1: { math: mathGrade1,   spelling: spellingGrade1, wordProblems: wordProblemsGrade1 },
  g2: { math: null,         spelling: null,           wordProblems: null },
  g3: { math: null,         spelling: null,           wordProblems: null },
};

export const activeBanks: BankSet = BY_GRADE[GRADE];
