// Spelling Grade 1 - Spelling NPC question bank
//
// Source of truth: Common Core Grade 1 phonics scope.
// Image source: OpenMoji 17.0.0 (CC BY-SA 4.0).
//   Files at /sprites/openmoji/72x72/{hexcode}.png
//   All hexcodes verified against the canonical openmoji.json.
//
// 118 entries, deduped by word and codepoint.
//
// SKILL TAGS:
//   cvc_short_{a,e,i,o,u} : consonant-vowel-consonant short vowel words
//   cvce_long_{a,e,i,o,u} : silent-e long vowel words
//   digraph_{sh,ch,th}    : consonant digraphs
//   blend                 : consonant blends (st-, sn-, fr-, etc.)
//   vowel_team_{oo,ai,ea,oa,ee} : two-vowel patterns
//   r_controlled          : ar/or/ir/er/ur
//   number_word           : zero through ten
//   misc                  : single-syllable picturable words

import type { SpellingProblem } from "./types";

export const spellingGrade1: SpellingProblem[] = [
  { image: "1F408.png", answer: "cat", skill: "cvc_short_a" },  // cat
  { image: "1F3A9.png", answer: "hat", skill: "cvc_short_a" },  // top hat
  { image: "1F987.png", answer: "bat", skill: "cvc_short_a" },  // bat
  { image: "1F400.png", answer: "rat", skill: "cvc_short_a" },  // rat
  { image: "1F41C.png", answer: "ant", skill: "cvc_short_a" },  // ant
  { image: "1F34E.png", answer: "apple", skill: "cvc_short_a" },  // red apple
  { image: "1F45C.png", answer: "bag", skill: "cvc_short_a" },  // handbag
  { image: "1F9E2.png", answer: "cap", skill: "cvc_short_a" },  // billed cap
  { image: "1F690.png", answer: "van", skill: "cvc_short_a" },  // minibus
  { image: "1F356.png", answer: "ham", skill: "cvc_short_a" },  // meat on bone
  { image: "1F958.png", answer: "pan", skill: "cvc_short_a" },  // shallow pan of food
  { image: "1FAAD.png", answer: "fan", skill: "cvc_short_a" },  // folding hand fan
  { image: "1F5FA.png", answer: "map", skill: "cvc_short_a" },  // world map
  { image: "1F6CF.png", answer: "bed", skill: "cvc_short_e" },  // bed
  { image: "1F95A.png", answer: "egg", skill: "cvc_short_e" },  // egg
  { image: "1F414.png", answer: "hen", skill: "cvc_short_e" },  // chicken
  { image: "1F58A.png", answer: "pen", skill: "cvc_short_e" },  // pen
  { image: "1F578.png", answer: "web", skill: "cvc_short_e" },  // spider web
  { image: "1FAB9.png", answer: "nest", skill: "cvc_short_e" },  // empty nest
  { image: "1F9BA.png", answer: "vest", skill: "cvc_short_e" },  // safety vest
  { image: "1F514.png", answer: "bell", skill: "cvc_short_e" },  // bell
  { image: "1F9B5.png", answer: "leg", skill: "cvc_short_e" },  // leg
  { image: "1F416.png", answer: "pig", skill: "cvc_short_i" },  // pig
  { image: "1F48D.png", answer: "ring", skill: "cvc_short_i" },  // ring
  { image: "1F410.png", answer: "kid", skill: "cvc_short_i" },  // goat
  { image: "1F95B.png", answer: "milk", skill: "cvc_short_i" },  // glass of milk
  { image: "1F9F7.png", answer: "pin", skill: "cvc_short_i" },  // safety pin
  { image: "1F415.png", answer: "dog", skill: "cvc_short_o" },  // dog
  { image: "1F98A.png", answer: "fox", skill: "cvc_short_o" },  // fox
  { image: "1F4E6.png", answer: "box", skill: "cvc_short_o" },  // package
  { image: "1F438.png", answer: "frog", skill: "cvc_short_o" },  // frog
  { image: "1FAA8.png", answer: "rock", skill: "cvc_short_o" },  // rock
  { image: "1F512.png", answer: "lock", skill: "cvc_short_o" },  // locked
  { image: "1F372.png", answer: "pot", skill: "cvc_short_o" },  // pot of food
  { image: "1F41B.png", answer: "bug", skill: "cvc_short_u" },  // bug
  { image: "2600.png", answer: "sun", skill: "cvc_short_u" },  // sun
  { image: "1F986.png", answer: "duck", skill: "cvc_short_u" },  // duck
  { image: "1F529.png", answer: "nut", skill: "cvc_short_u" },  // nut and bolt
  { image: "1F68C.png", answer: "bus", skill: "cvc_short_u" },  // bus
  { image: "1F941.png", answer: "drum", skill: "cvc_short_u" },  // drum
  { image: "1F964.png", answer: "cup", skill: "cvc_short_u" },  // cup with straw
  { image: "1F370.png", answer: "cake", skill: "cvce_long_a" },  // shortcake
  { image: "1F40D.png", answer: "snake", skill: "cvce_long_a" },  // snake
  { image: "1F40B.png", answer: "whale", skill: "cvce_long_a" },  // whale
  { image: "2708.png", answer: "plane", skill: "cvce_long_a" },  // airplane
  { image: "1F37D.png", answer: "plate", skill: "cvce_long_a" },  // fork and knife with plate
  { image: "1F525.png", answer: "flame", skill: "cvce_long_a" },  // fire
  { image: "1FA81.png", answer: "kite", skill: "cvce_long_i" },  // kite
  { image: "1F642.png", answer: "smile", skill: "cvce_long_i" },  // slightly smiling face
  { image: "1F52A.png", answer: "knife", skill: "cvce_long_i" },  // kitchen knife
  { image: "0039-FE0F-20E3.png", answer: "nine", skill: "cvce_long_i" },  // keycap: 9
  { image: "1F339.png", answer: "rose", skill: "cvce_long_o" },  // rose
  { image: "1F443.png", answer: "nose", skill: "cvce_long_o" },  // nose
  { image: "1F9B4.png", answer: "bone", skill: "cvce_long_o" },  // bone
  { image: "1F310.png", answer: "globe", skill: "cvce_long_o" },  // globe with meridians
  { image: "1F4F1.png", answer: "phone", skill: "cvce_long_o" },  // mobile phone
  { image: "1F9EA.png", answer: "tube", skill: "cvce_long_u" },  // test tube
  { image: "1F6A2.png", answer: "ship", skill: "digraph_sh" },  // ship
  { image: "1F988.png", answer: "shark", skill: "digraph_sh" },  // shark
  { image: "1F45F.png", answer: "shoe", skill: "digraph_sh" },  // running shoe
  { image: "1F455.png", answer: "shirt", skill: "digraph_sh" },  // t-shirt
  { image: "1F990.png", answer: "shrimp", skill: "digraph_sh" },  // shrimp
  { image: "1F41F.png", answer: "fish", skill: "digraph_sh" },  // fish
  { image: "1F41A.png", answer: "shell", skill: "digraph_sh" },  // spiral shell
  { image: "1F352.png", answer: "cherry", skill: "digraph_ch" },  // cherries
  { image: "1F9C0.png", answer: "cheese", skill: "digraph_ch" },  // cheese wedge
  { image: "1F424.png", answer: "chick", skill: "digraph_ch" },  // baby chick
  { image: "26EA.png", answer: "church", skill: "digraph_ch" },  // church
  { image: "1FA91.png", answer: "chair", skill: "digraph_ch" },  // chair
  { image: "2B50.png", answer: "star", skill: "blend" },  // star
  { image: "1F40C.png", answer: "snail", skill: "blend" },  // snail
  { image: "1F3F3.png", answer: "flag", skill: "blend" },  // white flag
  { image: "1F33C.png", answer: "flower", skill: "blend" },  // blossom
  { image: "1F451.png", answer: "crown", skill: "blend" },  // crown
  { image: "1F921.png", answer: "clown", skill: "blend" },  // clown face
  { image: "2601.png", answer: "cloud", skill: "blend" },  // cloud
  { image: "1F9E0.png", answer: "brain", skill: "blend" },  // brain
  { image: "1F35E.png", answer: "bread", skill: "blend" },  // bread
  { image: "1F9F9.png", answer: "broom", skill: "blend" },  // broom
  { image: "1F409.png", answer: "dragon", skill: "blend" },  // dragon
  { image: "1F457.png", answer: "dress", skill: "blend" },  // dress
  { image: "1F94A.png", answer: "glove", skill: "blend" },  // boxing glove
  { image: "1F577.png", answer: "spider", skill: "blend" },  // spider
  { image: "1F944.png", answer: "spoon", skill: "blend" },  // spoon
  { image: "1F9A2.png", answer: "swan", skill: "blend" },  // swan
  { image: "1F5E1.png", answer: "sword", skill: "blend" },  // dagger
  { image: "1F686.png", answer: "train", skill: "blend" },  // train
  { image: "1F333.png", answer: "tree", skill: "blend" },  // deciduous tree
  { image: "1F69A.png", answer: "truck", skill: "blend" },  // delivery truck
  { image: "1FAB4.png", answer: "plant", skill: "blend" },  // potted plant
  { image: "1F319.png", answer: "moon", skill: "vowel_team_oo" },  // crescent moon
  { image: "1F9B6.png", answer: "foot", skill: "vowel_team_oo" },  // foot
  { image: "1F327.png", answer: "rain", skill: "vowel_team_ai" },  // cloud with rain
  { image: "1F308.png", answer: "rainbow", skill: "vowel_team_ai" },  // rainbow
  { image: "1F342.png", answer: "leaf", skill: "vowel_team_ea" },  // fallen leaf
  { image: "1F43B.png", answer: "bear", skill: "vowel_team_ea" },  // bear
  { image: "1F9AD.png", answer: "seal", skill: "vowel_team_ea" },  // seal
  { image: "1F350.png", answer: "pear", skill: "vowel_team_ea" },  // pear
  { image: "1F969.png", answer: "meat", skill: "vowel_team_ea" },  // cut of meat
  { image: "26F5.png", answer: "boat", skill: "vowel_team_oa" },  // sailboat
  { image: "1F98C.png", answer: "deer", skill: "vowel_team_ee" },  // deer
  { image: "1F411.png", answer: "sheep", skill: "vowel_team_ee" },  // ewe
  { image: "1F697.png", answer: "car", skill: "r_controlled" },  // automobile
  { image: "1F40E.png", answer: "horse", skill: "r_controlled" },  // horse
  { image: "1F33D.png", answer: "corn", skill: "r_controlled" },  // ear of corn
  { image: "1F426.png", answer: "bird", skill: "r_controlled" },  // bird
  { image: "0031-FE0F-20E3.png", answer: "one", skill: "number_word" },  // keycap: 1
  { image: "0032-FE0F-20E3.png", answer: "two", skill: "number_word" },  // keycap: 2
  { image: "0033-FE0F-20E3.png", answer: "three", skill: "number_word" },  // keycap: 3
  { image: "0034-FE0F-20E3.png", answer: "four", skill: "number_word" },  // keycap: 4
  { image: "0035-FE0F-20E3.png", answer: "five", skill: "number_word" },  // keycap: 5
  { image: "0036-FE0F-20E3.png", answer: "six", skill: "number_word" },  // keycap: 6
  { image: "0037-FE0F-20E3.png", answer: "seven", skill: "number_word" },  // keycap: 7
  { image: "0038-FE0F-20E3.png", answer: "eight", skill: "number_word" },  // keycap: 8
  { image: "1F51F.png", answer: "ten", skill: "number_word" },  // keycap: 10
  { image: "1F441.png", answer: "eye", skill: "misc" },  // eye
  { image: "1F442.png", answer: "ear", skill: "misc" },  // ear
  { image: "270B.png", answer: "hand", skill: "misc" },  // raised hand
];
