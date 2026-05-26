// Retro 8-bit audio engine using Web Audio API
// Procedural SFX + MP3 music tracks for dungeon

let ctx: AudioContext | null = null;
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let currentMusic: { stop: () => void } | null = null;
// Sprint 19 Stream 9: legacy per-track Audio handles (dungeonAudio, bossAudio,
// overworldAudio) collapsed into a single trackAudio used by the new
// startMusic dispatch. Declared near the music section.
let musicEnabled = true;
let sfxEnabled = true;

function getCtx(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.15;
    musicGain.connect(ctx.destination);
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.25;
    sfxGain.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function playTone(freq: number, duration: number, type: OscillatorType, dest: GainNode, startTime: number, volume = 1) {
  const c = getCtx();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(volume, startTime);
  g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.connect(g);
  g.connect(dest);
  osc.start(startTime);
  osc.stop(startTime + duration);
}

// --- Sound Effects ---

export function playSwordSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  // Quick ascending sweep
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(200, t);
  osc.frequency.linearRampToValueAtTime(800, t + 0.05);
  osc.frequency.linearRampToValueAtTime(400, t + 0.1);
  g.gain.setValueAtTime(0.2, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(g);
  g.connect(sfxGain!);
  osc.start(t);
  osc.stop(t + 0.12);
}

export function playHitSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(300, t);
  osc.frequency.linearRampToValueAtTime(100, t + 0.15);
  g.gain.setValueAtTime(0.2, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  osc.connect(g);
  g.connect(sfxGain!);
  osc.start(t);
  osc.stop(t + 0.15);
}

/** Sprint 5 Item 8: short, crisp "plink" when the upgraded shield deflects
 *  a low-level projectile. High-pitched, ~100 ms, triangle wave for clarity. */
export function playShieldPlinkSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1800, t);
  osc.frequency.exponentialRampToValueAtTime(900, t + 0.09);
  g.gain.setValueAtTime(0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  osc.connect(g);
  g.connect(sfxGain!);
  osc.start(t);
  osc.stop(t + 0.1);
}

export function playEnemyDieSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  // Descending noise burst
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(500, t);
  osc.frequency.linearRampToValueAtTime(80, t + 0.2);
  g.gain.setValueAtTime(0.15, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(g);
  g.connect(sfxGain!);
  osc.start(t);
  osc.stop(t + 0.25);
}

export function playItemSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  // Cheerful ascending arpeggio
  playTone(523, 0.08, 'square', sfxGain!, t, 0.2);
  playTone(659, 0.08, 'square', sfxGain!, t + 0.06, 0.2);
  playTone(784, 0.12, 'square', sfxGain!, t + 0.12, 0.2);
}

export function playRupeeSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  playTone(987, 0.06, 'square', sfxGain!, t, 0.15);
  playTone(1318, 0.1, 'square', sfxGain!, t + 0.06, 0.15);
}

export function playHeartSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  playTone(440, 0.1, 'square', sfxGain!, t, 0.15);
  playTone(554, 0.1, 'square', sfxGain!, t + 0.08, 0.15);
  playTone(659, 0.15, 'square', sfxGain!, t + 0.16, 0.15);
}

export function playKeySfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  playTone(880, 0.08, 'triangle', sfxGain!, t, 0.2);
  playTone(1109, 0.08, 'triangle', sfxGain!, t + 0.08, 0.2);
  playTone(1318, 0.08, 'triangle', sfxGain!, t + 0.16, 0.2);
  playTone(1760, 0.2, 'triangle', sfxGain!, t + 0.24, 0.2);
}

export function playDamageSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(440, t);
  osc.frequency.linearRampToValueAtTime(110, t + 0.2);
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(g);
  g.connect(sfxGain!);
  osc.start(t);
  osc.stop(t + 0.25);
  // Second voice
  const osc2 = c.createOscillator();
  const g2 = c.createGain();
  osc2.type = 'square';
  osc2.frequency.setValueAtTime(220, t + 0.05);
  osc2.frequency.linearRampToValueAtTime(55, t + 0.3);
  g2.gain.setValueAtTime(0.15, t + 0.05);
  g2.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  osc2.connect(g2);
  g2.connect(sfxGain!);
  osc2.start(t + 0.05);
  osc2.stop(t + 0.3);
}

export function playGameOverSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  // Sad descending phrase
  playTone(392, 0.3, 'square', sfxGain!, t, 0.2);
  playTone(349, 0.3, 'square', sfxGain!, t + 0.3, 0.2);
  playTone(330, 0.3, 'square', sfxGain!, t + 0.6, 0.2);
  playTone(262, 0.6, 'square', sfxGain!, t + 0.9, 0.2);
}

export function playTriforceSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  // Triumphant ascending fanfare
  playTone(523, 0.15, 'square', sfxGain!, t, 0.2);
  playTone(659, 0.15, 'square', sfxGain!, t + 0.15, 0.2);
  playTone(784, 0.15, 'square', sfxGain!, t + 0.3, 0.2);
  playTone(1047, 0.4, 'square', sfxGain!, t + 0.45, 0.2);
  // Harmony
  playTone(659, 0.15, 'triangle', sfxGain!, t + 0.15, 0.1);
  playTone(784, 0.15, 'triangle', sfxGain!, t + 0.3, 0.1);
  playTone(1047, 0.15, 'triangle', sfxGain!, t + 0.45, 0.1);
  playTone(1319, 0.4, 'triangle', sfxGain!, t + 0.6, 0.1);
}

export function playScreenTransitionSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(200, t);
  osc.frequency.linearRampToValueAtTime(600, t + 0.1);
  g.gain.setValueAtTime(0.1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  osc.connect(g);
  g.connect(sfxGain!);
  osc.start(t);
  osc.stop(t + 0.15);
}

export function playBombPlaceSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  // Short fuse sizzle
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(800, t);
  osc.frequency.linearRampToValueAtTime(400, t + 0.15);
  g.gain.setValueAtTime(0.1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  osc.connect(g);
  g.connect(sfxGain!);
  osc.start(t);
  osc.stop(t + 0.15);
}

export function playBombExplodeSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  // Deep boom
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(100, t);
  osc.frequency.exponentialRampToValueAtTime(30, t + 0.3);
  g.gain.setValueAtTime(0.35, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  osc.connect(g);
  g.connect(sfxGain!);
  osc.start(t);
  osc.stop(t + 0.35);
  // Noise burst
  const osc2 = c.createOscillator();
  const g2 = c.createGain();
  osc2.type = 'sawtooth';
  osc2.frequency.setValueAtTime(300, t);
  osc2.frequency.linearRampToValueAtTime(50, t + 0.25);
  g2.gain.setValueAtTime(0.2, t);
  g2.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  osc2.connect(g2);
  g2.connect(sfxGain!);
  osc2.start(t);
  osc2.stop(t + 0.3);
}

export function playBoomerangSfx() {
  if (!sfxEnabled) return;
  const c = getCtx();
  const t = c.currentTime;
  // Whooshing spinning sound
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(600, t);
  osc.frequency.linearRampToValueAtTime(900, t + 0.05);
  osc.frequency.linearRampToValueAtTime(500, t + 0.1);
  osc.frequency.linearRampToValueAtTime(800, t + 0.15);
  g.gain.setValueAtTime(0.15, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  osc.connect(g);
  g.connect(sfxGain!);
  osc.start(t);
  osc.stop(t + 0.2);
}

// --- Music ---
// Sprint 19 Stream 9: canon NES Zelda music. The 7 tracks downloaded by
// Sprint 18 Stream 13 live in public/audio/ (copied from reference/audio/
// at the top of Stream 9). Music continues across save/load — startMusic
// is a no-op when the requested track is already playing.

// Single global music volume so kid-friendly tuning is one constant, not
// scattered per-track. 0.5 = half-volume; the title theme + game-over
// theme are loud at 100% on the source rip, so this keeps everything
// comfortably under the SFX volume.
//
// Sprint 23c Item 4 audit: every Audio() and trackAudio.volume setter in
// this module reads from this exact constant — there is no per-screen
// override path. If you observe perceived loudness varying between
// screens, the cause is the source-file mastering (each .mp3 was rendered
// at a different loudness) and should be fixed by re-mastering the audio
// asset, NOT by adding screen-specific volume curves here.
const MUSIC_VOLUME = 0.5;
export const MASTER_VOLUME = MUSIC_VOLUME; // Sprint 23c Item 4: public alias.

const TRACK_FILES: Record<Exclude<MusicTrack, 'none'>, string> = {
  title:    '/audio/title_theme.mp3',
  overworld:'/audio/overworld_theme.mp3',
  dungeon:  '/audio/dungeon_theme.mp3',
  boss:     '/audio/boss_theme.mp3',
  gameover: '/audio/game_over.mp3',
};

// Sprint 19 Stream 9: 'title' for the title-screen + slot-picker + name-entry
// flow; 'gameover' for the game-over screen; 'overworld' / 'dungeon' / 'boss'
// kept for parity with engine.ts dispatch.
export type MusicTrack = 'title' | 'overworld' | 'dungeon' | 'boss' | 'gameover' | 'none';
let currentTrack: MusicTrack = 'none';
let trackAudio: HTMLAudioElement | null = null;

export function startMusic(track: MusicTrack) {
  // Sprint 21 Item 7: while the jester playlist owns the music channel,
  // the per-screen music dispatch is a no-op. stopJesterPlaylist hands
  // control back; the next startMusic call from the engine restarts the
  // appropriate track.
  if (jesterActive) return;
  if (track === currentTrack) return;
  stopMusic();
  currentTrack = track;
  if (track === 'none') return;

  const file = TRACK_FILES[track];
  if (!trackAudio) {
    trackAudio = new Audio(file);
  } else {
    trackAudio.src = file;
  }
  trackAudio.loop = true;
  trackAudio.volume = musicEnabled ? MUSIC_VOLUME : 0;
  trackAudio.currentTime = 0;
  trackAudio.play().catch(() => {});
  currentMusic = {
    stop: () => {
      if (trackAudio) {
        trackAudio.pause();
        trackAudio.currentTime = 0;
      }
    }
  };
}

export function stopMusic() {
  if (currentMusic) {
    currentMusic.stop();
    currentMusic = null;
  }
  currentTrack = 'none';
}

// Sprint 19 Stream 9: one-shot fanfare tracks. Distinct from startMusic
// because they (a) don't loop, (b) don't replace currentTrack on the
// caller's behalf — the caller is responsible for starting the next
// loop when they want. Used by the triforce-pickup flow (engine.ts) and
// the death sting (damagePlayer in engine.ts).
export function playFanfare(kind: 'triforce' | 'death') {
  if (!musicEnabled) return;
  const file = kind === 'triforce'
    ? '/audio/triforce_fanfare.mp3'
    : '/audio/death_music.mp3';
  // Stop the looping track so the fanfare isn't drowned out. The caller
  // restarts a loop (startMusic('overworld') / 'gameover') when ready.
  stopMusic();
  const a = new Audio(file);
  a.loop = false;
  a.volume = MUSIC_VOLUME;
  a.play().catch(() => {});
}

// ---------------------------------------------------------------------------
// Sprint 21 Item 7: Jester music playlist (sequence-then-loop).
// Three tracks (jester_theme_1/2/3.mp3) play in order 1 → 2 → 3 → 1 → 2 → 3
// while Jester is active. The playlist runs INDEPENDENTLY of the regular
// per-screen music dispatch — startMusic('overworld'/'dungeon'/'boss') is
// suppressed while the jester playlist is active so it doesn't get
// clobbered as the kid crosses screens. stopJesterPlaylist resumes whatever
// the regular dispatch wants on the next updateGame tick.
// ---------------------------------------------------------------------------
const JESTER_TRACKS = [
  '/audio/jester_theme_1.mp3',
  '/audio/jester_theme_2.mp3',
  '/audio/jester_theme_3.mp3',
];
let jesterAudio: HTMLAudioElement | null = null;
let jesterTrackIndex = 0;
let jesterActive = false;

export function isJesterPlaylistActive(): boolean {
  return jesterActive;
}

export function startJesterPlaylist(): void {
  if (jesterActive) return;
  jesterActive = true;
  // Stop the regular looping track so the jester theme isn't drowned out.
  // currentTrack stays as-is — when the playlist ends, we'll let the per-
  // screen dispatch re-pick whichever track applies.
  if (currentMusic) {
    currentMusic.stop();
    currentMusic = null;
  }
  currentTrack = 'none';
  jesterTrackIndex = 0;
  playJesterTrack();
}

function playJesterTrack(): void {
  if (!jesterActive) return;
  const file = JESTER_TRACKS[jesterTrackIndex];
  if (!jesterAudio) {
    jesterAudio = new Audio(file);
  } else {
    jesterAudio.src = file;
  }
  jesterAudio.loop = false;
  jesterAudio.volume = musicEnabled ? MUSIC_VOLUME : 0;
  jesterAudio.currentTime = 0;
  jesterAudio.onended = () => {
    if (!jesterActive) return;
    jesterTrackIndex = (jesterTrackIndex + 1) % JESTER_TRACKS.length;
    playJesterTrack();
  };
  jesterAudio.play().catch(() => {});
}

export function stopJesterPlaylist(): void {
  if (!jesterActive) return;
  jesterActive = false;
  if (jesterAudio) {
    jesterAudio.onended = null;
    jesterAudio.pause();
    jesterAudio.currentTime = 0;
  }
  jesterTrackIndex = 0;
}

export function initAudio() {
  getCtx();
}

export function toggleMusic(): boolean {
  musicEnabled = !musicEnabled;
  if (!musicEnabled) {
    stopMusic();
    if (jesterAudio) jesterAudio.volume = 0;
  } else {
    if (trackAudio) trackAudio.volume = MUSIC_VOLUME;
    if (jesterAudio) jesterAudio.volume = MUSIC_VOLUME;
  }
  return musicEnabled;
}

export function toggleSfx(): boolean {
  sfxEnabled = !sfxEnabled;
  // Sprint 19 Stream 10: keep the jsfxr-cue mute flag in sync with the
  // existing toggle. Done as a dynamic import so audio.ts doesn't take
  // a hard import on sfx.ts (which depends on the vendored jsfxr lib).
  void import('./sfx').then(m => m.setSfxEnabled(sfxEnabled));
  return sfxEnabled;
}

export function isMusicEnabled() { return musicEnabled; }
export function isSfxEnabled() { return sfxEnabled; }
