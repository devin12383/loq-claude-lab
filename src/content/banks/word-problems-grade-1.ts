// Math Grade 1 - School math NPC word problem bank
//
// Wraps add/sub problems from math-grade-1.ts in short story sentences.
// Numeric answer unchanged - kid uses same number-pad input as Math Monster.
//
// 50 problems, deterministic seed=42.
// Skips 0 and 1 operands (read awkwardly in story form).
// Skips number-bond patterns.
// Mix: ~60% addition, ~40% subtraction.
//
// Vocabulary: kid-safe nouns, 3-letter names with he/she pronouns,
// ~10 words per sentence. Irregular plurals handled (berry->berries, leaf->leaves).

import type { MathProblem } from "./types";

export const wordProblemsGrade1: MathProblem[] = [
  { prompt: "Tim has 13 coins. 9 are lost. How many coins left?", answer: 4, skill: "word_problem_sub" },
  { prompt: "Sam sees 12 bugs. Then 7 more come. How many bugs in all?", answer: 19, skill: "word_problem_add" },
  { prompt: "Zoe eats 5 grapes on Monday and 8 on Tuesday. How many grapes?", answer: 13, skill: "word_problem_add" },
  { prompt: "Jo sees 5 bugs. Then 5 more come. How many bugs in all?", answer: 10, skill: "word_problem_add" },
  { prompt: "Ava eats 5 cookies on Monday and 10 on Tuesday. How many cookies?", answer: 15, skill: "word_problem_add" },
  { prompt: "Tim has 11 coins. He gets 5 more. How many coins now?", answer: 16, skill: "word_problem_add" },
  { prompt: "Tim finds 2 shells. Then he finds 10 more. How many shells?", answer: 12, skill: "word_problem_add" },
  { prompt: "Eli sees 12 ducks. Then 7 more come. How many ducks in all?", answer: 19, skill: "word_problem_add" },
  { prompt: "Zoe has 18 cookies. She eats 8. How many left?", answer: 10, skill: "word_problem_sub" },
  { prompt: "Ben eats 5 grapes on Monday and 4 on Tuesday. How many grapes?", answer: 9, skill: "word_problem_add" },
  { prompt: "Zoe has 3 coins. She gets 13 more. How many coins now?", answer: 16, skill: "word_problem_add" },
  { prompt: "Lia picks 4 berries. She picks 3 more. How many berries?", answer: 7, skill: "word_problem_add" },
  { prompt: "Eli has 20 keys. 9 are lost. How many keys left?", answer: 11, skill: "word_problem_sub" },
  { prompt: "Sam has 8 cookies. He eats 5. How many left?", answer: 3, skill: "word_problem_sub" },
  { prompt: "Ben has 14 socks. 12 are lost. How many socks left?", answer: 2, skill: "word_problem_sub" },
  { prompt: "Ben finds 5 blocks. Then he finds 8 more. How many blocks?", answer: 13, skill: "word_problem_add" },
  { prompt: "Mia has 18 stickers. She gives 12 to a friend. How many left?", answer: 6, skill: "word_problem_sub" },
  { prompt: "Eli has 3 red marbles and 13 blue marbles. How many marbles?", answer: 16, skill: "word_problem_add" },
  { prompt: "Jo picks 10 shells. She picks 6 more. How many shells?", answer: 16, skill: "word_problem_add" },
  { prompt: "Eli finds 16 shells. Then he finds 4 more. How many shells?", answer: 20, skill: "word_problem_add" },
  { prompt: "Max has 3 red marbles and 12 blue marbles. How many marbles?", answer: 15, skill: "word_problem_add" },
  { prompt: "Mia has 5 leaves. She gets 10 more. How many leaves now?", answer: 15, skill: "word_problem_add" },
  { prompt: "Ava has 5 blocks. She gets 3 more. How many blocks now?", answer: 8, skill: "word_problem_add" },
  { prompt: "There are 19 kids. 6 are gone. How many kids left?", answer: 13, skill: "word_problem_sub" },
  { prompt: "Tim eats 4 grapes on Monday and 6 on Tuesday. How many grapes?", answer: 10, skill: "word_problem_add" },
  { prompt: "Ben has 8 red blocks and 4 blue blocks. How many blocks?", answer: 12, skill: "word_problem_add" },
  { prompt: "Jo has 16 red blocks and 4 blue blocks. How many blocks?", answer: 20, skill: "word_problem_add" },
  { prompt: "Ben has 18 berries. He eats 10. How many left?", answer: 8, skill: "word_problem_sub" },
  { prompt: "Tim picks 11 berries. He picks 6 more. How many berries?", answer: 17, skill: "word_problem_add" },
  { prompt: "Mia has 13 coins. She gives 7 away. How many left?", answer: 6, skill: "word_problem_sub" },
  { prompt: "Tim finds 5 sticks. Then he finds 3 more. How many sticks?", answer: 8, skill: "word_problem_add" },
  { prompt: "There are 19 ducks. 4 go away. How many ducks left?", answer: 15, skill: "word_problem_sub" },
  { prompt: "Lia has 8 coins. A friend gives 4 more. How many total?", answer: 12, skill: "word_problem_add" },
  { prompt: "Mia has 11 sticks. A friend gives 4 more. How many total?", answer: 15, skill: "word_problem_add" },
  { prompt: "Ava sees 6 ants. Then 4 more come. How many ants in all?", answer: 10, skill: "word_problem_add" },
  { prompt: "Mia has 6 keys. 5 are lost. How many keys left?", answer: 1, skill: "word_problem_sub" },
  { prompt: "Jo picks 11 berries. She picks 4 more. How many berries?", answer: 15, skill: "word_problem_add" },
  { prompt: "Lia finds 11 rocks. Then she finds 5 more. How many rocks?", answer: 16, skill: "word_problem_add" },
  { prompt: "Ava sees 11 ants. Then 9 more come. How many ants in all?", answer: 20, skill: "word_problem_add" },
  { prompt: "Sam has 17 socks. 5 are lost. How many socks left?", answer: 12, skill: "word_problem_sub" },
  { prompt: "There are 6 birds. 4 more come. How many birds?", answer: 10, skill: "word_problem_add" },
  { prompt: "Lia picks 11 flowers. She picks 6 more. How many flowers?", answer: 17, skill: "word_problem_add" },
  { prompt: "Jo picks 4 apples. She picks 3 more. How many apples?", answer: 7, skill: "word_problem_add" },
  { prompt: "There are 3 birds. 12 more come. How many birds?", answer: 15, skill: "word_problem_add" },
  { prompt: "Jo has 11 coins. She gives 11 away. How many left?", answer: 0, skill: "word_problem_sub" },
  { prompt: "Ava has 16 coins. She gives 7 away. How many left?", answer: 9, skill: "word_problem_sub" },
  { prompt: "Mia has 8 leaves. She gets 6 more. How many leaves now?", answer: 14, skill: "word_problem_add" },
  { prompt: "Eli sees 5 bugs. Then 5 more come. How many bugs in all?", answer: 10, skill: "word_problem_add" },
  { prompt: "Jo has 2 red marbles and 10 blue marbles. How many marbles?", answer: 12, skill: "word_problem_add" },
  { prompt: "Mia sees 4 ducks. Then 6 more come. How many ducks in all?", answer: 10, skill: "word_problem_add" },
];
