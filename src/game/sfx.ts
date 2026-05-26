// Sprint 19 Stream 10: chiptune SFX cues for new Sprint 18 mechanics.
// Generates each cue via the vendored jsfxr (src/lib/jsfxr.js) at module
// load, caches the AudioBuffer, and replays from the cached buffer
// forever. No runtime allocation per cue.
//
// Per docs/SFX_PLAN.md, this module covers the cues mapped to NEW
// mechanics — it does NOT replace any of the existing procedural SFX
// in audio.ts (sword swing, regular rupee, heart, key, etc.). The
// trigger points wire each new cue from engine.ts.
//
// Volume: SFX_VOLUME = 0.6 (slightly louder than music's 0.5 so cues
// read clearly).

import jsfxr from '../lib/jsfxr.js';
import type { JSFXRParams } from '../lib/jsfxr.js';

const SFX_VOLUME = 0.6;

// Lazy AudioContext — shares the same context the rest of the app uses
// (audio.ts has its own; we avoid touching that one and instead make
// our own when first needed). Mobile browsers require a user gesture
// before AudioContext can produce sound; the existing initAudio() call
// in GameCanvas already unlocks audio on the first keypress.
let actx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!actx) {
    try {
      actx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}

// Sprint 19 Stream 10: each preset entry seeds a jsfxr Params from a
// preset method, then applies a small set of tuning tweaks the SFX_PLAN
// documented (frequency / decay / waveform).

interface PresetCue {
  /** Seeds + tweaks a jsfxr Params object before generation. */
  configure: (p: JSFXRParams) => void;
}

const PRESETS: Record<string, PresetCue> = {
  // Bombing the right hidden block — bright "ka-pow + reveal" sting.
  // jsfxr explosion preset, then nudged toward a brighter, shorter peak
  // so it reads as success rather than a regular bomb.
  bombSecret: {
    configure: (p) => {
      p.explosion();
      p.p_base_freq = 0.45;
      p.p_env_sustain = 0.20;
      p.p_env_punch = 0.55;
      p.p_env_decay = 0.30;
      p.sound_vol = 0.5;
    },
  },
  // Bombing the wrong block — dull thud / fizzle. Same explosion preset
  // but quieter, lower freq, no punch.
  bombDud: {
    configure: (p) => {
      p.explosion();
      p.p_base_freq = 0.10;
      p.p_env_sustain = 0.10;
      p.p_env_punch = 0.0;
      p.p_env_decay = 0.20;
      p.sound_vol = 0.3;
    },
  },
  // Completing a push-block puzzle — bright 4-note ascending sting.
  // jsfxr powerUp preset gives the canonical NES-style ascending
  // chime; the tweaks pull it toward a kid-friendly major scale feel.
  puzzleSolved: {
    configure: (p) => {
      p.powerUp();
      p.p_base_freq = 0.40;
      p.p_env_attack = 0.0;
      p.p_env_sustain = 0.20;
      p.p_env_decay = 0.40;
      p.p_arp_mod = 0.55;
      p.p_arp_speed = 0.55;
      p.sound_vol = 0.5;
    },
  },
  // Arrow cooldown clearing — subtle rising chime at low volume so it
  // doesn't fight whatever else is happening on screen.
  arrowReady: {
    configure: (p) => {
      p.blipSelect();
      p.wave_type = 2; // SINE — softer than the default square
      p.p_base_freq = 0.55;
      p.p_freq_ramp = 0.15;
      p.p_env_sustain = 0.05;
      p.p_env_decay = 0.20;
      p.sound_vol = 0.30;
    },
  },
  // Red door unlock — distinct from the regular key.wav. Layered chime
  // with a longer tail to feel "important."
  redDoor: {
    configure: (p) => {
      p.powerUp();
      p.wave_type = 0; // SQUARE
      p.p_base_freq = 0.28;
      p.p_env_sustain = 0.30;
      p.p_env_decay = 0.50;
      p.p_arp_mod = 0.40;
      p.p_arp_speed = 0.45;
      p.sound_vol = 0.5;
    },
  },
};

// Cache: AudioBuffer per preset key, generated once on first play. If
// jsfxr fails (browser without AudioContext, etc.), we fall through to
// a no-op so the game still runs without audio.
const bufferCache = new Map<string, AudioBuffer>();
let sfxEnabled = true;

function buildBuffer(key: string): AudioBuffer | null {
  const ctx = getCtx();
  if (!ctx) return null;
  const preset = PRESETS[key];
  if (!preset) return null;
  try {
    const params = new jsfxr.Params();
    preset.configure(params);
    const wave = new jsfxr.SoundEffect(params).generate();
    const sampleRate = wave.header.sampleRate;
    const data = wave.buffer;
    const audioBuf = ctx.createBuffer(1, data.length, sampleRate);
    audioBuf.getChannelData(0).set(data);
    return audioBuf;
  } catch (e) {
    console.warn('SFX build failed for', key, e);
    return null;
  }
}

function playCue(key: string): void {
  if (!sfxEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  let buf = bufferCache.get(key);
  if (!buf) {
    const built = buildBuffer(key);
    if (!built) return;
    bufferCache.set(key, built);
    buf = built;
  }
  try {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = SFX_VOLUME;
    src.connect(gain).connect(ctx.destination);
    src.start();
  } catch {
    // ignore — keep gameplay running even if audio fails
  }
}

export function playBombSecretSfx() { playCue('bombSecret'); }
export function playBombDudSfx() { playCue('bombDud'); }
export function playPuzzleSolvedSfx() { playCue('puzzleSolved'); }
export function playArrowReadySfx() { playCue('arrowReady'); }
export function playRedDoorSfx() { playCue('redDoor'); }

// Mirror of audio.ts toggleSfx. Calls from the existing toggle button
// keep both legacy procedural SFX and the new jsfxr cues in sync.
export function setSfxEnabled(enabled: boolean) { sfxEnabled = enabled; }
export function isSfxEnabledStream10() { return sfxEnabled; }
