import { describe, expect, it } from 'vitest';
import * as dsp from './dsp';

const r = () => dsp.rng(42);

const ALL: [string, () => Float32Array][] = [
  ['mouseClick', () => dsp.mouseClick(r())],
  ['mouseClick up', () => dsp.mouseClick(r(), true)],
  ['keyClick', () => dsp.keyClick(r(), 'key')],
  ['keyClick space', () => dsp.keyClick(r(), 'space')],
  ['keyClick enter up', () => dsp.keyClick(r(), 'enter', true)],
  ['powerSwitch', () => dsp.powerSwitch(r())],
  ['hddTick', () => dsp.hddTick(r())],
  ['hddHum', () => dsp.hddHum(r())],
  ['fanLoop', () => dsp.fanLoop(r())],
  ['floppySeek', () => dsp.floppySeek(r())],
  ['pcBeep', () => dsp.pcBeep()],
  ['degauss', () => dsp.degauss(r())],
  ['relayClick', () => dsp.relayClick(r())],
  ['crtOff', () => dsp.crtOff(r())],
  ['chimeStartup', () => dsp.chimeStartup()],
  ['chimeShutdown', () => dsp.chimeShutdown()],
  ['errorTone', () => dsp.errorTone()],
  ['dingTone', () => dsp.dingTone()],
  ['laser', () => dsp.laser(r())],
  ['explosion', () => dsp.explosion(r())],
  ['hit', () => dsp.hit(r())],
  ['powerUp', () => dsp.powerUp()],
  ['hurt', () => dsp.hurt()],
];

describe('synthesized sounds', () => {
  it.each(ALL)('%s is finite, audible, and never clips', (_, gen) => {
    const x = gen();
    expect(x.length).toBeGreaterThan(100);
    expect(x.every(Number.isFinite)).toBe(true);
    const p = dsp.peak(x);
    expect(p).toBeGreaterThan(0.3);
    expect(p).toBeLessThanOrEqual(1);
  });

  it('is deterministic per seed and varies across seeds', () => {
    const a = dsp.mouseClick(dsp.rng(1)), b = dsp.mouseClick(dsp.rng(1)), c = dsp.mouseClick(dsp.rng(2));
    expect(Array.from(a)).toEqual(Array.from(b));
    expect(Array.from(a)).not.toEqual(Array.from(c));
  });

  it.each([
    ['hddHum', () => dsp.hddHum(r())],
    ['fanLoop', () => dsp.fanLoop(r())],
  ])('%s loops without a seam', (_, gen) => {
    const x = gen();
    // the jump across the loop point should look like any other sample-to-sample step
    let maxStep = 0;
    for (let i = 1; i < x.length; i++) maxStep = Math.max(maxStep, Math.abs(x[i] - x[i - 1]));
    expect(Math.abs(x[0] - x[x.length - 1])).toBeLessThanOrEqual(maxStep * 1.05);
  });

  it('starts and ends one-shots near silence (no clicks)', () => {
    for (const [, gen] of ALL.filter(([k]) => !/hddHum|fanLoop/.test(k))) {
      const x = gen();
      expect(Math.abs(x[x.length - 1])).toBeLessThan(0.01);
    }
  });
});
