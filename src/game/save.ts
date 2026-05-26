import { GameState, TILE_SIZE } from './types';
import { buildWorldMap } from './maps';
import {
  applyDungeonMutationsToRooms, copyDungeonMutationsTo,
  copyRedDoorFlagTo, clearMutationsForRoom,
} from './engine';

// Sprint 19 Stream 1: 3-slot profile system + last-slot pointer.
// `legend_of_stone_save` was the pre-Sprint-19 single-key save; Stream 7
// migrates that into slot 0 on first run and removes it. New keys:
//   loq_slot_0 / loq_slot_1 / loq_slot_2  → JSON Profile
//   loq_last_slot                          → "0" | "1" | "2"
const LEGACY_SAVE_KEY = 'legend_of_stone_save';
const SLOT_KEY_PREFIX = 'loq_slot_';
const LAST_SLOT_KEY = 'loq_last_slot';
const NUM_SLOTS = 3;

export interface SaveData {
  health: number;
  maxHealth: number;
  rupees: number;
  keys: number;
  bombs: number;
  hasSword: boolean;
  hasFireSword?: boolean;           // Sprint 5
  hasBoomerang: boolean;
  hasIceBoomerang?: boolean;        // Sprint 5
  hasMediumIceBoomerang?: boolean;  // Sprint 5
  hasShield: boolean;
  hasUpgradedShield: boolean;
  hasShieldUpgrade?: boolean;       // Sprint 5 Item 8 (legacy)
  hasSmallShield?: boolean;         // Sprint 22 Item 20 (legacy — maps forward on load)
  hasBigShield?: boolean;           // Sprint 22 Item 20 (legacy — maps forward on load)
  // Sprint 27.6 (legacy fields kept for one-time migration off existing
  // local saves; new saves write the Sprint 27.7 fields below). applySave
  // detects these and collapses to shield_tier + shield_durability.
  wood_shield_owned?: boolean;
  wood_shield_durability?: number;
  magic_shield_owned?: boolean;
  magic_shield_durability?: number;
  mirror_shield_owned?: boolean;
  mirror_shield_durability?: number;
  equipped_shield?: 'wood' | 'magic' | 'mirror' | null;
  // Sprint 27.7: single shield slot. The only shield fields written by
  // new saves. Migration from 27.6 multi-shield saves picks the
  // equipped tier (or highest owned tier if none equipped) and carries
  // its durability over.
  shield_tier?: 'wood' | 'magic' | 'mirror' | null;
  shield_durability?: number;
  hasCandle?: boolean;              // Deprecated — accepted but ignored for back-compat
  hasRedKey?: boolean;              // Sprint 9 Item 2
  hasBlueRing?: boolean;            // Sprint 9 Item 7 — relocated to D7 OM in Sprint 35
  hasRedRing?: boolean;             // Sprint 35 Item 3 — D6 second OM handoff
  hasBow?: boolean;
  arrows?: number;                  // Sprint 5 Item 7
  // Sprint 18 Stream 2: arrow burst/cooldown state.
  arrowBurstCount?: number;
  arrowBurstCooldownEnd?: number;
  // Sprint 28.5: per-burst shot capacity. Bow pickup default = 3.
  // Legacy saves with hasBow=true and no capacity → 5 (preserves prior
  // static-burst behavior so existing players don't lose shots).
  arrowBurstCapacity?: number;
  // Sprint 18 Stream 9 + Sprint 19 Stream 8: per-PROFILE one-time tutorial
  // hint flags. Each profile gets the tutorial experience independently —
  // these live in SaveData (not module-global state) so swapping slots
  // between two profiles preserves each kid's hint progress.
  seenPushHint?: boolean;
  seenBombHint?: boolean;
  seenArrowCooldownHint?: boolean;
  hasRaft?: boolean;                // Sprint 15a Item 3 (D3 reward)
  hasStepladder?: boolean;          // Sprint 23a Item 3 (D4 reward)
  // Sprint 28.6 Item 3: fairy bottle. One-time D3 boss-room secret.
  // hasFairyBottle persists once true; fairyBottleHasFairy round-trips.
  // Sprint 35 Item 7: second bottle awarded by D8 second OM. Same shape —
  // hasSecondFairyBottle persists once true; secondFairyBottleHasFairy
  // tracks whether the second bottle currently holds a stored fairy.
  hasFairyBottle?: boolean;
  fairyBottleHasFairy?: boolean;
  hasSecondFairyBottle?: boolean;
  secondFairyBottleHasFairy?: boolean;
  // Sprint 16 Item 6: dungeon-item NPC handoff flags.
  fireSwordTaken?: boolean;
  bowTaken?: boolean;
  raftTaken?: boolean;
  stepladderTaken?: boolean;        // Sprint 23a Item 4
  triforcePieces?: boolean[];
  knowsNumberBonds?: boolean;
  knowsSpelling?: boolean;
  spelledWords?: string[];
  shieldDurability: number;
  shieldMaxDurability: number;
  selectedItem: 'boomerang' | 'bomb';
  collectedItems: Record<string, number[]>;
  deadEnemies: Record<string, number[]>;
  unlockedDoors: Record<string, [number, number][]>;
  npcGiven: Record<string, number[]>;
  // Sprint 21: Block Math Room target progression + completion counts.
  // Reserved for future gating; the field set is round-tripped today so
  // a profile preserves where the kid is in the 6→7→8 cycle across saves.
  blockMathTargetIndex?: number;
  blockMathCompletions?: { 6: number; 7: number; 8: number };
  // Sprint 22.5 Item 8: dungeon-entry 5-minute pass keyed by dungeon id.
  // Persisted as { [dungeonId]: epochMs } so a save → reload preserves an
  // active pass through the kid's session boundary. Missing field defaults
  // to {} on load (no active passes — the next entry charges 50r).
  dungeonPassExpiry?: { [dungeonId: string]: number };
  // Sprint 28.9.9: per-profile per-dungeon "the red door is open" flag.
  // Keys: 'D1'..'D8'. Set true on red-door consumption, persisted forever
  // for that profile. Used by isItemHidden / shouldRegenerateCollected to
  // keep red_key items respawning until the kid has actually USED the key
  // (defeats window-close-after-pickup-pre-door-open lock-out).
  redDoorsOpened?: { [dungeonId: string]: boolean };
  // Sprint 35 Item 2: D5 egg state per room. Keyed by 'screenX,screenY'
  // — value is { hp, active, hatched }. Persists mid-crack progress AND
  // the post-hatch flag. Missing key = "the kid hasn't talked to the old
  // man yet for this room's egg" (egg stays inactive at default state).
  eggState?: Record<string, { hp: number; active: boolean; hatched: boolean }>;
}

// Sprint 19 Stream 1: profile wrapper. The whole Profile is what gets
// serialized to each slot key. SaveData stays the unchanged inner shape
// (per "Don't change SaveData shape beyond per-profile container.").
export interface Profile {
  name: string;
  save: SaveData;
  lastPlayed: number;  // ms since epoch
}

function slotKey(slotIndex: number): string {
  return `${SLOT_KEY_PREFIX}${slotIndex}`;
}

function buildSaveData(state: GameState): SaveData {
  const collectedItems: Record<string, number[]> = {};
  const deadEnemies: Record<string, number[]> = {};
  const npcGiven: Record<string, number[]> = {};
  const eggState: Record<string, { hp: number; active: boolean; hatched: boolean }> = {};

  state.rooms.forEach((room, key) => {
    const ci = room.items
      .map((item, i) => item.collected ? i : -1)
      .filter(i => i >= 0);
    if (ci.length) collectedItems[key] = ci;

    const de = room.enemies
      .map((e, i) => e.dead ? i : -1)
      .filter(i => i >= 0);
    if (de.length) deadEnemies[key] = de;

    const ng = room.npcs
      .map((npc, i) => npc.given ? i : -1)
      .filter(i => i >= 0);
    if (ng.length) npcGiven[key] = ng;

    if (room.egg) {
      eggState[key] = {
        hp: room.egg.hp,
        active: room.egg.active,
        hatched: room.egg.hatched,
      };
    }
  });

  return {
    health: state.player.maxHealth,
    maxHealth: state.player.maxHealth,
    rupees: state.player.rupees,
    keys: state.player.keys,
    bombs: state.player.bombs,
    hasSword: state.player.hasSword,
    hasFireSword: state.player.hasFireSword,
    hasBoomerang: state.player.hasBoomerang,
    hasIceBoomerang: state.player.hasIceBoomerang,
    hasMediumIceBoomerang: state.player.hasMediumIceBoomerang,
    hasShield: state.player.hasShield,
    hasUpgradedShield: state.player.hasUpgradedShield,
    hasShieldUpgrade: state.player.hasShieldUpgrade,
    hasSmallShield: state.player.hasSmallShield ?? false,
    hasBigShield: state.player.hasBigShield ?? false,
    // Sprint 27.7: single shield slot. The 27.6 per-tier fields are no
    // longer written; legacy saves carrying them migrate via applySave.
    shield_tier: state.player.shield_tier ?? null,
    shield_durability: state.player.shield_durability ?? 0,
    hasRedKey: state.player.hasRedKey ?? false,
    hasBlueRing: state.player.hasBlueRing ?? false,
    hasRedRing: state.player.hasRedRing ?? false,
    hasBow: state.player.hasBow,
    arrows: state.player.arrows,
    arrowBurstCount: state.player.arrowBurstCount ?? 0,
    arrowBurstCooldownEnd: state.player.arrowBurstCooldownEnd ?? 0,
    arrowBurstCapacity: state.player.arrowBurstCapacity,
    seenPushHint: state.player.seenPushHint ?? false,
    seenBombHint: state.player.seenBombHint ?? false,
    seenArrowCooldownHint: state.player.seenArrowCooldownHint ?? false,
    hasRaft: state.player.hasRaft ?? false,
    hasStepladder: state.player.hasStepladder ?? false,
    hasFairyBottle: state.player.hasFairyBottle ?? false,
    fairyBottleHasFairy: state.player.fairyBottleHasFairy ?? false,
    hasSecondFairyBottle: state.player.hasSecondFairyBottle ?? false,
    secondFairyBottleHasFairy: state.player.secondFairyBottleHasFairy ?? false,
    fireSwordTaken: state.player.fireSwordTaken ?? false,
    bowTaken: state.player.bowTaken ?? false,
    raftTaken: state.player.raftTaken ?? false,
    stepladderTaken: state.player.stepladderTaken ?? false,
    triforcePieces: [...state.player.triforcePieces],
    knowsNumberBonds: state.player.knowsNumberBonds ?? false,
    knowsSpelling: state.player.knowsSpelling ?? false,
    spelledWords: [...(state.player.spelledWords ?? [])],
    shieldDurability: state.player.shieldDurability,
    shieldMaxDurability: state.player.shieldMaxDurability,
    selectedItem: state.player.selectedItem,
    collectedItems,
    deadEnemies,
    unlockedDoors: {},
    npcGiven,
    blockMathTargetIndex: state.player.blockMathTargetIndex ?? 0,
    blockMathCompletions: state.player.blockMathCompletions ?? { 6: 0, 7: 0, 8: 0 },
    dungeonPassExpiry: { ...(state.player.dungeonPassExpiry ?? {}) },
    redDoorsOpened: { ...(state.player.redDoorsOpened ?? {}) },
    eggState,
  };
}

/** Sprint 19 Stream 5: write the current game state into its profile slot.
 *  Skips the write if state.currentSlot is invalid (-1 means "no slot
 *  chosen yet" — slot picker phase). Updates the profile's lastPlayed
 *  timestamp on every save so the slot picker can show recency. */
export function saveGame(state: GameState): void {
  if (state.currentSlot < 0 || state.currentSlot >= NUM_SLOTS) return;
  try {
    const data = buildSaveData(state);
    const existing = loadProfile(state.currentSlot);
    const profile: Profile = {
      name: existing?.name ?? `PLAYER ${state.currentSlot + 1}`,
      save: data,
      lastPlayed: Date.now(),
    };
    localStorage.setItem(slotKey(state.currentSlot), JSON.stringify(profile));
    localStorage.setItem(LAST_SLOT_KEY, String(state.currentSlot));
  } catch (e) {
    console.warn('Failed to save game:', e);
  }
}

/** Sprint 19 Stream 1: load the SaveData inside a profile slot, or null if
 *  the slot is empty / corrupted. Same shape the legacy single-key
 *  loadSave() returned, so applySave doesn't change. */
export function loadSave(slotIndex: number): SaveData | null {
  const profile = loadProfile(slotIndex);
  return profile?.save ?? null;
}

/** Sprint 19 Stream 1: load the full Profile (name + save + lastPlayed)
 *  for a slot. Used by the slot-picker UI (Stream 3) to show name + hearts +
 *  triforce count + last-played date. */
export function loadProfile(slotIndex: number): Profile | null {
  if (slotIndex < 0 || slotIndex >= NUM_SLOTS) return null;
  try {
    const raw = localStorage.getItem(slotKey(slotIndex));
    if (!raw) return null;
    const profile = JSON.parse(raw) as Profile;
    // Defensive: a malformed JSON could still parse but lack the expected
    // shape. Treat as empty rather than crashing the slot picker.
    if (!profile || typeof profile !== 'object' || !profile.save) return null;
    return profile;
  } catch {
    return null;
  }
}

/** Save just the name for a slot (used at name-entry time before any
 *  in-game save has happened). Initializes the profile with empty SaveData
 *  defaults (the actual save state is filled in on the first saveGame()). */
export function createProfileWithName(slotIndex: number, name: string, initialSave: SaveData): void {
  if (slotIndex < 0 || slotIndex >= NUM_SLOTS) return;
  try {
    const profile: Profile = {
      name: (name || `PLAYER ${slotIndex + 1}`).slice(0, 8).toUpperCase(),
      save: initialSave,
      lastPlayed: Date.now(),
    };
    localStorage.setItem(slotKey(slotIndex), JSON.stringify(profile));
    localStorage.setItem(LAST_SLOT_KEY, String(slotIndex));
  } catch (e) {
    console.warn('Failed to create profile:', e);
  }
}

/** Sprint 19 Stream 1: remove a slot completely. Used by the slot picker
 *  erase prompt. */
export function deleteSlot(slotIndex: number): void {
  if (slotIndex < 0 || slotIndex >= NUM_SLOTS) return;
  localStorage.removeItem(slotKey(slotIndex));
  // Last-slot pointer becomes stale if it pointed at the deleted slot.
  // Leave it — the title flow doesn't auto-resume, the kid has to pick.
}

/** Compatibility shim: the rest of the engine calls deleteSave() to "wipe
 *  the save." Under profiles this means "wipe the CURRENT slot." Used by
 *  the New-Game branch in GameCanvas — re-routed to deleteSlot. */
export function deleteSave(state: GameState): void {
  deleteSlot(state.currentSlot);
}

export function hasSaveInSlot(slotIndex: number): boolean {
  return loadProfile(slotIndex) !== null;
}

/** Sprint 19 Stream 1: which slot was most recently played. Used by the
 *  title flow to default-highlight a row in the slot picker. */
export function getLastSlot(): number {
  try {
    const raw = localStorage.getItem(LAST_SLOT_KEY);
    if (raw === null) return 0;
    const idx = parseInt(raw, 10);
    if (Number.isNaN(idx) || idx < 0 || idx >= NUM_SLOTS) return 0;
    return idx;
  } catch {
    return 0;
  }
}

export function setLastSlot(slotIndex: number): void {
  if (slotIndex < 0 || slotIndex >= NUM_SLOTS) return;
  try {
    localStorage.setItem(LAST_SLOT_KEY, String(slotIndex));
  } catch {
    // localStorage write failed (quota, private mode) — not fatal.
  }
}

/** Sprint 19 Stream 7: migrate a pre-Sprint-19 single-key save into slot 0
 *  on first run. Idempotent: only fires if the legacy key exists AND
 *  loq_slot_0 doesn't (otherwise we'd clobber a real Sprint-19 profile).
 *  On malformed legacy data, logs and bails — leaves both keys alone so
 *  the kid still sees the slot picker normally. */
export function migrateLegacySaveIfNeeded(): void {
  try {
    const legacy = localStorage.getItem(LEGACY_SAVE_KEY);
    if (!legacy) return;
    if (localStorage.getItem(slotKey(0)) !== null) {
      // Slot 0 already exists — don't clobber. Drop the legacy key on the
      // floor so we don't repeat this check.
      localStorage.removeItem(LEGACY_SAVE_KEY);
      return;
    }
    let parsed: SaveData;
    try {
      parsed = JSON.parse(legacy) as SaveData;
    } catch (parseErr) {
      console.warn('Legacy save migration: malformed JSON, skipping.', parseErr);
      return;
    }
    if (!parsed || typeof parsed !== 'object') {
      console.warn('Legacy save migration: bad shape, skipping.');
      return;
    }
    const profile: Profile = {
      name: 'PLAYER 1',
      save: parsed,
      lastPlayed: Date.now(),
    };
    localStorage.setItem(slotKey(0), JSON.stringify(profile));
    localStorage.setItem(LAST_SLOT_KEY, '0');
    localStorage.removeItem(LEGACY_SAVE_KEY);
    console.log('Legacy save migrated to slot 0 as "PLAYER 1".');
  } catch (e) {
    console.warn('Legacy save migration failed unexpectedly, leaving old key in place:', e);
  }
}

/** Apply saved progress to a fresh game state */
export function applySave(state: GameState, save: SaveData): void {
  state.player.health = save.health;
  state.player.maxHealth = save.maxHealth;
  state.player.rupees = save.rupees;
  state.player.keys = save.keys;
  state.player.bombs = save.bombs ?? 3;
  state.player.hasSword = save.hasSword;
  state.player.hasFireSword = save.hasFireSword ?? false;
  state.player.hasBoomerang = save.hasBoomerang ?? false;
  state.player.hasIceBoomerang = save.hasIceBoomerang ?? false;
  state.player.hasMediumIceBoomerang = save.hasMediumIceBoomerang ?? false;
  state.player.hasShield = save.hasShield ?? false;
  state.player.hasUpgradedShield = save.hasUpgradedShield ?? false;
  state.player.hasShieldUpgrade = save.hasShieldUpgrade ?? false;
  // Sprint 22 Item 20: two-tier shield. Auto-convert legacy
  // hasShieldUpgrade=true → hasSmallShield=true so existing saves keep
  // their pay-to-block behavior. New saves drive hasSmallShield/hasBigShield
  // directly via shop purchases.
  state.player.hasSmallShield = save.hasSmallShield ?? (save.hasShieldUpgrade ?? false);
  state.player.hasBigShield = save.hasBigShield ?? false;
  // Sprint 27.7: single shield slot migration. Resolution order:
  //   1. New shape (shield_tier / shield_durability) — used as-is.
  //   2. Sprint 27.6 multi-shield save:
  //        equipped_shield set       → that tier + its matching durability
  //        nothing equipped but some
  //          tier owned              → highest-owned tier + its durability
  //                                    (kid keeps the best one they had)
  //   3. Pre-27.6 legacy:
  //        hasBigShield              → magic, 40 hp
  //        hasSmallShield / hasShield → wood, 20 hp
  // Saves with no shield evidence end up with shield_tier=null, dur=0.
  const SHIELD_FULL_DUR = { wood: 20, magic: 40, mirror: 80 } as const;
  let resolvedTier: 'wood' | 'magic' | 'mirror' | null = null;
  let resolvedDur = 0;
  if (save.shield_tier !== undefined) {
    resolvedTier = save.shield_tier ?? null;
    resolvedDur = save.shield_durability ?? 0;
  } else if (
    save.equipped_shield !== undefined ||
    save.wood_shield_owned !== undefined ||
    save.magic_shield_owned !== undefined ||
    save.mirror_shield_owned !== undefined
  ) {
    // Sprint 27.6 multi-shield save → collapse.
    const eq = save.equipped_shield ?? null;
    if (eq === 'mirror') {
      resolvedTier = 'mirror';
      resolvedDur = save.mirror_shield_durability ?? SHIELD_FULL_DUR.mirror;
    } else if (eq === 'magic') {
      resolvedTier = 'magic';
      resolvedDur = save.magic_shield_durability ?? SHIELD_FULL_DUR.magic;
    } else if (eq === 'wood') {
      resolvedTier = 'wood';
      resolvedDur = save.wood_shield_durability ?? SHIELD_FULL_DUR.wood;
    } else if (save.mirror_shield_owned) {
      resolvedTier = 'mirror';
      resolvedDur = save.mirror_shield_durability ?? SHIELD_FULL_DUR.mirror;
    } else if (save.magic_shield_owned) {
      resolvedTier = 'magic';
      resolvedDur = save.magic_shield_durability ?? SHIELD_FULL_DUR.magic;
    } else if (save.wood_shield_owned) {
      resolvedTier = 'wood';
      resolvedDur = save.wood_shield_durability ?? SHIELD_FULL_DUR.wood;
    }
  } else if (save.hasBigShield) {
    resolvedTier = 'magic';
    resolvedDur = SHIELD_FULL_DUR.magic;
  } else if (save.hasSmallShield || save.hasShield) {
    resolvedTier = 'wood';
    resolvedDur = SHIELD_FULL_DUR.wood;
  }
  state.player.shield_tier = resolvedTier;
  state.player.shield_durability = resolvedTier ? Math.max(0, resolvedDur) : 0;
  // Mirror legacy block flags off the equipped tier so the existing
  // hasSmallShield/hasBigShield projectile-block branch (Sprint 22 Item 20)
  // continues to fire correctly without a parallel branch.
  const eq = state.player.shield_tier;
  state.player.hasShield = eq !== null;
  state.player.hasSmallShield = eq !== null;
  state.player.hasBigShield = eq === 'magic' || eq === 'mirror';
  state.player.hasUpgradedShield = eq === 'mirror';
  state.player.hasRedKey = save.hasRedKey ?? false;
  state.player.hasBlueRing = save.hasBlueRing ?? false;
  state.player.hasRedRing = save.hasRedRing ?? false;
  state.player.hasBow = save.hasBow ?? false;
  state.player.arrows = save.arrows ?? 0;
  // Sprint 20 Item 2: arrowBurstCooldownEnd is an absolute gameFrame timestamp,
  // but state.gameFrame is NOT persisted — it resets to 0 on load. A stale
  // saved end-frame becomes a huge "remaining" delta and the HUD displayed
  // ~500. Always start a loaded session with the cooldown cleared and the
  // burst count reset; the kid gets a full quiver back on continue.
  state.player.arrowBurstCount = 0;
  state.player.arrowBurstCooldownEnd = 0;
  // Sprint 28.5: arrow burst capacity. Legacy saves with hasBow=true and
  // no capacity field migrate to 5 (preserves the static-burst default
  // shipped from Sprint 18 through Sprint 28.4 so existing players don't
  // lose shots). Fresh saves without the bow leave it undefined; the bow
  // pickup will set it to 3.
  if (save.arrowBurstCapacity !== undefined) {
    state.player.arrowBurstCapacity = save.arrowBurstCapacity;
  } else if (state.player.hasBow) {
    state.player.arrowBurstCapacity = 5;
  } else {
    state.player.arrowBurstCapacity = undefined;
  }
  state.player.seenPushHint = save.seenPushHint ?? false;
  state.player.seenBombHint = save.seenBombHint ?? false;
  state.player.seenArrowCooldownHint = save.seenArrowCooldownHint ?? false;
  state.player.hasRaft = save.hasRaft ?? false;
  state.player.hasStepladder = save.hasStepladder ?? false;
  // Sprint 28.6 Item 3: fairy bottle. Default false on legacy saves so
  // existing profiles haven't yet found the D3 secret — they'll unlock
  // it when they re-clear D3.
  state.player.hasFairyBottle = save.hasFairyBottle ?? false;
  state.player.fairyBottleHasFairy = save.fairyBottleHasFairy ?? false;
  state.player.hasSecondFairyBottle = save.hasSecondFairyBottle ?? false;
  state.player.secondFairyBottleHasFairy = save.secondFairyBottleHasFairy ?? false;
  state.player.fireSwordTaken = save.fireSwordTaken ?? (save.hasFireSword ?? false);
  state.player.bowTaken = save.bowTaken ?? (save.hasBow ?? false);
  state.player.raftTaken = save.raftTaken ?? (save.hasRaft ?? false);
  state.player.stepladderTaken = save.stepladderTaken ?? (save.hasStepladder ?? false);
  if (Array.isArray(save.triforcePieces) && save.triforcePieces.length === 9) {
    state.player.triforcePieces = [...save.triforcePieces];
  }
  state.player.knowsNumberBonds = save.knowsNumberBonds ?? false;
  state.player.knowsSpelling = save.knowsSpelling ?? false;
  state.player.spelledWords = Array.isArray(save.spelledWords) ? [...save.spelledWords] : [];
  state.player.shieldDurability = save.shieldDurability ?? (state.player.hasShield ? 3 : 0);
  state.player.shieldMaxDurability = save.shieldMaxDurability ?? (state.player.hasUpgradedShield ? 10 : 3);
  state.player.selectedItem = (save.selectedItem === 'bomb' ? 'bomb' : 'boomerang');
  state.player.blockMathTargetIndex = save.blockMathTargetIndex ?? 0;
  state.player.blockMathCompletions = save.blockMathCompletions ?? { 6: 0, 7: 0, 8: 0 };
  state.player.dungeonPassExpiry = { ...(save.dungeonPassExpiry ?? {}) };
  // Sprint 28.9.9: redDoorsOpened defaults to {} on legacy saves. Pre-29.9
  // saves never populated the field, so existing profiles start with no
  // red doors flagged open — meaning the red_key respawns until the kid
  // re-uses it. That's deliberately permissive: a profile that already
  // cleared a dungeon won't re-grab the key (they don't pass through the
  // gated NPC room on the way out), and even if they do, hasRedKey gets
  // set redundantly with no progression impact.
  state.player.redDoorsOpened = { ...(save.redDoorsOpened ?? {}) };

  // Sprint 35 Item 2: restore per-room egg state BEFORE collectedItems so
  // a hatched egg's red_key + purple_rupee re-spawn at the correct array
  // indices; collectedItems below can then mark them collected as needed.
  // Missing eggState keys default to the room's build-time egg (inactive,
  // full hp, not hatched).
  if (save.eggState) {
    for (const [key, st] of Object.entries(save.eggState)) {
      const room = state.rooms.get(key);
      if (room?.egg) {
        room.egg.hp = st.hp;
        room.egg.active = st.active;
        room.egg.hatched = st.hatched;
        if (st.hatched) {
          const hasRedKey = room.items.some(it => it.type === 'red_key');
          const hasPurple = room.items.some(it => it.type === 'purple_rupee');
          if (!hasRedKey) {
            room.items.push({
              type: 'red_key',
              pos: { x: room.egg.pos.x, y: room.egg.pos.y },
              width: 16, height: 16, collected: false,
            });
          }
          if (!hasPurple) {
            room.items.push({
              type: 'purple_rupee',
              pos: { x: room.egg.pos.x, y: room.egg.pos.y },
              width: 16, height: 16, collected: false,
            });
          }
        }
      }
    }
  }

  for (const [key, indices] of Object.entries(save.collectedItems)) {
    const room = state.rooms.get(key);
    if (room) {
      for (const i of indices) {
        if (room.items[i]) room.items[i].collected = true;
      }
    }
  }

  for (const [key, indices] of Object.entries(save.npcGiven)) {
    const room = state.rooms.get(key);
    if (room) {
      for (const i of indices) {
        if (room.npcs[i]) room.npcs[i].given = true;
      }
    }
  }
}

/** Continue-safety-fix Item 3: where to respawn if the player died inside
 *  a dungeon. Mapping y-range → entrance interior screen + spawn coords.
 *  Avoids the player having to re-pay D2's 50-rupee toll on Continue. */
// Sprint 28.9.6 Item 1: per-dungeon red_key drop room + red_door (pre-boss)
// room. Keyed by the dungeon entrance's screen y (matching the `respawnScreen`
// produced by dungeonEntranceFor). Used by respawnState to (a) re-mark the
// red_key item as un-collected so the kid can grab it again, and (b) drop the
// red-door tile mutations so the door is back to RD on re-approach.
const DUNGEON_RESPAWN_RESET: Record<number, { redKeyRoom: string; redDoorRoom: string }> = {
  [-2]:  { redKeyRoom: '-2,-5', redDoorRoom: '2,-6'  }, // D1
  [-10]: { redKeyRoom: '-1,-13', redDoorRoom: '0,-14' }, // D2
  [-18]: { redKeyRoom: '2,-23', redDoorRoom: '0,-24' }, // D3
  [-28]: { redKeyRoom: '0,-31', redDoorRoom: '0,-33' }, // D4
  // Sprint 30: D5 rebuilt at y=-35..-46 (replaces old D5 + old D6 ranges).
  // red_key NPC now at (0,-39) (was old D5 (0,-38)); red_door at (0,-45)
  // (was old D5 (0,-39)). Old D6 (-41 entrance) entry deleted entirely —
  // future D6 sprint adds it back.
  [-35]: { redKeyRoom: '0,-39', redDoorRoom: '0,-45' }, // D5
  // Sprint 32 D7 rebuild: 8-room linear spine → 12-room branched maze.
  // red_key + red_door coords by happy accident still match the
  // pre-rebuild positions: the new bullseye/OM room IS at (0,-51) and
  // the new pre-boss IS at (0,-53), so this row is unchanged but
  // re-verified against the new layout in `sprint32_d7_rebuild.test.ts`.
  [-47]: { redKeyRoom: '0,-51', redDoorRoom: '0,-53' }, // D7
  // Sprint 32 D8 polish: red_key moved from (col=7, row=7) plain floor
  // to (col=11, row=7) wall pillar within the same screen — room key
  // unchanged. Red door coord (0,-59) untouched.
  [-55]: { redKeyRoom: '0,-58', redDoorRoom: '0,-59' }, // D8
  // Sprint 31: D6 (Dragon). Old man drops red_key in the bullseye+OM
  // room at (0,-65); red door at the pre-boss (0,-71) consumes it on the
  // boss approach. Keyed by entrance y=-61.
  [-61]: { redKeyRoom: '0,-65', redDoorRoom: '0,-71' }, // D6
};

function dungeonEntranceFor(deathScreenY: number): { screen: { x: number; y: number }; spawnX: number; spawnY: number } | null {
  // Sprint 22.7 Item 4: respawn rows pulled back from row 9 to row 8 for
  // every dungeon whose entrance interior places exit-warp tiles at row
  // 9-10 cols 7-8 (D1, D3, D4). Pre-fix the kid landed exactly on the
  // exit warp tile and the next checkWarpTiles tick auto-warped them
  // back to overworld — undoing the no-50r-re-pay design and putting
  // the kid back at the cave mouth where the payment gate would re-fire.
  // D2 already respawned at row 8 because its entrance template doesn't
  // declare ST tiles at row 9-10 (warps still fire there but the room
  // doesn't render stairs); pattern is now uniform.
  if (deathScreenY <= -2 && deathScreenY >= -8) {
    return { screen: { x: 0, y: -2 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  if (deathScreenY <= -10 && deathScreenY >= -16) {
    return { screen: { x: 0, y: -10 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  if (deathScreenY <= -18 && deathScreenY >= -25) {
    return { screen: { x: 0, y: -18 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  // Sprint 23a Item 6: D4 (Snake) respawns at the (0,-28) entrance — skips
  // the 50-rupee re-pay just like D2/D3, mirroring Sprint 8 Item 11.
  if (deathScreenY <= -28 && deathScreenY >= -36) {
    return { screen: { x: 0, y: -28 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  // Sprint 26 Item 2: D5-D8 ranges. Mirrors engine.ts dungeonEntranceForRespawn.
  // Sprint 30: D5 expanded to y=-35..-46 (rebuilt to occupy old D6 territory).
  // Old D6 range -41..-46 absorbed into D5; future D6 sprint adds new range.
  if (deathScreenY <= -35 && deathScreenY >= -46) {
    return { screen: { x: 0, y: -35 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  if (deathScreenY <= -47 && deathScreenY >= -54) {
    return { screen: { x: 0, y: -47 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  if (deathScreenY <= -55 && deathScreenY >= -60) {
    return { screen: { x: 0, y: -55 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  // Sprint 31: D6 (Dragon) range -61..-72. Mirrors engine.ts
  // dungeonEntranceForRespawn. Death anywhere in the band lands the kid
  // back at the D6 entrance interior on the canonical row-8 cols-7-8.
  if (deathScreenY <= -61 && deathScreenY >= -72) {
    return { screen: { x: 0, y: -61 }, spawnX: 7 * TILE_SIZE, spawnY: 8 * TILE_SIZE };
  }
  return null;
}

export function respawnState(state: GameState): GameState {
  saveGame(state);
  // Sprint 19 Stream 5: load from the kid's CURRENT slot (was: legacy
  // single-key load). Slot index inherited from the dying state.
  const save = loadSave(state.currentSlot);

  const deathScreen = state.currentScreen;
  const dungeonEntrance = dungeonEntranceFor(deathScreen.y);
  const respawnScreen = dungeonEntrance ? dungeonEntrance.screen : { x: 0, y: 0 };
  const respawnX = dungeonEntrance ? dungeonEntrance.spawnX : 7 * TILE_SIZE;
  const respawnY = dungeonEntrance ? dungeonEntrance.spawnY : 3 * TILE_SIZE;

  const oldGameFrame = state.gameFrame ?? 0;
  const remManCd   = Math.max(0, (state.player.manSchoolCooldownEnd   ?? 0) - oldGameFrame);
  const remWomanCd = Math.max(0, (state.player.womanSchoolCooldownEnd ?? 0) - oldGameFrame);

  const fresh: GameState = {
    player: {
      pos: { x: respawnX, y: respawnY },
      width: 16, height: 16,
      direction: 'down' as const,
      health: state.player.maxHealth,
      maxHealth: state.player.maxHealth,
      attacking: false, attackTimer: 0,
      invincible: false, invincibleTimer: 0,
      rupees: state.player.rupees,
      // Sprint 34 Item 4: keys preserved across mid-dungeon death respawn.
      // Sprint 22 Item 14 had reset keys to 0 here on the theory that "the
      // run-attempt is lost — re-attempt starts fresh," but the brief Item 4
      // explicitly calls for mid-dungeon deaths to preserve keys (paired
      // with the post-boss exit strip via maybeStripDungeonKeysOnExit). Red
      // key persists as before via redDoorsOpened.
      keys: state.player.keys,
      bombs: state.player.bombs,
      hasSword: state.player.hasSword,
      hasFireSword: state.player.hasFireSword,
      hasBoomerang: state.player.hasBoomerang,
      hasIceBoomerang: state.player.hasIceBoomerang,
      hasMediumIceBoomerang: state.player.hasMediumIceBoomerang,
      hasShield: state.player.hasShield,
      hasUpgradedShield: state.player.hasUpgradedShield,
      hasShieldUpgrade: state.player.hasShieldUpgrade,
      hasSmallShield: state.player.hasSmallShield,
      hasBigShield: state.player.hasBigShield,
      // Sprint 27.7: single shield slot preserved across respawn snapshot
      // (durability does NOT refill on death — the kid carries the
      // damaged shield into respawn just like a low rupee count).
      shield_tier: state.player.shield_tier,
      shield_durability: state.player.shield_durability,
      hasRedKey: state.player.hasRedKey,
      hasBlueRing: state.player.hasBlueRing,
      hasRedRing: state.player.hasRedRing,
      // Sprint 28.9.9: carry per-profile redDoorsOpened through respawn so
      // a death-respawn doesn't drop already-opened-door flags.
      redDoorsOpened: { ...(state.player.redDoorsOpened ?? {}) },
      hasBow: state.player.hasBow,
      arrows: state.player.arrows,
      arrowBurstCount: 0,
      arrowBurstCooldownEnd: 0,
      arrowBurstCapacity: state.player.arrowBurstCapacity,
      seenPushHint: state.player.seenPushHint ?? false,
      seenBombHint: state.player.seenBombHint ?? false,
      seenArrowCooldownHint: state.player.seenArrowCooldownHint ?? false,
      hasRaft: state.player.hasRaft,
      hasStepladder: state.player.hasStepladder,
      // Sprint 28.6 Item 3: fairy bottle persists across respawn. The
      // bottle's stored fairy was already consumed by auto-revive if the
      // kid hit 0 HP, so post-revive the bottle is empty — but if they
      // died via game-over (no fairy left), we still keep the bottle
      // ownership flag so they don't lose it on restart.
      hasFairyBottle: state.player.hasFairyBottle,
      fairyBottleHasFairy: state.player.fairyBottleHasFairy,
      hasSecondFairyBottle: state.player.hasSecondFairyBottle,
      secondFairyBottleHasFairy: state.player.secondFairyBottleHasFairy,
      fireSwordTaken: state.player.fireSwordTaken,
      bowTaken: state.player.bowTaken,
      raftTaken: state.player.raftTaken,
      stepladderTaken: state.player.stepladderTaken,
      triforcePieces: [...state.player.triforcePieces],
      knowsNumberBonds: state.player.knowsNumberBonds,
      knowsSpelling: state.player.knowsSpelling,
      spelledWords: [...(state.player.spelledWords ?? [])],
      manSchoolQuestionsAnswered: state.player.manSchoolQuestionsAnswered,
      womanSchoolQuestionsAnswered: state.player.womanSchoolQuestionsAnswered,
      manSchoolCooldownEnd: remManCd,
      womanSchoolCooldownEnd: remWomanCd,
      blockMathTargetIndex: state.player.blockMathTargetIndex ?? 0,
      blockMathCompletions: state.player.blockMathCompletions ?? { 6: 0, 7: 0, 8: 0 },
      shieldDurability: state.player.shieldDurability,
      shieldMaxDurability: state.player.shieldMaxDurability,
      moveTimer: 0,
      selectedItem: state.player.selectedItem,
      knockback: null,
      swordBeamCooldown: 0,
      encounterGrace: 0,
    },
    currentScreen: respawnScreen,
    rooms: buildWorldMap(),
    projectiles: [],
    bombs: [],
    boomerang: null,
    gamePhase: 'playing' as const,
    currentSlot: state.currentSlot,
    screenTransition: null,
    warpEmerge: null,
    activeMessage: null,
    messageTimer: 0,
    exploredRooms: new Set([`${respawnScreen.x},${respawnScreen.y}`]),
    encounter: null,
    mathMonster: null,
    raftRide: null,
    jester: null,
    jesterRespawnAt: 0,
    jesterSpawnDeadline: 0,
    blockMathRoom: null,
  };

  if (save) {
    applySave(fresh, {
      ...save,
      health: fresh.player.maxHealth,
    });
  }

  // Sprint 22.5 Item 1: a Continue carries the original session's loaded
  // profile state forward — the engine's profileLoaded gate (Jester spawn,
  // anything else save-derived) should fire immediately on respawn, not
  // wait for a fresh load roundtrip.
  fresh.player.profileLoaded = true;
  // Sprint 22.5 Item 8: preserve any active dungeon pass through Continue.
  // The 50r toll already paid for the run that just ended is still valid
  // until its 5-minute window expires.
  fresh.player.dungeonPassExpiry = { ...(state.player.dungeonPassExpiry ?? {}) };

  copyDungeonMutationsTo(state, fresh);
  copyRedDoorFlagTo(state, fresh);

  // Sprint 28.9.6 Item 1: boss-room death-respawn full reset. If the kid
  // died inside a dungeon, drop the dungeon's red-door tile mutations so
  // re-entry sees the door re-locked, strip hasRedKey, and un-mark the
  // red_key drop so the gated item respawns. Boss HP + state machine come
  // back fresh via buildWorldMap (rooms are rebuilt from templates), so no
  // explicit boss reset is needed here.
  //
  // Sprint 28.9.9: this branch is now redundant with the redDoorsOpened
  // flag (red_key respawns whenever the flag is false for the dungeon, and
  // a death before consuming the key leaves the flag false). Kept as
  // defensive depth — it covers death paths that don't go through
  // applySave (warp deaths, etc.) and it cheaply handles the tile-mutation
  // re-locking that's separate from the item-respawn logic.
  if (dungeonEntrance) {
    const reset = DUNGEON_RESPAWN_RESET[dungeonEntrance.screen.y];
    if (reset) {
      fresh.player.hasRedKey = false;
      clearMutationsForRoom(fresh, reset.redDoorRoom);
      const keyRoom = fresh.rooms.get(reset.redKeyRoom);
      if (keyRoom) {
        for (const item of keyRoom.items) {
          if (item.type === 'red_key') item.collected = false;
        }
      }
    }
  }

  applyDungeonMutationsToRooms(fresh, fresh.rooms);

  // Sprint 28.9.6 Item 1: re-persist the post-reset state to disk. The
  // saveGame call at the top of this function snapshotted the death state
  // (red_key still collected, hasRedKey carried over). If the kid presses
  // CONTINUE and immediately quits without triggering another saveGame
  // (no screen transition), a reload would re-load the stale death state
  // and the red_key would stay marked collected — locking the kid out of
  // D3/D4 (which lack the D2-only regenerateUnless='hasRedKey' override).
  saveGame(fresh);

  return fresh;
}
