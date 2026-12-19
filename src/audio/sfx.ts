import * as dsp from './dsp';

/**
 * Sound manager for the workstation.
 *
 * - The mouse and keyboard play recordings (public/sfx, see README for credits),
 *   fetched at load and decoded once audio starts.
 * - Every other sound is synthesized (see dsp.ts) into a few random variants while the
 *   page is idle, so the first click never waits and no two clicks are identical.
 *   The recorded ones are synthesized too, as a fallback until they decode.
 * - The AudioContext is created on the first user gesture (autoplay rules).
 * - Physical sounds come from where they are on the desk (the mouse is to the
 *   right, the tower in the middle); system sounds go through a small room
 *   reverb, as if from desk speakers.
 * - Master volume and mute are persisted.
 */

export type SfxName =
  | 'mouseDown' | 'mouseUp'
  | 'key' | 'keyUp' | 'space' | 'spaceUp' | 'enter' | 'enterUp' | 'back' | 'backUp'
  | 'switchDown' | 'switchUp' | 'hddTick' | 'hddHum' | 'fan' | 'floppy' | 'beep'
  | 'degauss' | 'relay' | 'crtOff'
  | 'chimeUp' | 'chimeDown' | 'error' | 'ding'
  | 'laser' | 'explosion' | 'hit' | 'powerUp' | 'hurt';

interface Spec {
  make: (r: dsp.Rand) => Float32Array;
  variants?: number;
  /** stereo position on the desk, -1 (left) … 1 (right) */
  pan?: number;
  /** send to the room reverb, 0 … 1 */
  room?: number;
  /** generate early: these are needed the moment the power button is pressed */
  early?: boolean;
  /** recordings in public/sfx, played in place of `make` once decoded */
  files?: string[];
  /** playback rate for `files`: a release is the press recording played a little faster */
  rate?: number;
}

// a mouse microswitch, and an IBM Model M (1986): eight ordinary keys and three
// stabilized ones (space, Enter, Backspace, Shift)
const MOUSE = ['mouse-click.wav'];
const KEYS = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `key-${i}.wav`);
const WIDE = [1, 2, 3].map((i) => `key-wide-${i}.wav`);

const SPECS: Record<SfxName, Spec> = {
  mouseDown:  { make: (r) => dsp.mouseClick(r), variants: 6, pan: 0.35, files: MOUSE },
  mouseUp:    { make: (r) => dsp.mouseClick(r, true), variants: 6, pan: 0.35, files: MOUSE, rate: 1.12 },
  key:        { make: (r) => dsp.keyClick(r, 'key'), variants: 8, files: KEYS },
  keyUp:      { make: (r) => dsp.keyClick(r, 'key', true), variants: 6, files: KEYS, rate: 1.1 },
  space:      { make: (r) => dsp.keyClick(r, 'space'), variants: 3, files: WIDE, rate: 0.94 },
  spaceUp:    { make: (r) => dsp.keyClick(r, 'space', true), variants: 2, files: WIDE, rate: 1.04 },
  enter:      { make: (r) => dsp.keyClick(r, 'enter'), variants: 3, pan: 0.1, files: WIDE },
  enterUp:    { make: (r) => dsp.keyClick(r, 'enter', true), variants: 2, pan: 0.1, files: WIDE, rate: 1.1 },
  back:       { make: (r) => dsp.keyClick(r, 'back'), variants: 3, pan: 0.1, files: WIDE, rate: 1.04 },
  backUp:     { make: (r) => dsp.keyClick(r, 'back', true), variants: 2, pan: 0.1, files: WIDE, rate: 1.14 },
  switchDown: { make: (r) => dsp.powerSwitch(r), variants: 2, pan: 0.15, early: true },
  switchUp:   { make: (r) => dsp.powerSwitch(r, true), variants: 2, pan: 0.15, early: true },
  hddTick:    { make: (r) => dsp.hddTick(r), variants: 10, pan: 0.05, early: true },
  hddHum:     { make: (r) => dsp.hddHum(r), variants: 1, pan: 0.05, early: true },
  fan:        { make: (r) => dsp.fanLoop(r), variants: 1, pan: 0.05, early: true },
  floppy:     { make: (r) => dsp.floppySeek(r), variants: 1, pan: -0.05 },
  beep:       { make: () => dsp.pcBeep(), variants: 1 },
  degauss:    { make: (r) => dsp.degauss(r), variants: 1, early: true },
  relay:      { make: (r) => dsp.relayClick(r), variants: 2 },
  crtOff:     { make: (r) => dsp.crtOff(r), variants: 1 },
  chimeUp:    { make: () => dsp.chimeStartup(), variants: 1, room: 0.28 },
  chimeDown:  { make: () => dsp.chimeShutdown(), variants: 1, room: 0.28 },
  error:      { make: () => dsp.errorTone(), variants: 1, room: 0.25 },
  ding:       { make: () => dsp.dingTone(), variants: 1, room: 0.25 },
  laser:      { make: (r) => dsp.laser(r), variants: 4, room: 0.12 },
  explosion:  { make: (r) => dsp.explosion(r), variants: 3, room: 0.12 },
  hit:        { make: (r) => dsp.hit(r), variants: 3, room: 0.1 },
  powerUp:    { make: () => dsp.powerUp(), variants: 1, room: 0.12 },
  hurt:       { make: () => dsp.hurt(), variants: 1, room: 0.12 },
};

const NAMES = Object.keys(SPECS) as SfxName[];
const KEY_VOLUME = 'ae98.volume';
const KEY_MUTED = 'ae98.muted';

export interface PlayOpts { volume?: number; rate?: number; delay?: number; pan?: number }
interface Loop { src: AudioBufferSourceNode; gain: GainNode }

class SfxManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private room: ConvolverNode | null = null;
  private raw = new Map<SfxName, Float32Array[]>();
  private buffers = new Map<SfxName, AudioBuffer[]>();
  private loops = new Map<SfxName, Loop>();
  private fetched = new Map<string, Promise<ArrayBuffer | null>>();
  private decoded = new Map<string, AudioBuffer>();
  private seed = 1;
  muted: boolean;
  volume: number;

  constructor() {
    this.muted = this.read(KEY_MUTED) === '1';
    const v = Number(this.read(KEY_VOLUME));
    this.volume = Number.isFinite(v) && this.read(KEY_VOLUME) !== null ? Math.min(1, Math.max(0, v)) : 0.8;
  }

  private read(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  /** Fetch the recordings and synthesize everything in idle time after the page loads. */
  warm(): void {
    if (typeof window === 'undefined') return;
    this.fetchFiles();
    const queue = [...NAMES.filter((k) => SPECS[k].early), ...NAMES.filter((k) => !SPECS[k].early)];
    const idle = (cb: () => void) =>
      typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 30);
    const step = () => {
      const name = queue.shift();
      if (!name) return;
      this.generate(name);
      idle(step);
    };
    idle(step);
  }

  private generate(name: SfxName): Float32Array[] {
    let v = this.raw.get(name);
    if (!v) {
      const spec = SPECS[name];
      v = Array.from({ length: spec.variants ?? 1 }, () => spec.make(dsp.rng(this.seed++ * 7919)));
      this.raw.set(name, v);
    }
    return v;
  }

  private fetchFiles(): void {
    for (const f of new Set(NAMES.flatMap((k) => SPECS[k].files ?? []))) {
      if (this.fetched.has(f)) continue;
      this.fetched.set(f, fetch(`${import.meta.env.BASE_URL}sfx/${f}`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .catch(() => null));
    }
  }

  /** Decode the recordings into the new context; until one is ready its synthesized sound plays. */
  private decodeFiles(ctx: AudioContext): void {
    this.fetchFiles();
    for (const [f, req] of this.fetched) {
      void req
        .then((data) => (data ? ctx.decodeAudioData(data) : null))
        .then((buf) => { if (buf) this.decoded.set(f, buf); })
        .catch(() => { /* keep the synthesized sound */ });
    }
  }

  /** Must be called from a user gesture the first time. */
  init(): void {
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume(); return; }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(ctx.destination);
    this.room = ctx.createConvolver();
    this.room.buffer = this.roomImpulse(ctx);
    this.room.connect(this.master);
    this.decodeFiles(ctx);
    void ctx.resume();
  }

  get running(): boolean { return this.ctx?.state === 'running'; }

  /** A small room: decaying stereo noise, darker as it fades. */
  private roomImpulse(ctx: AudioContext): AudioBuffer {
    const len = Math.round(ctx.sampleRate * 1.1);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    const r = dsp.rng(99);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let y = 0;
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        y += (0.6 - 0.5 * Math.min(1, t / 0.8)) * (r() * 2 - 1 - y);
        d[i] = y * Math.exp(-t / 0.22) * (i < 40 ? i / 40 : 1);
      }
    }
    return buf;
  }

  private variants(name: SfxName): AudioBuffer[] {
    const ctx = this.ctx!;
    let list = this.buffers.get(name);
    if (!list) {
      list = this.generate(name).map((data) => {
        const b = ctx.createBuffer(1, data.length, dsp.SR);
        b.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
        return b;
      });
      this.buffers.set(name, list);
    }
    return list;
  }

  private route(name: SfxName, src: AudioNode, volume: number, pan?: number): GainNode {
    const ctx = this.ctx!, spec = SPECS[name];
    const gain = ctx.createGain();
    gain.gain.value = volume;
    let node: AudioNode = src.connect(gain);
    const p = pan ?? spec.pan ?? 0;
    if (p !== 0 && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = p;
      node = node.connect(panner);
    }
    node.connect(this.master!);
    if (spec.room && this.room) {
      const send = ctx.createGain();
      send.gain.value = spec.room;
      node.connect(send).connect(this.room);
    }
    return gain;
  }

  play(name: SfxName, opts: PlayOpts = {}): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || ctx.state === 'closed') return;
    const spec = SPECS[name];
    const recorded = (spec.files ?? []).flatMap((f) => this.decoded.get(f) ?? []);
    const list = recorded.length ? recorded : this.variants(name);
    const src = ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    // recordings: no two strokes land with quite the same force
    const [rate, force] = recorded.length ? [spec.rate ?? 1, 0.85 + Math.random() * 0.25] : [1, 1];
    src.playbackRate.value = (opts.rate ?? 1) * rate * (1 + (Math.random() - 0.5) * 0.04);
    this.route(name, src, (opts.volume ?? 1) * force, opts.pan);
    src.start(ctx.currentTime + (opts.delay ?? 0));
  }

  /** Disk activity: irregular bursts of head seeks for `seconds`. */
  seek(seconds: number, intensity = 1, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    let t = delay;
    while (t < delay + seconds) {
      this.play('hddTick', { volume: (0.1 + Math.random() * 0.16) * intensity, rate: 0.9 + Math.random() * 0.2, delay: t });
      t += Math.random() < 0.18 ? 0.06 + Math.random() * 0.16 : 0.012 + Math.random() * 0.05 / intensity;
    }
  }

  /** Start a seamless loop, optionally spinning up from a lower playback rate (fans, spindle). */
  loop(name: SfxName, opts: { volume: number; fadeMs?: number; fromRate?: number; rampMs?: number }): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.loops.has(name)) return;
    const src = ctx.createBufferSource();
    src.buffer = this.variants(name)[0];
    src.loop = true;
    const now = ctx.currentTime;
    if (opts.fromRate !== undefined) {
      src.playbackRate.setValueAtTime(opts.fromRate, now);
      src.playbackRate.setTargetAtTime(1, now, (opts.rampMs ?? 2000) / 3000);
    }
    const gain = this.route(name, src, 0);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(opts.volume, now + (opts.fadeMs ?? 800) / 1000);
    src.start();
    this.loops.set(name, { src, gain });
  }

  /** Stop a loop, optionally spinning it down. */
  stopLoop(name: SfxName, opts: { fadeMs?: number; toRate?: number } = {}): void {
    const ctx = this.ctx, entry = this.loops.get(name);
    if (!ctx || !entry) return;
    const now = ctx.currentTime, fade = (opts.fadeMs ?? 600) / 1000;
    entry.gain.gain.cancelScheduledValues(now);
    entry.gain.gain.setValueAtTime(Math.max(entry.gain.gain.value, 0.0001), now);
    entry.gain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
    if (opts.toRate !== undefined) {
      entry.src.playbackRate.cancelScheduledValues(now);
      entry.src.playbackRate.setTargetAtTime(opts.toRate, now, fade / 3);
    }
    entry.src.stop(now + fade + 0.05);
    this.loops.delete(name);
  }

  isLooping(name: SfxName): boolean { return this.loops.has(name); }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try { localStorage.setItem(KEY_MUTED, muted ? '1' : '0'); } catch { /* private mode */ }
    this.applyGain();
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    try { localStorage.setItem(KEY_VOLUME, String(this.volume)); } catch { /* private mode */ }
    this.applyGain();
  }

  private applyGain(): void {
    if (!this.master || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(this.muted ? 0 : this.volume, now + 0.08);
  }
}

export const sfx = new SfxManager();

/** Map a KeyboardEvent to the key sound family. */
export function keySound(key: string): 'key' | 'space' | 'enter' | 'back' {
  if (key === ' ') return 'space';
  if (key === 'Enter') return 'enter';
  if (key === 'Backspace' || key === 'Shift' || key === 'Tab' || key === 'CapsLock') return 'back';
  return 'key';
}
