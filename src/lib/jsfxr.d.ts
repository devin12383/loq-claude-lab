// Sprint 19 Stream 10: lightweight TypeScript shim for the vendored
// jsfxr module. Acts as the ambient declaration TypeScript picks up
// alongside src/lib/jsfxr.js. We only declare the subset of the API the
// SFX generator uses.

export type WaveShape = 0 | 1 | 2 | 3; // SQUARE / SAWTOOTH / SINE / NOISE

export interface JSFXRParams {
  wave_type: WaveShape;
  p_env_attack: number;
  p_env_sustain: number;
  p_env_punch: number;
  p_env_decay: number;
  p_base_freq: number;
  p_freq_limit: number;
  p_freq_ramp: number;
  p_freq_dramp: number;
  p_vib_strength: number;
  p_vib_speed: number;
  p_arp_mod: number;
  p_arp_speed: number;
  p_duty: number;
  p_duty_ramp: number;
  p_repeat_speed: number;
  p_pha_offset: number;
  p_pha_ramp: number;
  p_lpf_freq: number;
  p_lpf_ramp: number;
  p_lpf_resonance: number;
  p_hpf_freq: number;
  p_hpf_ramp: number;
  sound_vol: number;
  sample_rate: number;
  sample_size: number;

  pickupCoin(): void;
  laserShoot(): void;
  explosion(): void;
  powerUp(): void;
  hitHurt(): void;
  jump(): void;
  blipSelect(): void;
  synth(): void;
  tone(): void;
  click(): void;
  random(): void;
  mutate(): void;
}

export interface JSFXRWave {
  buffer: Float32Array;
  header: { sampleRate: number; bitsPerSample: number };
  dataURI: string;
}

export interface JSFXR {
  Params: new () => JSFXRParams;
  SoundEffect: new (params: JSFXRParams) => { generate(): JSFXRWave };
  waveforms: { SQUARE: 0; SAWTOOTH: 1; SINE: 2; NOISE: 3 };
}

declare const jsfxr: JSFXR;
export default jsfxr;
