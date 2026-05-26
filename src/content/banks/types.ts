// Sprint 27: shared shapes for grade-level content banks.

export type MathProblem = {
  prompt: string;
  answer: number;
  skill: string;
};

export type SpellingProblem = {
  image: string;
  answer: string;
  skill: string;
};
