/**
 * Procedural sound synthesis for the workstation. No audio files.
 *
 * Mechanical sounds (mouse buttons, keys, drive heads, relays) are built
 * from what makes them in the real world: a short broadband transient plus
 * a few exponentially damped resonances of the plastic and metal parts.
 * Steady sounds (fan, spindle) are filtered noise and integer-cycle tones
 * that loop seamlessly. Chimes are additive pads plus FM bells.
 *
 * Every generator is a pure function of a seeded RNG, so each variant is
 * slightly different (pitch, decay, timing) yet reproducible in tests.
 */

export const SR = 44100;

export type Rand = () => number;

/** mulberry32: small, fast, good-enough seeded PRNG. */
export function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
const n = (sec: number) => Math.max(1, Math.round(sec * SR));
const make = (sec: number) => new Float32Array(n(sec));

/* ───────────── building blocks ───────────── */

/** Add an exponentially damped sine (a struck resonance). `tau` is the decay time constant. */
function ring(out: Float32Array, t: number, f: number, amp: number, tau: number): void {
  if (f <= 0 || f >= SR / 2) return;
  const s0 = n(t) - 1;
  const len = Math.min(out.length - s0, Math.ceil(tau * 9 * SR));
  const cw = Math.cos((TAU * f) / SR), sw = Math.sin((TAU * f) / SR);
  const d = Math.exp(-1 / (tau * SR));
  let c = 1, s = 0, e = amp;
  for (let i = 0; i < len; i++) {
    out[s0 + i] += e * s;
    const nc = c * cw - s * sw;
    s = s * cw + c * sw;
    c = nc;
    e *= d;
  }
}

/** Add a burst of white noise with an exponential decay. */
function noise(out: Float32Array, t: number, amp: number, tau: number, r: Rand, dur = tau * 8): void {
  const s0 = n(t) - 1;
  const len = Math.min(out.length - s0, n(dur));
  const d = Math.exp(-1 / (tau * SR));
  let e = amp;
  for (let i = 0; i < len; i++) {
    out[s0 + i] += e * (r() * 2 - 1);
    e *= d;
  }
}

function white(len: number, r: Rand): Float32Array {
  const x = new Float32Array(len);
  for (let i = 0; i < len; i++) x[i] = r() * 2 - 1;
  return x;
}

type FilterType = 'lp' | 'hp' | 'bp';

/** RBJ biquad, returns a new array. */
export function biquad(x: Float32Array, type: FilterType, f: number, q: number): Float32Array {
  const w0 = (TAU * Math.min(f, SR * 0.45)) / SR;
  const cw = Math.cos(w0), alpha = Math.sin(w0) / (2 * q);
  let b0: number, b1: number, b2: number;
  if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; }
  else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; }
  else { b0 = alpha; b1 = 0; b2 = -alpha; }
  const a0 = 1 + alpha, a1 = -2 * cw, a2 = 1 - alpha;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i];
    const yi = (b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = xi; y2 = y1; y1 = yi;
    y[i] = yi;
  }
  return y;
}

function mixInto(out: Float32Array, src: Float32Array, gain = 1): void {
  const len = Math.min(out.length, src.length);
  for (let i = 0; i < len; i++) out[i] += src[i] * gain;
}

export function peak(x: Float32Array): number {
  let m = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; }
  return m;
}

function normalize(x: Float32Array, target: number): Float32Array {
  const m = peak(x);
  if (m > 0) { const k = target / m; for (let i = 0; i < x.length; i++) x[i] *= k; }
  return x;
}

/** Short fades so nothing starts or stops with a click. */
function edges(x: Float32Array, inSec = 0.0005, outSec = 0.004): Float32Array {
  const a = Math.min(x.length, n(inSec)), b = Math.min(x.length, n(outSec));
  for (let i = 0; i < a; i++) x[i] *= i / a;
  for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b;
  return x;
}

/** Crossfade the tail of `x` (length loopLen + xf) into its head so it loops without a seam. */
function loopify(x: Float32Array, loopLen: number): Float32Array {
  const xf = x.length - loopLen;
  const y = x.slice(0, loopLen);
  for (let i = 0; i < xf; i++) {
    const a = (i / xf) * (Math.PI / 2);
    y[i] = x[i] * Math.sin(a) + x[loopLen + i] * Math.cos(a);
  }
  return y;
}

/** Steady sine for loops: callers pick frequencies with a whole number of cycles per loop. */
function tone(out: Float32Array, f: number, amp: number, phase = 0): void {
  const w = (TAU * f) / SR;
  for (let i = 0; i < out.length; i++) out[i] += amp * Math.sin(w * i + phase);
}

/* ───────────── input devices ───────────── */

/** Microswitch under a mouse button. `up` is the softer release click. */
export function mouseClick(r: Rand, up = false): Float32Array {
  const out = make(0.045), tmp = make(0.045);
  const k = up ? 1.16 : 1;
  noise(tmp, 0, 1, 0.0005, r, 0.004);
  mixInto(out, biquad(tmp, 'hp', 2000, 0.7), 0.8);
  ring(out, 0, (2900 + r() * 800) * k, 0.6, 0.0016);
  ring(out, 0.0003, (1100 + r() * 300) * k, 0.4, 0.003);
  ring(out, 0.0005, (210 + r() * 70) * k, 0.3, 0.0045);
  ring(out, 0.0007 + r() * 0.0008, (4300 + r() * 700) * k, 0.2, 0.0008);
  return edges(normalize(out, up ? 0.55 : 0.75), 0.0001);
}

export type KeyKind = 'key' | 'space' | 'enter' | 'back';

/** A late-90s mechanical keyboard: spring click, keycap bottoming out, a little ring. */
export function keyClick(r: Rand, kind: KeyKind, up = false): Float32Array {
  const out = make(0.16), tmp = make(0.16);
  const low = kind === 'space' ? 0.7 : kind === 'enter' ? 0.86 : kind === 'back' ? 0.93 : 1;
  if (!up) {
    noise(tmp, 0, 1, 0.0008, r, 0.006);
    mixInto(out, biquad(tmp, 'bp', 3400 * low, 1.1), 0.9);
    ring(out, 0, (3500 + r() * 600) * low, 0.3, 0.0035);
    const t2 = 0.005 + r() * 0.004;
    tmp.fill(0);
    noise(tmp, t2, 1, 0.0018, r, 0.012);
    mixInto(out, biquad(tmp, 'lp', 2600 * low, 0.8), 0.8);
    ring(out, t2, (430 + r() * 140) * low, 0.55, 0.009);
    ring(out, t2, (1500 + r() * 400) * low, 0.3, 0.0045);
    ring(out, t2, 170 * low, 0.3, 0.014);
    ring(out, 0.001, 5200 + r() * 900, 0.045, 0.03);
    if (kind === 'space' || kind === 'enter') {
      const t3 = t2 + 0.006 + r() * 0.004;
      ring(out, t3, 780 * low + r() * 120, 0.22, 0.006);
      tmp.fill(0);
      noise(tmp, t3, 0.5, 0.0015, r, 0.008);
      mixInto(out, biquad(tmp, 'bp', 1800, 1), 0.5);
    }
    return edges(normalize(out, kind === 'key' ? 0.75 : 0.85), 0.0001);
  }
  noise(tmp, 0, 1, 0.0012, r, 0.008);
  mixInto(out, biquad(tmp, 'bp', 2400 * low, 1), 0.6);
  ring(out, 0, (560 + r() * 120) * low, 0.35, 0.006);
  ring(out, 0, (2000 + r() * 400) * low, 0.2, 0.0035);
  ring(out, 0.0015, 4900 + r() * 700, 0.035, 0.022);
  return edges(normalize(out, 0.45), 0.0001);
}

/* ───────────── the tower ───────────── */

/** The power switch on the front panel: a heavy plastic latch. */
export function powerSwitch(r: Rand, release = false): Float32Array {
  const out = make(0.09), tmp = make(0.09);
  const k = release ? 1.2 : 1;
  noise(tmp, 0, 1, 0.0012, r, 0.008);
  mixInto(out, biquad(tmp, 'lp', 3500, 0.7), 0.7);
  ring(out, 0, 620 * k + r() * 60, 0.5, 0.011);
  ring(out, 0, 2100 * k + r() * 200, 0.35, 0.005);
  ring(out, 0, 150 * k, 0.35, 0.018);
  if (!release) {
    const t = 0.016 + r() * 0.004;
    ring(out, t, 2900, 0.28, 0.0025);
    ring(out, t, 900, 0.2, 0.006);
  }
  return edges(normalize(out, release ? 0.55 : 0.85), 0.0001);
}

/** One hard-disk head seek: a dry tick with a metallic edge. Played in bursts. */
export function hddTick(r: Rand): Float32Array {
  const out = make(0.03), tmp = make(0.03);
  noise(tmp, 0, 1, 0.0006, r, 0.004);
  mixInto(out, biquad(tmp, 'bp', 2400 + r() * 800, 1.2), 0.7);
  ring(out, 0, 1700 + r() * 1100, 0.45, 0.0014);
  ring(out, 0, 600 + r() * 250, 0.3, 0.0028);
  ring(out, 0.0011 + r() * 0.0012, 3600 + r() * 900, 0.18, 0.0009);
  return edges(normalize(out, 0.8), 0.0001);
}

/** Spindle at 5400 rpm (90 Hz) plus motor whine and bearing hiss. Loops every 2 s. */
export function hddHum(r: Rand): Float32Array {
  const L = n(2), XF = n(0.25);
  const out = new Float32Array(L);
  tone(out, 90, 0.22);
  tone(out, 180, 0.12, 0.4);
  tone(out, 270, 0.04, 1.1);
  tone(out, 1080, 0.025, 2.0);
  tone(out, 1620, 0.012, 0.3);
  const hiss = loopify(biquad(biquad(white(L + XF, r), 'hp', 2500, 0.7), 'lp', 7000, 0.7), L);
  mixInto(out, hiss, 0.05);
  return normalize(out, 0.6);
}

/** Power-supply fan: broadband air, a resonant hum, the blade-pass tone. Loops every 3 s. */
export function fanLoop(r: Rand): Float32Array {
  const L = n(3), XF = n(0.3);
  const w = white(L + XF, r);
  const air = new Float32Array(L + XF);
  mixInto(air, biquad(biquad(w, 'lp', 700, 0.6), 'lp', 1400, 0.6), 1);
  mixInto(air, biquad(w, 'bp', 230, 2.2), 0.9);
  mixInto(air, biquad(w, 'hp', 1800, 0.5), 0.05);
  const out = loopify(air, L);
  normalize(out, 0.5);
  tone(out, 120, 0.02);
  tone(out, 240, 0.008, 0.7);
  return normalize(out, 0.6);
}

/** 3½" floppy drive seek at POST: head loads, steps out to the last track and back. */
export function floppySeek(r: Rand): Float32Array {
  const out = make(1.15), tmp = make(1.15);
  ring(out, 0, 135, 0.45, 0.03);
  ring(out, 0, 520, 0.25, 0.01);
  noise(tmp, 0, 0.6, 0.002, r, 0.01);
  const steps = (t0: number, count: number, rate: number) => {
    for (let i = 0; i < count; i++) {
      const t = t0 + i / rate + (r() - 0.5) * 0.0006;
      ring(out, t, 880 + r() * 60, 0.3, 0.0035);
      ring(out, t, 240, 0.3, 0.007);
      ring(out, t, 1900 + r() * 200, 0.12, 0.0015);
      noise(tmp, t, 0.25, 0.0008, r, 0.004);
    }
  };
  steps(0.06, 36, 95);
  steps(0.55, 36, 105);
  ring(out, 1.0, 160, 0.35, 0.02);
  mixInto(out, biquad(tmp, 'bp', 2000, 0.8), 0.6);
  return edges(normalize(out, 0.85));
}

/** The PC speaker's single POST beep: a band-limited square through a tiny cone. */
export function pcBeep(f = 1000, dur = 0.17): Float32Array {
  const out = make(dur + 0.02);
  const len = n(dur), a = n(0.002), b = n(0.004);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, i / a) * Math.min(1, (len - i) / b);
    let s = 0;
    for (let k = 1; k <= 11; k += 2) if (f * k < SR / 2) s += Math.sin(TAU * f * k * t) / k;
    out[i] = s * env;
  }
  return normalize(biquad(biquad(out, 'hp', 600, 0.7), 'lp', 6000, 0.7), 0.7);
}

/* ───────────── the monitor ───────────── */

/** Power-on degauss: relay clunk, the 60 Hz coil "bwommm", the tube ringing, static crackle. */
export function degauss(r: Rand): Float32Array {
  const D = 1.5;
  const out = make(D), tmp = make(D);
  noise(tmp, 0, 1, 0.0007, r, 0.005);
  mixInto(out, biquad(tmp, 'hp', 1200, 0.7), 0.6);
  ring(out, 0, 1250, 0.45, 0.0025);
  ring(out, 0.0035, 2600, 0.25, 0.0012);
  const s0 = n(0.012), len = out.length - s0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = (1 - Math.exp(-t / 0.012)) * Math.exp(-t / 0.32);
    let s = 0;
    for (let h = 1; h <= 12; h++) s += Math.sin(TAU * 60 * h * t + h * h * 0.7) / Math.pow(h, 0.8);
    out[s0 + i] += 0.32 * env * Math.tanh(s * 0.9);
  }
  ring(out, 0.012, 96, 0.35, 0.28);
  ring(out, 0.012, 147, 0.12, 0.2);
  tmp.fill(0);
  for (let k = 0; k < 55; k++) {
    noise(tmp, 0.03 + Math.pow(r(), 1.6) * 0.9, 0.15 + r() * 0.6, 0.0003 + r() * 0.0005, r, 0.004);
  }
  mixInto(out, biquad(tmp, 'hp', 2500, 0.7), 0.5);
  return edges(normalize(out, 0.9), 0.0001, 0.15);
}

/** Monitor relay switching video modes (text mode → graphics), with a deflection thump. */
export function relayClick(r: Rand): Float32Array {
  const out = make(0.15), tmp = make(0.15);
  ring(out, 0, 1300 + r() * 100, 0.5, 0.002);
  ring(out, 0.004, 2500, 0.3, 0.0012);
  ring(out, 0, 320, 0.25, 0.006);
  ring(out, 0.002, 72, 0.35, 0.035);
  noise(tmp, 0, 0.5, 0.0006, r, 0.004);
  mixInto(out, biquad(tmp, 'hp', 1500, 0.7), 0.5);
  return edges(normalize(out, 0.7), 0.0001);
}

/** Power-off: the tube discharges with a soft thup and a few sparks. */
export function crtOff(r: Rand): Float32Array {
  const out = make(0.6), tmp = make(0.6);
  ring(out, 0, 58, 0.5, 0.06);
  ring(out, 0, 140, 0.25, 0.03);
  for (let k = 0; k < 14; k++) noise(tmp, Math.pow(r(), 2) * 0.35, 0.2 + r() * 0.5, 0.0003, r, 0.003);
  mixInto(out, biquad(tmp, 'hp', 3000, 0.7), 0.4);
  return edges(normalize(out, 0.7), 0.002, 0.05);
}

/* ───────────── system sounds (through the desk speakers) ───────────── */

/** FM bell / electric-piano tone. */
function bell(out: Float32Array, t0: number, f: number, amp: number, decay: number, index = 1.4, ratio = 2): void {
  const s0 = n(t0) - 1;
  const len = Math.min(out.length - s0, n(decay * 6));
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const a = Math.min(1, t / 0.003) * Math.exp(-t / decay);
    const I = index * Math.exp(-t / (decay * 0.35));
    out[s0 + i] += amp * a * Math.sin(TAU * f * t + I * Math.sin(TAU * f * ratio * t));
  }
}

/** Soft additive pad: five partials, two slightly detuned voices for width. */
function pad(out: Float32Array, t0: number, f: number, amp: number, hold: number, attack: number, release: number): void {
  const s0 = n(t0) - 1;
  const len = Math.min(out.length - s0, n(hold + release));
  const env = new Float32Array(len), h = n(hold);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const atk = t < attack ? Math.sin((t / attack) * (Math.PI / 2)) : 1;
    env[i] = atk * (i < h ? 1 : Math.exp(-(i - h) / (release * SR * 0.3)));
  }
  for (const det of [0.9985, 1.0015]) {
    for (let p = 1; p <= 5; p++) {
      const w = (TAU * f * p * det) / SR;
      if (f * p * det >= SR / 2) continue;
      const a = amp / Math.pow(p, 1.7) / 2;
      const cw = Math.cos(w), sw = Math.sin(w);
      let c = 1, s = 0;
      for (let i = 0; i < len; i++) {
        out[s0 + i] += a * env[i] * s;
        const nc = c * cw - s * sw;
        s = s * cw + c * sw;
        c = nc;
      }
    }
  }
}

/** Original startup chime: a warm D♭maj9 swell under rising electric-piano notes. */
export function chimeStartup(): Float32Array {
  const out = make(3.8);
  const chord = [138.59, 207.65, 261.63, 349.23, 523.25];
  const amps = [0.3, 0.22, 0.18, 0.15, 0.08];
  chord.forEach((f, i) => pad(out, 0, f, amps[i], 1.8, 0.45, 1.6));
  const notes: [number, number, number, number][] = [
    [0.05, 698.46, 0.24, 0.5], [0.2, 830.61, 0.2, 0.5], [0.35, 1046.5, 0.18, 0.55],
    [0.5, 1244.51, 0.14, 0.6], [0.95, 1108.73, 0.16, 0.95],
  ];
  for (const [t, f, a, d] of notes) bell(out, t, f, a, d);
  return edges(normalize(out, 0.85), 0.002, 0.3);
}

/** Original shutdown chime: the same voice, falling, on A♭. */
export function chimeShutdown(): Float32Array {
  const out = make(3.0);
  [103.83, 155.56, 207.65, 261.63].forEach((f, i) => pad(out, 0.05, f, [0.3, 0.2, 0.18, 0.12][i], 1.0, 0.25, 1.4));
  const notes: [number, number, number, number][] = [
    [0, 1244.51, 0.18, 0.45], [0.15, 1046.5, 0.18, 0.45], [0.3, 830.61, 0.18, 0.5],
    [0.45, 622.25, 0.18, 0.55], [0.75, 415.3, 0.2, 0.9],
  ];
  for (const [t, f, a, d] of notes) bell(out, t, f, a, d);
  return edges(normalize(out, 0.8), 0.002, 0.3);
}

/** Error: two clangy bell notes falling a fourth, with a little body underneath. */
export function errorTone(): Float32Array {
  const out = make(1.0);
  bell(out, 0, 659.25, 0.3, 0.28, 2.4, 3.5);
  bell(out, 0.11, 493.88, 0.34, 0.34, 2.4, 3.5);
  pad(out, 0, 220, 0.18, 0.18, 0.008, 0.35);
  return edges(normalize(out, 0.8), 0.001, 0.1);
}

/** Information: one clear bell. */
export function dingTone(): Float32Array {
  const out = make(1.1);
  bell(out, 0, 880, 0.4, 0.32, 1.8, 3.5);
  bell(out, 0, 1760, 0.1, 0.2, 1, 2);
  return edges(normalize(out, 0.75), 0.001, 0.1);
}

/* ───────────── VoidRunner (a DOS-era game, so: square waves and noise) ───────────── */

/** Band-limited square with an exponential pitch sweep from f0 to f1. */
function sweep(out: Float32Array, t0: number, f0: number, f1: number, dur: number, amp: number, tau: number): void {
  const s0 = n(t0) - 1, len = Math.min(out.length - s0, n(dur));
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = f0 * Math.pow(f1 / f0, t / dur);
    ph += (TAU * f) / SR;
    let s = 0;
    for (let k = 1; k <= 7; k += 2) if (f * k < SR / 2) s += Math.sin(ph * k) / k;
    out[s0 + i] += amp * s * Math.exp(-t / tau);
  }
}

export function laser(r: Rand): Float32Array {
  const out = make(0.11);
  sweep(out, 0, 1500 + r() * 200, 320, 0.1, 0.6, 0.04);
  return edges(normalize(out, 0.6));
}

export function explosion(r: Rand): Float32Array {
  const D = 0.55, out = make(D), len = out.length;
  let y = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const a = 0.45 * Math.exp(-t / 0.09) + 0.02;
    y += a * (r() * 2 - 1 - y);
    out[i] = y * Math.exp(-t / 0.16);
  }
  ring(out, 0, 62 + r() * 10, 0.4, 0.12);
  return edges(normalize(out, 0.8), 0.0005, 0.05);
}

export function hit(r: Rand): Float32Array {
  const out = make(0.08), tmp = make(0.08);
  noise(tmp, 0, 1, 0.01, r, 0.06);
  mixInto(out, biquad(tmp, 'bp', 1200, 1), 0.8);
  ring(out, 0, 300, 0.3, 0.02);
  return edges(normalize(out, 0.6));
}

export function powerUp(): Float32Array {
  const out = make(0.3);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => sweep(out, i * 0.055, f, f, 0.06, 0.5, 0.2));
  return edges(normalize(out, 0.55));
}

export function hurt(): Float32Array {
  const out = make(0.4);
  sweep(out, 0, 600, 90, 0.38, 0.7, 0.2);
  return edges(normalize(out, 0.65));
}
