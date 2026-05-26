export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Position {
  x: number;
  y: number;
}

export interface Entity {
  pos: Position;
  width: number;
  height: number;
}

export interface Player extends Entity {
  direction: Direction;
  health: number;
  maxHealth: number;
  attacking: boolean;
  attackTimer: number;
  invincible: boolean;
  invincibleTimer: number;
  rupees: number;
  keys: number;
  bombs: number;
  hasSword: boolean;
  hasFireSword: boolean;
  hasBoomerang: boolean;
  // Sprint 9 Item 4: ice boomerang flags kept (optional) for save back-compat
  // but no pickup spawns them anymore. Sprint 9 Items 2 + 7 add hasRedKey
  // and hasBlueRing.
  hasIceBoomerang?: boolean;
  hasRedKey?: boolean;
  hasBlueRing?: boolean;
  // Sprint 35 Item 3: red_ring — 20% damage reduction implemented as a cap
  // (any single hit caps at 1.5 hearts = 3 half-hearts). Stacks with blue
  // ring such that BLUE's stricter cap (1 heart = 2 half-hearts) takes
  // priority when both are owned. Awarded by the new D6 second old man.
  hasRedRing?: boolean;
  // Sprint 28.9.9: per-profile per-dungeon flag — true once the kid has
  // actually CONSUMED a red_key on this dungeon's red door. Keys: 'D1'..
  // 'D8'. While the flag is false/undefined for a dungeon, that dungeon's
  // red_key item respawns even if its collectedItems entry persists in the
  // save (defeats the window-close-after-pickup-pre-door-open lock-out
  // that bypassed Sprint 28.9.6's death-respawn reset). Once true, the kid
  // doesn't need the key anymore — the door is permanently open for the
  // profile, so collected-state semantics resume.
  redDoorsOpened?: { [dungeonId: string]: boolean };
  hasMediumIceBoomerang: boolean;
  hasShield: boolean;             // Pre-Sprint-22 legacy: kept for save back-compat.
  hasUpgradedShield: boolean;     // Pre-Sprint-22 legacy.
  hasShieldUpgrade: boolean;      // Pre-Sprint-22 legacy. Sprint 22 Item 20 maps existing
                                  // hasShieldUpgrade=true save records to hasSmallShield=true on load.
  // Sprint 22 Item 20: two-tier shield system. Default = NEITHER. Small
  // shield (50r early shop) blocks Octorok rocks + Moblin arrows when the
  // kid is facing the projectile. Big shield (100r late shop, requires
  // small first) ALSO blocks Wizzrobe magic + Lynel sword beams.
  // Sprint 27.6 / 27.7: three-tier durability shield system. Sprint 27.7
  // collapsed Sprint 27.6's per-tier ownership matrix into a single slot:
  // the kid owns at most ONE shield at a time and it's automatically
  // equipped — no inventory, no cycle. Buying acts as initial purchase,
  // refill (same tier), or upgrade (higher tier). Lower-tier purchases
  // are blocked. hasSmallShield / hasBigShield remain for legacy save
  // back-compat; they mirror the equipped tier's block capability so the
  // existing projectile-block branch (Sprint 22 Item 20) still fires.
  hasSmallShield?: boolean;
  hasBigShield?: boolean;
  // Sprint 27.7: single shield slot. Tier identifies the shield;
  // durability is its current HP. Both null/0 when the kid owns nothing.
  shield_tier?: 'wood' | 'magic' | 'mirror' | null;
  shield_durability?: number;
  hasBow: boolean;
  arrows: number; // Sprint 5 Item 7: stored arrows. Sprint 18 Stream 2 retired
  // the arrows-cost-rupees rule; arrows are now free, gated by a 5-shot
  // burst + 8-second cooldown via arrowBurstCount/arrowBurstCooldownEnd
  // below. Field retained for save back-compat.
  // Sprint 18 Stream 2: bow firing rule = 5-shot burst, then 8-second
  // cooldown. arrowBurstCount counts shots in current burst (resets to 0
  // on cooldown clear). arrowBurstCooldownEnd is the absolute gameFrame at
  // which firing unlocks again (0 = not in cooldown).
  arrowBurstCount?: number;
  arrowBurstCooldownEnd?: number;
  // Sprint 28.5: per-burst shot capacity. Bow pickup grants 3; shops sell
  // +1 upgrades up to a (highest dungeon cleared)+1 ceiling, hard-capped
  // at 9. Cooldown duration scales with capacity (cap=3 → 5s, cap=9 → 11s).
  // Legacy saves with hasBow=true and no capacity migrate to 5.
  arrowBurstCapacity?: number;
  // Sprint 15a Item 3: raft auto-use on dock tiles. Pickup placed in D3
  // (Sprint 15b will wire the actual D3 raft item room).
  hasRaft?: boolean;
  // Sprint 23a Item 3: stepladder. Auto-bridges 1-tile water gaps (no key
  // press required). Awarded by a D4 NPC (Sprint 23a Item 4). Wider water
  // is still impassable — kid still needs the raft for those.
  hasStepladder?: boolean;
  // Sprint 28.6 Item 3: fairy bottle. One per save (D3 boss-room secret).
  // hasFairyBottle persists once true. fairyBottleHasFairy tracks whether
  // the bottle currently holds a stored fairy (set by fairy-on-touch when
  // bottle is empty + kid at full HP; consumed on auto-revive at 0 HP).
  // Sprint 35 Item 7: optional second bottle, awarded by the new D8
  // second old man. When owned, the kid can hold up to TWO stored fairies
  // — death revives consume them in bottle-1-then-bottle-2 order. Both
  // bottles full triggers the aggressionActive flag (engine helper),
  // which scales nearby enemies' pursuit speed and dodge chance.
  hasFairyBottle?: boolean;
  fairyBottleHasFairy?: boolean;
  hasSecondFairyBottle?: boolean;
  secondFairyBottleHasFairy?: boolean;
  // Sprint 28.6 Item 3: one-time hint flag for the D3 sealed-exit message.
  // First attempt to leave the sealed boss room shows the cue; subsequent
  // attempts are silent.
  seenD3SealMessage?: boolean;
  // Sprint 16 Item 6: per-dungeon-item "NPC handoff taken" flags. Mirror
  // hasFireSword / hasBow / hasRaft today but kept separately so future
  // sprints can distinguish "kid has the item" from "kid took the NPC
  // handoff" (e.g. cheat / debug paths). Also gate the per-dungeon
  // red_key floor drops.
  fireSwordTaken?: boolean;
  bowTaken?: boolean;
  raftTaken?: boolean;
  stepladderTaken?: boolean;
  // Sprint 17 Item 9: per-dungeon-visit map/compass pickup. D2+ minimap is
  // hidden until MAP is picked up; COMPASS adds a blinking red dot at the
  // boss room (only renders when the map is also active). Reset on full
  // dungeon exit, parallel to the existing tile-mutation tracking pattern.
  // Keys are dungeon ids ('D2', 'D3', ...).
  mapPickedUpForDungeon?: { [dungeonId: string]: boolean };
  compassPickedUpForDungeon?: { [dungeonId: string]: boolean };
  triforcePieces: boolean[]; // 9 slots, one per dungeon
  shieldDurability: number;
  shieldMaxDurability: number;
  moveTimer: number;
  selectedItem: 'boomerang' | 'bomb';
  knockback: { dx: number; dy: number; timer: number } | null;
  swordBeamCooldown: number;
  receivingItem?: boolean;    // BUG 8: sword receive animation active
  receivingItemTimer?: number; // BUG 8: frames remaining in receive animation
  // Sprint 17 Item 10: which item is being held overhead during the receive
  // animation. Defaults to a sword sprite (legacy behavior); the raft NPC
  // sets this to 'raft' so the canon raft sprite renders above Link's head.
  receivingItemKind?: 'sword' | 'fire_sword' | 'bow' | 'raft' | 'stepladder' | 'red_ring' | 'blue_ring' | 'second_fairy_bottle';
  // Sprint 3: educational state
  knowsNumberBonds?: boolean;  // unlocked after visiting math school
  knowsSpelling?: boolean;     // unlocked after visiting spelling school
  spelledWords?: string[];     // CVC words successfully spelled
  encounterGrace?: number;     // frames remaining before another Math Monster can spawn
  // Sprint 18 Stream 9: one-time tutorial hint flags. Each hint fires once
  // (the first time the kid encounters the mechanic) then this flag stays
  // true forever (persists through save/continue). Hints render via the
  // existing state.activeMessage + state.messageTimer system.
  seenPushHint?: boolean;
  seenBombHint?: boolean;
  seenArrowCooldownHint?: boolean;
  // Sprint 8 Item 7: per-NPC school battery state (5 questions, 5-min cooldown).
  manSchoolQuestionsAnswered?: number;
  womanSchoolQuestionsAnswered?: number;
  manSchoolCooldownEnd?: number;   // gameFrame at which cooldown expires (0 = none)
  womanSchoolCooldownEnd?: number;
  // Sprint 21: Block Math Room (Jester death penalty). Target progression
  // cycles 6 → 7 → 8 → 6, indexed 0/1/2. Increments after each successful
  // wall-break completion. blockMathCompletions is reserved for future
  // gating; doesn't currently affect anything.
  blockMathTargetIndex?: number;
  blockMathCompletions?: { 6: number; 7: number; 8: number };
  // Sprint 22.5 Item 1: true once applySave has finished (or the slot
  // picker resolved a fresh profile). Engine systems that depend on
  // save-derived flags (notably Jester spawn-roll, which reads
  // triforcePieces[1]) gate on this so the first-frame check after a
  // fresh launch doesn't see default state instead of saved state.
  profileLoaded?: boolean;
  // Sprint 22.5 Item 8: dungeon-entry pass. Paying 50r at a D2+ entrance
  // grants a 5-minute window during which re-entry is free (death,
  // voluntary exit, etc.). Keys are dungeon ids ('d2'..'d9'); values are
  // epoch ms when the pass expires. Missing/expired entries fall through
  // to the regular 50r charge.
  dungeonPassExpiry?: { [dungeonId: string]: number };
  // Sprint 36 Item 14: Gohma ice-laser freeze. Set when the kid is hit
  // by an 'ice_laser' projectile from the D5 boss; held for 2 seconds
  // (120 frames at 60fps), during which player movement input is
  // suppressed. Contact damage from enemies still applies — frozen kid
  // can still be touched. Cleared when frozenTimer reaches 0.
  frozen?: boolean;
  frozenTimer?: number;
  // Sprint 22.6: transient raft state. Set when the kid auto-boards at a
  // DOCK tile; cleared on auto-disembark at the opposite DOCK. NOT
  // serialized in the save (rides clear on screen change anyway).
  // `direction` is the cardinal locked at boarding time; the kid cannot
  // steer mid-traversal. `remainingTiles` is informational (engine reads
  // the dock's endCol/endRow for actual termination).
  ridingRaft?: {
    active: boolean;
    direction: Direction;
    remainingTiles: number;
  } | null;
}

export type EducationalSubject = 'math' | 'spelling';

export interface NumberBondQuestion {
  whole: number;          // sum (target on bottom of inverted triangle)
  partA: number;          // top-left
  partB: number;          // top-right
  missing: 'whole' | 'partA' | 'partB';
}

export interface SpellingQuestion {
  word: string;           // the answer
  prompt: string;         // hint shown to player (e.g., 🐱 / "the animal that says meow")
  choices: string[];      // multiple choice options
  // Sprint 27: g1 school-spelling carries an OpenMoji filename
  // (e.g. "1F408.png" at /sprites/openmoji/72x72/) instead of the system
  // emoji baked into `prompt`. Renderer prefers this over the prompt-glyph
  // path. Empty/missing for k.
  image?: string;
}

// Sprint 17 Finishup Item 4: word problem question used by the school MATH
// NPC battery. Number bonds are still used by the Math Monster + math gate.
export interface WordProblem {
  id: string;
  operation: 'addition' | 'subtraction';
  prompt: string;
  equation: string;
  answer: number;
}

export type EducationalQuestion =
  | { kind: 'number_bond'; data: NumberBondQuestion }
  | { kind: 'spelling'; data: SpellingQuestion }
  | { kind: 'word_problem'; data: WordProblem };

export interface EducationalEncounter {
  subject: EducationalSubject;
  // null source = math monster (overworld random); 'gate' = warp gate; 'school' = building
  source: 'monster' | 'gate' | 'school';
  question: EducationalQuestion;
  feedback: 'idle' | 'correct' | 'wrong';
  feedbackTimer: number;
  // when source==='gate', this records where to warp on success
  pendingWarp?: { screenX: number; screenY: number; spawnX: number; spawnY: number };
  // when source==='monster', the monster sprite position
  monsterPos?: Position;
  // For number bond: digits typed so far (0..9)
  inputBuffer?: string;
  // For spelling: index of selected choice (or -1)
  selectedChoice?: number;
  // Sprint 8 Item 5: track whether the player has submitted ANY answer yet
  // so the Math Monster can grant a "right first try" full-heart reward.
  hasSubmitted?: boolean;
  // Sprint 8 Item 7: school-encounter battery state (per-NPC).
  schoolNpcKey?: 'man' | 'woman'; // which NPC owns this battery
  // Sprint 8 Item 9: free-typed spelling — letters filled in so far (lowercase).
  typedLetters?: string;
  // Wrong-letter flash visual (frame at which the flash started; 0 = none)
  wrongLetterFlashAt?: number;
  // Sprint 8 Item 7: visible question count within a battery
  batteryQuestionIndex?: number;
}

/** Sprint 21: Jester — a single global persistent enemy that hunts the player
 *  across all screens after D2 is cleared (triforcePieces[1] === true).
 *  Only one Jester instance exists at a time on state.jester. HP=7, speed
 *  0.9× player. Auto-swing does NOT engage him; only deliberate Space
 *  swings count. Killing the kid launches Block Math Room (the math
 *  death penalty) instead of the standard gameover screen.
 */
export interface Jester extends Entity {
  direction: Direction;
  health: number;
  screenX: number;
  screenY: number;
  path?: { col: number; row: number }[] | null;
  pathRecomputeAt?: number;
  knockback?: { dx: number; dy: number; timer: number } | null;
  // Hotfix-2 Sprint 21 Item 2: replaces the 3-tile sword-knockback. When
  // > 0, Jester is invisible + intangible (no contact damage, no sword
  // hits) until gameFrame reaches this absolute frame index. Cleared to
  // 0 on reappear; reappear position is randomized along the screen edge
  // OPPOSITE the player's facing direction at hit time.
  vanishUntil?: number;
  // Sprint 36 Item 16: per-encounter contact tally. Increments on
  // player-Jester touch (NO heart damage; knockback only). On 3rd
  // contact the kid is teleported into the jester minigame (Block
  // Math Room) and returns to the pre-teleport screen + position
  // when the puzzle resolves. Resets implicitly when the Jester is
  // despawned (screen-leave / death-respawn / minigame teleport).
  contactCount?: number;
}

/** Sprint 21 Item 6: Block Math Room state. NOT serialized into SaveData —
 *  the room exists for the duration of one death penalty session and resets
 *  on the next entry. Tracks which decompositions of `target` the kid has
 *  found this session (as canonical "smaller+larger" strings, e.g. "1+5").
 */
export interface BlockMathRoomState {
  target: 6 | 7 | 8;
  foundPairs: string[];     // canonical "a+b" with a<=b
  blocks: Position[];       // pixel coords of each block top-left
  spawnPad: Position;       // pixel coords of the pad tile
  destPad: Position;        // tile adjacent to spawnPad where new blocks appear
  dividerY: number;         // pixel y of the horizontal divider line
  bombs: Bomb[];
  rupees: Item[];           // floor rupees pending pickup after wall-break
  fairy: Item | null;       // post-completion fairy
  state: 'active' | 'completed';
  completionTimer: number;  // frames since wall fully broke (controls auto-exit)
  returnTo: { screen: Position; pos: Position; entryDir: Direction | null };
  // Sprint 21 Item 8: when true, completion exits to returnTo without changing
  // blockMathTargetIndex (used by debugBlockMath which selects target directly).
  isDebug?: boolean;
}

/** Sprint 6 Item 10: Math Monster — a creature that spawns on the overworld,
 *  chases Link, and triggers a math encounter on contact. Only one exists at
 *  a time; lives on state.mathMonster.
 *  Sprint 8 Item 3: now uses A* pathfinding (path / pathRecomputeAt fields).
 *  Sprint 8 Item 4: respawns behind the player on screen change instead of
 *  despawning.
 */
export interface MathMonster extends Entity {
  direction: Direction;
  screenX: number;
  screenY: number;
  // A* path remaining (queue of tile coords). null = no path / use beeline.
  path?: { col: number; row: number }[] | null;
  pathRecomputeAt?: number; // gameFrame on or after which to recompute
}

export interface Boomerang extends Entity {
  direction: Direction;
  speed: number;
  returning: boolean;
  lifetime: number;
  spinFrame: number;
  icy?: boolean;              // Sprint 5 Item 6: ice boomerang variant
  freezeDuration?: number;    // frames the hit enemy stays frozen
}

export interface Bomb extends Entity {
  timer: number; // frames until explosion
  exploding: boolean;
  explosionTimer: number; // frames of explosion animation
}

export interface Enemy extends Entity {
  type: 'octorok' | 'moblin' | 'keese' | 'stalfos' | 'darknut' | 'wizzrobe' | 'lynel' | 'leever' | 'blade_trap' | 'wallmaster' | 'goriya' | 'gel';
  health: number;
  direction: Direction;
  moveTimer: number;
  shootTimer: number;
  stunTimer: number;
  dead: boolean;
  originX?: number; // blade trap origin
  originY?: number;
  bladeTrapState?: 'idle' | 'charging' | 'returning';
  frozenTimer?: number; // Sprint 5 Item 6: ice boomerang encases enemy in ice while > 0
  // Sprint 28.7 Item 2: aggressive flag. When true, the enemy's moveTimer
  // increments by 2 per frame instead of 1, doubling the rate of every
  // timer-modulo AI check (movement direction picks, shoot cadence, etc.).
  // Used in the (1, -11) D2 map room to make those enemies feel
  // noticeably more dangerous as a playtest tuning.
  aggressive?: boolean;
  // Sprint 36 Item 17: forces a specific drop on death, bypassing the
  // 50%-no-drop random table. Used by the hard-blue darknut in D5
  // (-2,-37) so the kid is guaranteed bombs to crack the dino egg.
  guaranteedDrop?: Item['type'];
}

export interface Projectile extends Entity {
  direction: Direction;
  speed: number;
  fromPlayer: boolean;
  lifetime: number;
  // Sprint 5 Item 8: 'enemy_shot' = Octorok rocks / Moblin arrows (blockable
  // by the upgraded shield). 'boss_fireball' = unblockable boss projectile.
  // Sprint 23b Item 2: 'gleeok_shot' = Gleeok head fireball. Deals 2 HP
  // (full heart) on hit, blockable by the BIG shield (not small) when the
  // kid is facing the projectile origin. Stronger than 'boss_fireball' but
  // gated on the late-shop shield purchase, so well-equipped kids have a
  // counterplay.
  // Sprint 36 Item 14: 'ice_laser' = D5 Gohma's eye beam. Cyan, deals
  // 1 HP, freezes the player for 2 seconds on hit (sets player.frozen
  // + player.frozenTimer = 120). Distinct from 'boss_fireball' so the
  // hit branch can pick up the freeze application.
  projectileType?: 'sword_beam' | 'sword_flame' | 'arrow' | 'enemy_shot' | 'boss_fireball' | 'lynel_shot' | 'wizzrobe_shot' | 'gleeok_shot' | 'ice_laser';
  // Sprint 5 Item 6: ice boomerangs freeze the hit enemy
  appliesFreeze?: boolean;
  freezeDuration?: number; // frames to freeze enemy on hit
}

export interface Item extends Entity {
  // Sprint 9: 'red_key' (D1 old-man gift, opens red door before Aquamentus);
  // 'blue_ring' (late-shop, halves incoming damage). Ice boomerang variants
  // kept in the union for save back-compat — no pickup spawns them anymore.
  // Sprint 28.6 Item 3: 'fairy_bottle' floor pickup (D3 boss-room secret).
  // One per save; pickup sets hasFairyBottle=true.
  // Sprint 35 Item 1: 'purple_rupee' = 100r tier, awarded by D5 egg hatch.
  // Sprint 35 Item 3: 'red_ring' = 20% damage cap (1.5 hearts max per hit).
  // Awarded by the new D6 second old man.
  // Sprint 35 Item 7: 'second_fairy_bottle' raises fairy storage from 1
  // to 2. Awarded by the new D8 second old man.
  type: 'heart' | 'rupee' | 'blue_rupee' | 'red_rupee' | 'purple_rupee' | 'key' | 'red_key' | 'sword' | 'fire_sword' | 'triforce' | 'fairy' | 'bomb_pickup' | 'boomerang' | 'ice_boomerang' | 'medium_ice_boomerang' | 'shield' | 'shield_upgrade' | 'small_shield' | 'big_shield' | 'wood_shield' | 'magic_shield' | 'mirror_shield' | 'blue_ring' | 'red_ring' | 'heart_container' | 'clock' | 'bow' | 'map' | 'compass' | 'arrow_bundle' | 'raft' | 'stepladder' | 'arrow_capacity_upgrade' | 'fairy_bottle' | 'second_fairy_bottle';
  collected: boolean;
  cost?: number; // for shop items — rupee cost
  respawnTimer?: number; // frames until a collected fairy respawns (fairy-only)
  // Sprint 16 Items 1-3: floor items gated on a Player boolean. The item is
  // invisible / un-pickupable until player[gateFlag] is true. Used for the
  // per-dungeon red_key drops that appear only after the kid takes the
  // dungeon-item NPC handoff (fire sword / bow / raft).
  // Sprint 18 Stream 3: 'pushPuzzleSolved' is a synthetic gate. When set,
  // the gate is consulted at runtime against the room's push-puzzle state
  // (Room.pushPuzzleInitialBlocks vs current count of tile-18 cells in the
  // room). Used for rewards behind 2-block push puzzles.
  gateFlag?: 'hasFireSword' | 'hasBow' | 'hasRaft' | 'hasStepladder' | 'pushPuzzleSolved';
  // Sprint 28.9.5 hotfix: regenerate-on-missing-flag override. When set, the
  // engine ignores `collected: true` for visibility / pickup as long as
  // `player[regenerateUnless]` is FALSY. Used to keep the D2 (-1,-13) red_key
  // pickable on dungeon re-entry — if hasRedKey somehow drops while the
  // collectedItems entry persists, the kid is otherwise locked out of D2.
  regenerateUnless?: 'hasRedKey';
}

// Sprint 35 Item 2: D5 old-man egg. Replaces the old direct-red_key drop
// at (0,-39) with a destructible egg that hatches red_key + purple_rupee
// once the kid breaks 10 HP worth of damage. Damage rules: sword=1,
// arrow=1, bomb=2. Egg starts inactive (hidden) at room build; the old
// man dialogue flips active=true. Once hp<=0, hatched=true is set and
// the rewards spawn at the egg's position; the egg stays in room state
// (hatched=true) so re-entry doesn't re-spawn it.
//
// Render uses the existing egg sprite atlas with 4 stages keyed off hp:
//   pristine  : hp 8-10
//   hairline  : hp 5-7
//   broken    : hp 2-4
//   shattered : hp 1
//   hatched   : not drawn (egg is gone, rewards visible instead)
export interface Egg extends Entity {
  hp: number;
  maxHp: number;
  active: boolean;
  hatched: boolean;
  // Sprint 36 Item 17: parameterised hatch payload. When omitted the egg
  // hatches red_key + purple_rupee (the canonical Sprint 35 D5 (0,-39)
  // egg). The new D5 (-2,-37) dino-egg sets this to ['key'] so the
  // hatch drops a regular yellow key instead.
  hatchItems?: Item['type'][];
}

// Sprint 9 Item 3: tile type 16 = red_door (locked unless hasRedKey).
// Sprint 22.6: WATER (tile 2) and DOCK (tile 17) are the ONLY water-
// related tile types. There is no `wade`, `shallow_water`, `deep_water`,
// or `water_band`. Behaviour is documented in docs/DESIGN.md ("Water,
// Stepladder, and Raft — Canonical Rules"). WATER is impassable to all
// without an item; the stepladder bridges a 1-tile-wide WATER band; the
// raft auto-pilots dock-to-dock. There is no swimming or wading.
// Sprint 18 Stream 3: tile type 18 = pushable_block (visually distinct from
// rock 1; pushes onto floor like a rock; rooms with push puzzles use these
// to gate hidden rewards via Item.gateFlag = 'pushPuzzleSolved').
// Sprint 18 Stream 4: tile type 19 = invisible_bombable. Renders identically
// to tile 7 (dungeon_wall) — no crack indicator — so the kid can't tell which
// wall hides the secret. Bomb explosions break it the same way they break
// tile 10. Used in Stream 4 hidden cage rooms.
// Sprint 22.7 Item 2: tile 22 = jail_door. The "obvious entrance" tile —
// rendered as a barred cell door (3 vertical bars on a stone arch). Used
// for both (a) the post-bomb overworld puzzle entrance (engine swaps the
// bombed tile-10 for tile 22 when the bombed cell is a puzzle warp) and
// (b) the puzzle interior exit at row 5 cols 7-8. Walkable; in puzzle
// interiors collidesForPlayerMove gates it on every-enemy-dead so the kid
// can't shortcut through it. Renderer paints it as a dungeon wall while
// the puzzle is unsolved, then as the jail-door art once cleared.
// Sprint 27-pre.1 Item 7: tile 23 = refillable_bombable_brick. Renders as
// a brick wall, blocks player movement, IGNORES auto-swing sword hits
// (sword never damages walls anyway, so this is implicit), is destroyed
// by bomb explosions (turns to floor 6), and REGENERATES on screen
// re-entry (the engine snapshots tile-23 cells at room-build time on
// `Room.refillableBrickCells` and restores them when the kid re-enters
// the screen). Bombing does NOT call recordTileMutation, so the mutation
// is in-memory-only and disappears on screen-entry restore.
// Sprint 28.6 Item 3: tile 24 = multi_hit_bombable_block. Visually a brick
// block similar to tile 23 but each placed cell is one-shot bombable AND
// persistent (recordTileMutation). The "multi-hit wall" is built from 3
// stacked tile-24 cells; one bomb breaks one cell. Used in the D3 boss
// room hidden-room gate.
// Sprint 28.9.4 Item 5 (revised Sprint 28.9.5): tile 25 = bullseye_target.
// Solid (blocks player + projectile movement like a wall) and rendered as
// concentric red/white/black rings. Used in D2 (0,-14) row 1 col 7 to block
// the approach to the north red door; an arrow from the kid mutates the
// tile to floor (6) and persists via recordTileMutation. The TILE STATE
// is the puzzle state — no player flag. NOT bombable, NOT swordable.
export type TileType = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25;
// 0=grass, 1=rock/wall, 2=WATER (canon: impassable without item), 3=sand, 4=tree, 5=cave_entrance, 6=dungeon_floor, 7=dungeon_wall, 8=stairs, 9=locked_door, 10=bombable_wall, 11=gravestone, 12=fence, 13=path, 14=math_school, 15=spelling_school, 16=red_door, 17=DOCK (canon: raft boards/disembarks here; walkable as land), 18=pushable_block, 19=invisible_bombable, 20=red_block (Sprint 22 Item 16; solid, NOT bombable), 21=green_block (Sprint 22 Item 16; solid, NOT bombable), 22=jail_door (Sprint 22.7; walkable; bombable-blue → puzzle entrance; puzzle interior exit), 23=refillable_bombable_brick (Sprint 27-pre.1; bombable; regenerates on screen re-entry; sword-immune), 24=multi_hit_bombable_block (Sprint 28.6; one bomb per cell; persistent), 25=bullseye_target (Sprint 28.9.5; solid; arrow-on-hit mutates to floor)

export interface NPC {
  pos: Position;
  width: number;
  height: number;
  // Sprint 8 Item 7: 'school_woman' (spelling) and 'school_man' (math) added
  // for the consolidated school. They use the existing battery flow.
  type: 'old_man' | 'merchant' | 'fire' | 'school_woman' | 'school_man';
  message: string;
  givesItem?: Item['type'];
  given: boolean;
  shopItems?: { type: Item['type']; cost: number; sold: boolean }[];
  // Sprint 35 Item 2: when true, the first-time dialogue flips the room's
  // egg.active flag instead of granting an inventory item. Used by the D5
  // (0,-39) old man — the kid must crack the egg to obtain the red_key.
  spawnsEgg?: boolean;
}

// Sprint 15b Item 1: Manhandla has 4 independently-killable heads. Each
// head has its own HP and fire timer; killing all heads clears the boss.
// The body bounding box stays a 32x32 sprite; heads occupy 16x16 sub-
// quadrants of that box at the 4 cardinal positions.
// Sprint 23b Item 1: Gleeok (D4) reuses this shape for its 4 splayed heads.
// `bobPhase` is Gleeok-only — adds a per-head sinusoidal vertical bob; left
// at 0 / unread for Manhandla. Gleeok also mutates `fireDir` per frame to
// track the player (Manhandla's stays at the spawn-time cardinal).
export interface ManhandlaHead {
  offsetX: number;        // px relative to boss.pos
  offsetY: number;
  health: number;
  maxHealth: number;
  dead: boolean;
  fireTimer: number;      // frames until next projectile fired
  fireDir: Direction;
  bobPhase?: number;      // Sprint 23b: Gleeok per-head sinusoidal bob (radians)
}

export interface Boss extends Entity {
  // Sprint 25 D5-D7: 'gohma' (D5 single-eye, vulnerable only when open),
  // 'lanmola' (D6 fast erratic mover), 'patra' (D7 floating multi-eye, uses
  // heads[] like Manhandla/Gleeok).
  // Sprint 26 D8: 'lion' (stalk-and-charge predator, always vulnerable).
  type: 'aquamentus' | 'dodongo' | 'manhandla' | 'gleeok' | 'gohma' | 'lanmola' | 'patra' | 'lion';
  health: number;
  maxHealth: number;
  direction: Direction;
  moveTimer: number;
  attackTimer: number;
  dead: boolean;
  phase: number; // 0=idle, 1=charging, 2=firing. Sprint 25 D5: Gohma uses 0=closed (invuln), 1=open (vuln).
  hurtTimer: number;
  stunTimer?: number; // bomb stun for dodongo
  heads?: ManhandlaHead[]; // Manhandla + Gleeok + Patra
  driftDx?: number;        // Manhandla / Patra body drift velocity (px/frame)
  driftDy?: number;
  // Sprint 23b Item 2: Gleeok lifecycle. 'active' while any head lives;
  // 'dying' for the 1.5s collapse anim (90 frames); 'dead' after which
  // handleBossDefeat fires once. Manhandla doesn't use this field — its
  // body collapses immediately on last-head death.
  gleeokPhase?: 'active' | 'dying' | 'dead';
  gleeokDyingTimer?: number;
  // Sprint 28.9.3 hotfix: Gleeok cadence state-machine. Replaces the
  // per-head random-staggered volley pattern with a learnable cycle:
  //   A → B → C → A → ... separated by 90-frame cooldowns.
  // Per-room ephemeral state (not persisted in saves; rebuilt on room
  // load). See engine.ts updateBoss gleeok branch for the cadence rules.
  gleeokPattern?: 'A' | 'B' | 'C';
  gleeokPatternStep?: number;
  // Sprint 30: Gohma rebuild. Eye state machine. Per-room ephemeral
  // (not serialized in saves; rebuilt on room load). closed (70 frames)
  // → opening (10) → open (30) → closing (10) → closed (70) → loop.
  // Vulnerable ONLY when gohma_eye_state === 'open' AND projectile is
  // an arrow.
  gohma_eye_state?: 'closed' | 'opening' | 'open' | 'closing';
  gohma_eye_timer?: number;
  // Sprint 36 Item 14: Gohma buff. The ice laser fires once per
  // open-phase window — flag flips true on fire, resets when the eye
  // leaves 'open'. The erratic-movement direction-change tick stores
  // a frame countdown (30-90 frames = 0.5-1.5s); when it reaches 0,
  // a fresh direction is rolled and the countdown re-randomises.
  gohma_laser_fired_this_open?: boolean;
  gohma_dir_change_frames?: number;
}

export interface Warp {
  tileCol: number;
  tileRow: number;
  targetScreen: { x: number; y: number };
  spawnX: number;
  spawnY: number;
}

// Sprint 15a Item 3: dock tile metadata. The ride starts when the player's
// center sits on (tileCol, tileRow), and auto-pilots them in `rideDir` until
// they reach (endCol, endRow) — the destination dock on the other shore.
export interface Dock {
  tileCol: number;
  tileRow: number;
  rideDir: Direction;
  endCol: number;
  endRow: number;
}

export interface Room {
  tiles: TileType[][];
  enemies: Enemy[];
  items: Item[];
  npcs: NPC[];
  boss?: Boss;
  exits: { [key in Direction]?: { screenX: number; screenY: number } };
  warps?: Warp[];
  docks?: Dock[]; // Sprint 15a Item 3: raft launch points (tile type 17)
  explored?: boolean; // for minimap
  roomType?: 'overworld' | 'cave' | 'dungeon'; // controls wall/floor visual palette
  // Sprint 18 Stream 3: rooms with a 2-block push puzzle declare the
  // initial count of tile-18 (pushable_block) cells. The puzzle is solved
  // when the current count drops to (initial - 2) or below — i.e. the
  // kid has pushed away 2 of them. Items with gateFlag='pushPuzzleSolved'
  // become visible/pickup-able once the puzzle is solved.
  pushPuzzleInitialBlocks?: number;
  // Sprint 22 Items 17+18: puzzle-box interior flag. When true, the engine
  // overrides enemy loot to drop a single blue_rupee (5 rupees) on kill,
  // and the room's exit warp doesn't fire while any enemy is still alive.
  // The center stair tile only renders when all enemies are dead.
  puzzleBoxRoom?: boolean;
  // Sprint 27-pre.1 Item 7: refillable bombable brick origin cells. Set
  // by makeRoom at build time by scanning the template for tile 23. On
  // every screen entry, checkScreenTransition restores room.tiles at
  // each cell to 23 — so a brick that was bombed (now tile 6) regrows
  // when the kid re-enters the screen. Empty array if no tile 23 in the
  // template; undefined-equivalent.
  refillableBrickCells?: { row: number; col: number }[];
  // Sprint 28.6 Item 3: D3 boss-room seal flag. When true, exit warps and
  // edge transitions are blocked from this room until the kid picks up
  // the fairy bottle (player.hasFairyBottle === true). Set on D3 boss
  // death; cleared (effectively) once hasFairyBottle flips true.
  lockedUntilFairyBottle?: boolean;
  // Sprint 35 Item 2: D5 egg. Per-room destructible object that hatches into
  // red_key + purple_rupee on hp<=0. Lives on Room (not on the items list)
  // because the egg has its own hit-resolution rules. Inactive at room
  // build; the (0,-39) old man's dialogue flips active=true. Persisted
  // by save.ts as { hp, active, hatched } per roomKey.
  egg?: Egg;
}

export interface GameState {
  player: Player;
  currentScreen: Position;
  rooms: Map<string, Room>;
  projectiles: Projectile[];
  bombs: Bomb[];
  boomerang: Boomerang | null;
  // Sprint 19 Stream 1: 'slot_picker' and 'name_entry' added for the
  // profile slot system. 'continue_screen' kept for back-compat but no
  // longer reachable from the new flow (slot picker handles "fresh vs
  // resume" up front; gameover screen still uses the in-profile
  // Continue/New cycle within a single slot).
  gamePhase: 'title' | 'slot_picker' | 'name_entry' | 'playing' | 'gameover' | 'win' | 'continue_screen';
  // Sprint 19 Stream 5: which profile slot this state writes to on save.
  // 0..2 once the slot picker assigns it; -1 before any slot is chosen
  // (title screen / slot picker / name entry). Not serialized into
  // SaveData — the slot is the storage KEY, not save content.
  currentSlot: number;
  screenTransition: { active: boolean; direction: Direction; progress: number; prevScreen: Position } | null;
  warpEmerge: { active: boolean; startY: number; endY: number; progress: number } | null;
  activeMessage: string | null;
  messageTimer: number;
  exploredRooms: Set<string>; // for minimap
  encounter?: EducationalEncounter | null; // Sprint 3: math/spelling encounters
  mathMonster?: MathMonster | null;        // Sprint 6 Item 10: roaming overworld creature
  // Sprint 8 Item 4: gameFrame at or after which the next Math Monster can spawn
  nextMathMonsterSpawnFrame?: number;
  // Sprint 8 Item 4: direction the player just entered the current screen from,
  // used to respawn the monster on the opposite edge (catch-from-behind feel).
  lastScreenEntryDir?: 'up' | 'down' | 'left' | 'right' | null;
  // Sprint 8: monotonically-increasing frame counter (for path recompute / cooldowns)
  gameFrame?: number;
  // Sprint 15a Item 3: active raft auto-pilot. While set, player movement is
  // overridden (auto-stepping in rideDir) until they reach the destination
  // tile and the field clears.
  raftRide?: {
    dir: Direction;
    endX: number;       // pixel coords of dock end
    endY: number;
  } | null;
  // Sprint 21: Jester instance + respawn timer. Jester only exists post-D2.
  // jesterRespawnAt = absolute gameFrame at which the next Jester spawn
  // attempt fires (5 minutes after defeat or after a death-penalty exit).
  // jesterSpawnDeadline = post-D2 first-spawn delay (30s after triforce
  // pickup), 0 once Jester has spawned at least once.
  jester?: Jester | null;
  jesterRespawnAt?: number;
  jesterSpawnDeadline?: number;
  // Sprint 21: active Block Math Room session. Replaces normal gameplay
  // until the kid completes the puzzle. Despawned outside the death
  // penalty flow.
  blockMathRoom?: BlockMathRoomState | null;
  // Sprint 19 Streams 3 + 4: slot-picker / name-entry transient UI state.
  // Lives on GameState only while gamePhase is 'slot_picker' or 'name_entry';
  // cleared on transition into 'playing'. Not persisted into any slot.
  titleFlow?: {
    highlightedSlot?: number;        // 0..2, selected row in slot picker
    pendingErase?: number | null;    // slot index showing "ERASE? Y/N"
    nameBuffer?: string;             // name entry input (uppercase)
    nameTargetSlot?: number;         // slot the kid is naming
  };
}

export const TILE_SIZE = 16;
export const SCREEN_COLS = 16;
export const SCREEN_ROWS = 11;
export const CANVAS_WIDTH = SCREEN_COLS * TILE_SIZE;
export const CANVAS_HEIGHT = SCREEN_ROWS * TILE_SIZE + 48; // +48 for HUD
export const HUD_HEIGHT = 48;
export const SCALE = 3;
