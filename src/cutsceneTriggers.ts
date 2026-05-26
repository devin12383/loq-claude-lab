import type { GameState } from './game/types';

/**
 * Map from flag id → cutscene filename in `public/cutscenes/`.
 *
 * To add a new cutscene:
 *   1. Drop the .mp4 into `public/cutscenes/`
 *   2. Add ONE line to this map
 *
 * No other code change is required for any flag whose id matches a
 * `player.has<PascalCase>` boolean (the default predicate handles those).
 * Flags with non-standard storage (e.g. 'egg', whose state lives on a Room,
 * not the player) need a one-line addition to CUSTOM_PREDICATES below.
 *
 * Insertion order is the trigger priority when two flags flip on the same
 * frame: earliest entry fires first; the next frame picks up the next.
 */
export const ITEM_CUTSCENES: Record<string, string> = {
  'fire_sword': 'd1-fire-sword.mp4',
  'bow': 'd2-bow.mp4',
  'raft': 'd3-raft.mp4',
  'egg': 'd5-egg.mp4',
  'red_ring': 'd6-red-ring.mp4',
  'blue_ring': 'd7-blue-ring.mp4',
  // Future (drop the MP4 + uncomment when ready):
  // 'stepladder': 'd4-stepladder.mp4',
  // 'second_fairy_bottle': 'd8-second-fairy-bottle.mp4',
};

type FlagPredicate = (state: GameState) => boolean;

// Predicates for flags whose state isn't a `player.has<PascalCase>` boolean.
// Add an entry here ONLY if the default lookup doesn't apply.
const CUSTOM_PREDICATES: Record<string, FlagPredicate> = {
  // The D5 egg lives on a Room, not the player. The cutscene fires the
  // first time ANY room's egg goes from inactive/intact to hatched.
  // Sprint 35/36 only spawns one egg (D5), so "any room" suffices.
  'egg': (state) => {
    for (const room of state.rooms.values()) {
      if (room.egg?.hatched) return true;
    }
    return false;
  },
};

function snakeToHasCamel(flagId: string): string {
  // 'fire_sword' → 'hasFireSword', 'red_ring' → 'hasRedRing'
  const camel = flagId.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
  return 'has' + camel.charAt(0).toUpperCase() + camel.slice(1);
}

function getPredicate(flagId: string): FlagPredicate {
  const custom = CUSTOM_PREDICATES[flagId];
  if (custom) return custom;
  const propName = snakeToHasCamel(flagId);
  return (state) => {
    const player = state.player as unknown as Record<string, unknown>;
    return Boolean(player[propName]);
  };
}

/**
 * Capture the current truth value of every registered flag. Use this to
 * baseline `prev` whenever the kid lands in 'playing' (e.g. after Continue
 * loads a save). Without baselining, any pre-owned item would re-fire its
 * cutscene the moment the loop starts running.
 */
export function snapshotFlags(state: GameState): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const flagId of Object.keys(ITEM_CUTSCENES)) {
    out[flagId] = getPredicate(flagId)(state);
  }
  return out;
}

/**
 * Compare current flags against `prev`. On the first false→true transition
 * (in ITEM_CUTSCENES insertion order), return the matching cutscene
 * filename and update `prev` so the trigger doesn't re-fire next frame.
 * If no transition is found, returns null and still mirrors `prev` to the
 * latest values so a subsequent flip is detected cleanly.
 */
export function detectCutsceneTrigger(
  state: GameState,
  prev: Record<string, boolean>,
): string | null {
  let triggered: string | null = null;
  for (const flagId of Object.keys(ITEM_CUTSCENES)) {
    const current = getPredicate(flagId)(state);
    const previous = prev[flagId] ?? false;
    if (triggered === null && current && !previous) {
      triggered = ITEM_CUTSCENES[flagId];
    }
    prev[flagId] = current;
  }
  return triggered;
}
