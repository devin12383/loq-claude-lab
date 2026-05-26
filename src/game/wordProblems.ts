// Sprint 17 Finishup Item 4 — Kindergarten word problems for the school
// math NPC battery. Source: reference/wordproblems.txt
// (datasetName "kindergarten_word_problems_v1"). Inlined as a TS const so
// the module loads synchronously and Vite needs no JSON-loader plugin for
// the .txt extension; if the source file changes, copy it back into here.

import type { WordProblem } from './types';
export type { WordProblem };

export const WORD_PROBLEMS: WordProblem[] = [
  {
    id: 'add_01', operation: 'addition',
    prompt: 'Mia has 3 apples. She gets 2 more. How many apples does she have now?',
    equation: '3 + 2', answer: 5,
  },
  {
    id: 'add_02', operation: 'addition',
    prompt: 'Sam finds 4 rocks. Then he finds 3 more rocks. How many rocks does Sam have?',
    equation: '4 + 3', answer: 7,
  },
  {
    id: 'add_03', operation: 'addition',
    prompt: 'There are 2 birds in a tree. Then 5 more birds fly in. How many birds are in the tree?',
    equation: '2 + 5', answer: 7,
  },
  {
    id: 'add_04', operation: 'addition',
    prompt: 'Lily has 6 stickers. Her friend gives her 4 more. How many stickers does Lily have now?',
    equation: '6 + 4', answer: 10,
  },
  {
    id: 'add_05', operation: 'addition',
    prompt: 'Max sees 1 dog at the park. Then 6 more dogs come. How many dogs are at the park?',
    equation: '1 + 6', answer: 7,
  },
  {
    id: 'add_06', operation: 'addition',
    prompt: 'There are 5 cookies on a plate. Mom adds 5 more cookies. How many cookies are on the plate?',
    equation: '5 + 5', answer: 10,
  },
  {
    id: 'add_07', operation: 'addition',
    prompt: 'Ben has 2 toy cars. He gets 4 more for his birthday. How many toy cars does Ben have?',
    equation: '2 + 4', answer: 6,
  },
  {
    id: 'add_08', operation: 'addition',
    prompt: 'Ruby picks 7 flowers. Then she picks 3 more flowers. How many flowers does Ruby have?',
    equation: '7 + 3', answer: 10,
  },
  {
    id: 'sub_01', operation: 'subtraction',
    prompt: 'Theo has 8 grapes. He eats 3. How many grapes does Theo have left?',
    equation: '8 - 3', answer: 5,
  },
  {
    id: 'sub_02', operation: 'subtraction',
    prompt: 'There are 6 ducks in a pond. 2 ducks swim away. How many ducks are still in the pond?',
    equation: '6 - 2', answer: 4,
  },
  {
    id: 'sub_03', operation: 'subtraction',
    prompt: 'Anna has 10 balloons. 4 of them pop. How many balloons does Anna have now?',
    equation: '10 - 4', answer: 6,
  },
  {
    id: 'sub_04', operation: 'subtraction',
    prompt: 'Jake had 9 crayons. He lost 5. How many crayons does Jake have left?',
    equation: '9 - 5', answer: 4,
  },
  {
    id: 'sub_05', operation: 'subtraction',
    prompt: 'Emma has 7 cookies. She gives 3 to her brother. How many cookies does Emma have?',
    equation: '7 - 3', answer: 4,
  },
  {
    id: 'sub_06', operation: 'subtraction',
    prompt: 'There are 11 leaves on a branch. 6 leaves fall off. How many leaves are on the branch?',
    equation: '11 - 6', answer: 5,
  },
  {
    id: 'sub_07', operation: 'subtraction',
    prompt: 'Owen has 5 stickers. He gives 1 to his sister. How many stickers does Owen have left?',
    equation: '5 - 1', answer: 4,
  },
  {
    id: 'sub_08', operation: 'subtraction',
    prompt: 'Ella sees 9 fish in a tank. 7 fish hide behind a rock. How many fish can Ella still see?',
    equation: '9 - 7', answer: 2,
  },
];

export function makeWordProblemQuestion(): WordProblem {
  const idx = Math.floor(Math.random() * WORD_PROBLEMS.length);
  return WORD_PROBLEMS[idx];
}
