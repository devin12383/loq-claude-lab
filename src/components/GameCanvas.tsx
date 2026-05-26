import { useEffect, useRef, useCallback, useState } from 'react';
import { CANVAS_WIDTH, CANVAS_HEIGHT, SCALE } from '@/game/types';
import { createInitialState, updateGame } from '@/game/engine';
import { render, preloadSprites } from '@/game/renderer';
import { GameState } from '@/game/types';
import { initAudio, toggleMusic, toggleSfx, stopMusic, startJesterPlaylist } from '@/game/audio';
import { launchBlockMathRoom } from '@/game/blockMath';
import Cutscene from '@/Cutscene';
import { detectCutsceneTrigger, snapshotFlags } from '@/cutsceneTriggers';
import {
  respawnState, deleteSlot, hasSaveInSlot, loadSave, loadProfile,
  createProfileWithName, getLastSlot, setLastSlot, migrateLegacySaveIfNeeded,
  applySave, SaveData,
} from '@/game/save';

const NUM_SLOTS = 3;

// Sprint 19 Stream 4: build a placeholder SaveData blob from a fresh state
// so a brand-new profile has a valid Profile.save the moment the kid hits
// Enter on the name-entry screen. The first in-game saveGame overwrites
// this with real progress; this exists so the slot picker shows the
// right name + 0 hearts on a partial-name-entry refresh.
function buildEmptySaveData(): SaveData {
  return {
    health: 8, maxHealth: 8,
    rupees: 0, keys: 0, bombs: 0,
    hasSword: false, hasFireSword: false,
    hasBoomerang: true, hasIceBoomerang: false, hasMediumIceBoomerang: false,
    hasShield: true, hasUpgradedShield: false, hasShieldUpgrade: false,
    hasRedKey: false, hasBlueRing: false,
    hasBow: false, arrows: 0,
    arrowBurstCount: 0, arrowBurstCooldownEnd: 0,
    seenPushHint: false, seenBombHint: false, seenArrowCooldownHint: false,
    hasRaft: false, fireSwordTaken: false, bowTaken: false, raftTaken: false,
    triforcePieces: [false, false, false, false, false, false, false, false, false],
    knowsNumberBonds: false, knowsSpelling: false, spelledWords: [],
    shieldDurability: 99, shieldMaxDurability: 99,
    selectedItem: 'boomerang',
    collectedItems: {}, deadEnemies: {}, unlockedDoors: {}, npcGiven: {},
  };
}

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(createInitialState());
  const keysRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number>(0);
  const audioInitRef = useRef(false);
  const [musicOn, setMusicOn] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  // Cutscene system: when non-null, the <Cutscene> overlay covers the
  // viewport AND the game loop short-circuits (no updateGame, no input
  // processing). Initial value 'title-card.mp4' so a cold page load plays
  // the title card before the title-screen music + UI render.
  const [currentCutscene, setCurrentCutscene] = useState<string | null>('title-card.mp4');
  const currentCutsceneRef = useRef<string | null>('title-card.mp4');
  useEffect(() => { currentCutsceneRef.current = currentCutscene; }, [currentCutscene]);
  // One-shot mount log so the diagnostic trail in the console always starts
  // with the state-machine's initial cutscene choice (title-card on cold load).
  // Useful when the next thing that lands in the console is "[Cutscene] onError"
  // — the order tells us "did the state machine fire the right thing?"
  useEffect(() => { console.log(`[Cutscene] mount fired, initial currentCutscene=${currentCutsceneRef.current ?? 'null'}`); }, []);
  // Per-frame snapshot of every flag tracked by ITEM_CUTSCENES. Any false→
  // true transition fires its registered cutscene exactly once. The
  // snapshot re-baselines while gamePhase !== 'playing', so a Continue
  // load with already-owned items doesn't replay the cutscenes for them.
  const cutsceneFlagsRef = useRef<Record<string, boolean>>({});
  // SPRINT 27-PRE: debug coords overlay (REMOVE BEFORE MERGE TO MAIN)
  const [debugCoords, setDebugCoords] = useState({ sx: 0, sy: 0, tcol: 0, trow: 0 });
  // END SPRINT 27-PRE

  // Sprint 19 Stream 3: pick the slot. Filled → load profile + start playing
  // in that slot. Empty → bounce to name entry; createProfileWithName fires
  // when the kid submits a name.
  const pickSlot = useCallback((slotIndex: number) => {
    if (slotIndex < 0 || slotIndex >= NUM_SLOTS) return;
    const state = stateRef.current;
    if (hasSaveInSlot(slotIndex)) {
      const save = loadSave(slotIndex);
      if (save) applySave(state, save);
      // Sprint 22.5 Item 1: profileLoaded gates engine systems that depend
      // on save-derived flags (Jester spawn-roll reads triforcePieces[1]).
      // Flipping this AFTER applySave guarantees the gate doesn't open until
      // saved state has been merged in.
      state.player.profileLoaded = true;
      state.currentSlot = slotIndex;
      state.gamePhase = 'playing';
      state.titleFlow = undefined;
      setLastSlot(slotIndex);
    } else {
      state.gamePhase = 'name_entry';
      state.titleFlow = {
        ...(state.titleFlow ?? {}),
        nameTargetSlot: slotIndex,
        nameBuffer: '',
      };
    }
  }, []);

  // Sprint 19 Stream 4: name-entry submit. Empty buffer → "PLAYER N".
  // Writes a placeholder profile so the slot is "filled" before any
  // in-game save fires; first real saveGame overwrites it.
  const submitName = useCallback(() => {
    const state = stateRef.current;
    const flow = state.titleFlow ?? {};
    const slot = flow.nameTargetSlot ?? 0;
    // Playtest bug fix: snapshot the slot's freshness BEFORE
    // createProfileWithName flips it. The state machine only routes to
    // name_entry from an empty slot (pickSlot guards this), so in normal
    // flow this is always true — but this is the line of defense that
    // guarantees the intro cutscene only ever fires for a true fresh save,
    // never for a Continue or filled-slot pick.
    const isFreshSlot = !hasSaveInSlot(slot);
    const buf = (flow.nameBuffer ?? '').toUpperCase().trim();
    const name = buf.length === 0 ? `PLAYER ${slot + 1}` : buf;
    createProfileWithName(slot, name, buildEmptySaveData());
    state.currentSlot = slot;
    // Sprint 22.5 Item 1: a fresh profile has no save-derived flags to wait
    // on, but the engine gate is uniform across all entry paths into
    // 'playing' so flipping profileLoaded here keeps the contract consistent.
    state.player.profileLoaded = true;
    state.gamePhase = 'playing';
    state.titleFlow = undefined;
    setLastSlot(slot);
    // Cutscene: profile-setup completion on a fresh slot is the moment to
    // kick off the intro. stopMusic so the title loop dies immediately;
    // updateGame will dispatch the right loop track on the next frame after
    // the cutscene ends. Continue / filled-slot picks land in 'playing' via
    // pickSlot without ever hitting name entry, so they never reach here.
    if (isFreshSlot) {
      stopMusic();
      setCurrentCutscene('intro-cutscene.mp4');
    }
  }, []);

  // Reset to a fresh playable state in the CURRENT slot. Used by
  // gameover-screen "N: NEW GAME" — wipes the current slot's save and
  // starts over, keeping the same profile name (createProfileWithName
  // re-writes with empty SaveData).
  const resetCurrentSlotFresh = useCallback(() => {
    const state = stateRef.current;
    const slot = state.currentSlot;
    const profile = slot >= 0 ? loadProfile(slot) : null;
    const name = profile?.name ?? 'PLAYER';
    if (slot >= 0) {
      createProfileWithName(slot, name, buildEmptySaveData());
    }
    stateRef.current = createInitialState();
    stateRef.current.currentSlot = slot;
    // Sprint 22.5 Item 1: gameover → New Game lands here; flag the fresh
    // state as hydrated so engine systems (Jester etc.) can fire normally.
    stateRef.current.player.profileLoaded = true;
    stateRef.current.gamePhase = 'playing';
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      // Cutscene system: while a cutscene is on-screen, swallow every
      // keypress. No skip, no escape, no input bleed-through into the
      // (paused) game state underneath.
      if (currentCutsceneRef.current !== null) {
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key) || e.key === ' ') {
          e.preventDefault();
        }
        return;
      }

      keysRef.current.add(key);

      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase()) || e.key === ' ') {
        e.preventDefault();
      }

      if (!audioInitRef.current) {
        initAudio();
        audioInitRef.current = true;
      }

      const state = stateRef.current;
      const phase = state.gamePhase;

      // Sprint 19 Stream 2: any key on the title screen advances to slot picker.
      if (phase === 'title') {
        if (key === 'shift' || key === 'control' || key === 'alt' || key === 'meta') return;
        state.gamePhase = 'slot_picker';
        state.titleFlow = { highlightedSlot: getLastSlot(), pendingErase: null };
        return;
      }

      // Sprint 19 Stream 3: slot-picker keyboard.
      if (phase === 'slot_picker') {
        const flow = state.titleFlow ?? {};
        const hi = flow.highlightedSlot ?? 0;

        // Erase confirm prompt is open: only Y/N respond.
        if (flow.pendingErase !== null && flow.pendingErase !== undefined) {
          if (key === 'y') {
            deleteSlot(flow.pendingErase);
            state.titleFlow = { highlightedSlot: flow.pendingErase, pendingErase: null };
          } else if (key === 'n' || key === 'escape') {
            state.titleFlow = { ...flow, pendingErase: null };
          }
          return;
        }

        if (key === 'arrowup' || key === 'w') {
          state.titleFlow = { ...flow, highlightedSlot: (hi + NUM_SLOTS - 1) % NUM_SLOTS };
        } else if (key === 'arrowdown' || key === 's') {
          state.titleFlow = { ...flow, highlightedSlot: (hi + 1) % NUM_SLOTS };
        } else if (key === '1' || key === '2' || key === '3') {
          pickSlot(parseInt(key, 10) - 1);
        } else if (key === 'enter' || key === 'z') {
          pickSlot(hi);
        } else if (key === 'e' || key === 'delete' || key === 'backspace') {
          if (hasSaveInSlot(hi)) {
            state.titleFlow = { ...flow, pendingErase: hi };
          }
        }
        return;
      }

      // Sprint 19 Stream 4: name-entry keyboard.
      if (phase === 'name_entry') {
        const flow = state.titleFlow ?? {};
        const buf = flow.nameBuffer ?? '';
        if (key === 'enter') {
          submitName();
          return;
        }
        if (key === 'backspace') {
          state.titleFlow = { ...flow, nameBuffer: buf.slice(0, -1) };
          return;
        }
        if (key === 'escape') {
          // Back to slot picker without saving anything.
          state.gamePhase = 'slot_picker';
          state.titleFlow = { highlightedSlot: flow.nameTargetSlot ?? 0, pendingErase: null };
          return;
        }
        if (key.length === 1 && key >= 'a' && key <= 'z' && buf.length < 8) {
          state.titleFlow = { ...flow, nameBuffer: (buf + key).toUpperCase() };
          return;
        }
        return;
      }

      if (phase === 'win' && key === 'enter') {
        // After the win screen, drop back to title so the kid can pick
        // a slot fresh (or resume the same profile). Don't auto-clear
        // their save — they earned the triforce, the slot picker shows
        // their progress.
        state.gamePhase = 'title';
        state.titleFlow = undefined;
        return;
      }

      if (phase === 'gameover') {
        if (key === 'enter') {
          stateRef.current = respawnState(state);
        } else if (key === 'n') {
          resetCurrentSlotFresh();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    // On focus loss the browser fires keydown but never the matching keyup,
    // leaving the key "held" forever — the player drifts in that direction
    // until the same key is pressed and released again. Clear held keys when
    // the window blurs or the tab is hidden.
    const clearHeldKeys = () => keysRef.current.clear();
    const handleVisibility = () => { if (document.hidden) clearHeldKeys(); };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearHeldKeys);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearHeldKeys);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [pickSlot, submitName, resetCurrentSlotFresh]);

  // Preload all GIF sprites once on mount so they are decoded before first draw.
  useEffect(() => { preloadSprites(); }, []);

  // Sprint 21 Item 8: developer escape hatches. window.debugBlockMath
  // launches the Block Math Room directly (handy for testing layouts and
  // submission flows without dying to Jester first). window.debugSpawnJester
  // force-spawns Jester at the current screen so combat tuning doesn't
  // wait on the 5-min cooldown / D2-clear gate. Both no-op if the game
  // isn't in the 'playing' phase.
  useEffect(() => {
    type DbgWin = {
      debugBlockMath?: (target?: 6 | 7 | 8) => void;
      debugSpawnJester?: () => void;
      debugTeleportTo?: (screenX: number, screenY: number, col?: number, row?: number) => void;
      debugShowCollision?: (on?: boolean) => void;
    };
    const w = window as unknown as DbgWin;
    w.debugBlockMath = (target?: 6 | 7 | 8) => {
      const state = stateRef.current;
      if (state.gamePhase !== 'playing') {
        console.warn('debugBlockMath: not in playing phase');
        return;
      }
      launchBlockMathRoom(state, target, {
        screen: { x: state.currentScreen.x, y: state.currentScreen.y },
        pos: { x: state.player.pos.x, y: state.player.pos.y },
        entryDir: state.lastScreenEntryDir ?? null,
      });
    };
    w.debugSpawnJester = () => {
      const state = stateRef.current;
      if (state.gamePhase !== 'playing') {
        console.warn('debugSpawnJester: not in playing phase');
        return;
      }
      // Bypass spawn timers + the D2-clear gate.
      state.jesterRespawnAt = 0;
      state.jesterSpawnDeadline = 0;
      if (!state.player.triforcePieces[1]) {
        state.player.triforcePieces[1] = true;
      }
      const room = state.rooms.get(`${state.currentScreen.x},${state.currentScreen.y}`);
      if (!room) return;
      const screenW = 16 * 16;
      const px = state.player.pos.x;
      const py = state.player.pos.y;
      const sx = px < screenW / 2 ? screenW - 16 : 16;
      const sy = py < (11 * 16) / 2 ? (11 * 16) - 32 : 16;
      state.jester = {
        pos: { x: sx, y: sy },
        width: 32, height: 32,
        direction: 'down',
        health: 7,
        screenX: state.currentScreen.x,
        screenY: state.currentScreen.y,
        path: null, pathRecomputeAt: 0, knockback: null,
      };
      startJesterPlaylist();
    };
    // Hotfix-4: debugTeleportTo(x, y[, col, row]) warps to any overworld /
    // dungeon screen so the user can verify entrance reachability without
    // walking the whole map. Defaults to col 7 row 5 if not specified.
    w.debugTeleportTo = (screenX: number, screenY: number, col = 7, row = 5) => {
      const state = stateRef.current;
      if (state.gamePhase !== 'playing') {
        console.warn('debugTeleportTo: not in playing phase');
        return;
      }
      state.currentScreen = { x: screenX, y: screenY };
      state.player.pos.x = col * 16;
      state.player.pos.y = row * 16;
      state.projectiles = [];
      state.bombs = [];
      state.boomerang = null;
      console.info(`debugTeleportTo: warped to (${screenX}, ${screenY}) at col=${col} row=${row}`);
    };
    // Sprint 22 Item 2: debugShowCollision(on?) toggles a red overlay on
    // every solid tile. Lets the user audit collision-vs-canon-PNG drift
    // (the PNG is purely visual, so the kid sometimes sees an open path
    // visually but hits an invisible wall, or vice-versa). Implementation
    // is a renderer flag — see renderer.ts:DEBUG_SHOW_COLLISION.
    w.debugShowCollision = (on?: boolean) => {
      const next = on === undefined ? !((window as unknown as { __debugShowCollision?: boolean }).__debugShowCollision) : on;
      (window as unknown as { __debugShowCollision: boolean }).__debugShowCollision = next;
      console.info(`debugShowCollision: ${next ? 'on' : 'off'}`);
    };
    return () => {
      delete w.debugBlockMath;
      delete w.debugSpawnJester;
      delete w.debugTeleportTo;
      delete w.debugShowCollision;
    };
  }, []);

  // Sprint 19 Stream 7: one-shot migration of any pre-Sprint-19 single-key
  // save into slot 0 as "PLAYER 1". Idempotent — only fires when the
  // legacy key exists AND loq_slot_0 is empty. On malformed legacy data
  // it logs and bails (does NOT crash the title screen).
  useEffect(() => { migrateLegacySaveIfNeeded(); }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastTime = 0;
    const FPS = 60;
    const frameTime = 1000 / FPS;

    const gameLoop = (timestamp: number) => {
      const delta = timestamp - lastTime;
      if (delta >= frameTime) {
        lastTime = timestamp - (delta % frameTime);
        // Cutscene system: pause game ticks AND skip input processing while
        // a cutscene is on-screen. The overlay covers the canvas so the
        // stale frame underneath is invisible. Reading from the ref (not
        // the React state) keeps this loop free of dep-array re-binds.
        if (currentCutsceneRef.current === null) {
          updateGame(stateRef.current, keysRef.current);
          render(ctx, stateRef.current);
          // Cutscene trigger system: any registered flag that flipped this
          // tick fires its cutscene. Re-baseline the snapshot whenever the
          // kid is NOT in 'playing' so Continue (which hydrates already-
          // owned flags) doesn't fire the whole library at once.
          const s = stateRef.current;
          if (s.gamePhase === 'playing') {
            const trigger = detectCutsceneTrigger(s, cutsceneFlagsRef.current);
            if (trigger !== null) {
              stopMusic();
              setCurrentCutscene(trigger);
            }
          } else {
            cutsceneFlagsRef.current = snapshotFlags(s);
          }
        }
        // SPRINT 27-PRE: debug coords overlay (REMOVE BEFORE MERGE TO MAIN)
        {
          const s = stateRef.current;
          const sx = s.currentScreen.x;
          const sy = s.currentScreen.y;
          const tcol = Math.floor(s.player.pos.x / 16);
          const trow = Math.floor(s.player.pos.y / 16);
          setDebugCoords(prev =>
            prev.sx === sx && prev.sy === sy && prev.tcol === tcol && prev.trow === trow
              ? prev
              : { sx, sy, tcol, trow },
          );
        }
        // END SPRINT 27-PRE
      }
      rafRef.current = requestAnimationFrame(gameLoop);
    };

    rafRef.current = requestAnimationFrame(gameLoop);
    return () => {
      cancelAnimationFrame(rafRef.current);
      stopMusic();
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      {currentCutscene !== null && (
        <Cutscene
          src={currentCutscene}
          onComplete={() => {
            // stopMusic so any track that was playing (title loop,
            // overworld, dungeon...) doesn't bleed in at the end of the
            // cutscene; the engine's per-frame startMusic dispatch picks
            // the right loop on the next tick.
            stopMusic();
            setCurrentCutscene(null);
          }}
        />
      )}
      {/* SPRINT 27-PRE: debug coords overlay (REMOVE BEFORE MERGE TO MAIN) */}
      <div
        style={{
          position: 'fixed',
          top: 8,
          right: 8,
          zIndex: 9999,
          padding: '6px 10px',
          background: 'rgba(255, 255, 255, 0.95)',
          color: '#000',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          fontSize: 13,
          lineHeight: 1.4,
          borderRadius: 4,
          border: '1px solid rgba(0, 0, 0, 0.25)',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)',
          whiteSpace: 'pre',
          userSelect: 'text',
          pointerEvents: 'auto',
        }}
      >
        {`SCREEN (${debugCoords.sx}, ${debugCoords.sy})\nTILE (${debugCoords.tcol}, ${debugCoords.trow})`}
      </div>
      {/* END SPRINT 27-PRE */}
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="border-2 border-border"
        style={{
          width: CANVAS_WIDTH * SCALE,
          height: CANVAS_HEIGHT * SCALE,
          imageRendering: 'pixelated',
        }}
      />

      <div className="w-full max-w-[820px] rounded border border-border bg-card/70 p-3 text-xs text-foreground shadow-sm">
        <div className="mb-2 font-mono text-sm">Controls</div>
        <div className="grid grid-cols-2 gap-2 font-mono sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded border border-border bg-background/80 px-2 py-1">Move: Arrow Keys</div>
          <div className="rounded border border-border bg-background/80 px-2 py-1">Sword: Space</div>
          <div className="rounded border border-border bg-background/80 px-2 py-1">Boomerang: L.Shift</div>
          <div className="rounded border border-border bg-background/80 px-2 py-1">Bomb: L.Ctrl</div>
          <div className="rounded border border-border bg-background/80 px-2 py-1">Buy/Talk: Z or Enter</div>
          <div className="rounded border border-border bg-background/80 px-2 py-1">Start: Enter</div>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <button
          onClick={() => {
            if (!audioInitRef.current) { initAudio(); audioInitRef.current = true; }
            setMusicOn(toggleMusic());
          }}
          className="px-3 py-1 text-xs font-mono border border-border rounded bg-background text-foreground hover:bg-accent transition-colors"
        >
          🎵 Music: {musicOn ? 'ON' : 'OFF'}
        </button>
        <button
          onClick={() => {
            if (!audioInitRef.current) { initAudio(); audioInitRef.current = true; }
            setSfxOn(toggleSfx());
          }}
          className="px-3 py-1 text-xs font-mono border border-border rounded bg-background text-foreground hover:bg-accent transition-colors"
        >
          🔊 SFX: {sfxOn ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}
