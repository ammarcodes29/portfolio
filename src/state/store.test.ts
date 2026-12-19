import { beforeEach, describe, expect, it } from 'vitest';
import { useStore, topWindow, isZoomed, APP_META } from './store';

const reset = () => useStore.getState().powerOff();
const toDesktop = () => { const s = useStore.getState(); s.powerOn(); s.startBoot(); s.bootDone(); };

describe('phase machine', () => {
  beforeEach(reset);

  it('walks off → powering → booting → desktop → shutdown → halt → off', () => {
    const s = useStore.getState();
    expect(s.phase).toBe('off');
    s.powerOn();     expect(useStore.getState().phase).toBe('powering');
    s.startBoot();   expect(useStore.getState().phase).toBe('booting');
    s.bootDone();    expect(useStore.getState().phase).toBe('desktop');
    s.shutdown();    expect(useStore.getState().phase).toBe('shutdown');
    s.halt();        expect(useStore.getState().phase).toBe('halt');
    s.powerOff();    expect(useStore.getState().phase).toBe('off');
  });

  it('ignores out-of-order transitions', () => {
    const s = useStore.getState();
    s.bootDone();  expect(useStore.getState().phase).toBe('off');
    s.shutdown();  expect(useStore.getState().phase).toBe('off');
    s.startBoot(); expect(useStore.getState().phase).toBe('off');
    s.halt();      expect(useStore.getState().phase).toBe('off');
    s.reboot();    expect(useStore.getState().phase).toBe('off');
    s.powerOn(); s.powerOn(); expect(useStore.getState().phase).toBe('powering');
  });

  it('the power button during POST cuts power straight away', () => {
    const s = useStore.getState();
    s.powerOn(); s.startBoot(); s.shutdown();
    expect(useStore.getState().phase).toBe('halt');
  });

  it('restart goes from shutdown back to a warm boot without powering off', () => {
    toDesktop();
    const s = useStore.getState();
    s.openApp('about');
    s.shutdown(true);
    expect(useStore.getState().restarting).toBe(true);
    s.reboot();
    const st = useStore.getState();
    expect(st.phase).toBe('powering');
    expect(st.warmBoot).toBe(true);
    expect(st.windows).toHaveLength(0);
    s.startBoot(); s.bootDone();
    expect(useStore.getState().phase).toBe('desktop');
  });

  it('a cold power-on is never a warm boot', () => {
    toDesktop();
    useStore.getState().shutdown(true);
    useStore.getState().reboot();
    reset();
    useStore.getState().powerOn();
    expect(useStore.getState().warmBoot).toBe(false);
  });

  it('stays zoomed in until the power is actually cut', () => {
    expect(isZoomed('off')).toBe(false);
    expect(isZoomed('powering')).toBe(true);
    expect(isZoomed('desktop')).toBe(true);
    expect(isZoomed('shutdown')).toBe(true);
    expect(isZoomed('halt')).toBe(false);
  });

  it('power-off clears windows, dialogs and the busy cursor', () => {
    toDesktop();
    const s = useStore.getState();
    s.openApp('about'); s.showDialog({ kind: 'message', title: 't', message: 'm', icon: 'info' }); s.beginBusy();
    s.shutdown(); s.halt(); s.powerOff();
    const st = useStore.getState();
    expect(st.windows).toHaveLength(0);
    expect(st.dialog).toBeNull();
    expect(st.busy).toBe(0);
  });
});

describe('window manager', () => {
  beforeEach(() => { reset(); useStore.getState().setSurface(800, 574); });

  it('opens a window once and re-focuses on reopen', () => {
    const s = useStore.getState();
    s.openApp('about'); s.openApp('projects'); s.openApp('about');
    const wins = useStore.getState().windows;
    expect(wins).toHaveLength(2);
    expect(topWindow(wins)?.id).toBe('about');
  });

  it('keeps new windows inside the surface, above the taskbar', () => {
    const s = useStore.getState();
    s.setSurface(400, 300);
    s.openApp('projects');
    const w = useStore.getState().windows[0];
    expect(w.w).toBeLessThanOrEqual(400 - 16);
    expect(w.x).toBeGreaterThanOrEqual(8);
    expect(w.y + w.h).toBeLessThanOrEqual(300 - 28);
  });

  it('every app fits the 800×600 screen', () => {
    for (const [id, m] of Object.entries(APP_META)) {
      expect(m.w, id).toBeLessThanOrEqual(800 - 16);
      expect(m.h, id).toBeLessThanOrEqual(574 - 28 - 12);
    }
  });

  it('focus raises z-order; close removes', () => {
    const s = useStore.getState();
    s.openApp('about'); s.openApp('projects');
    s.focusWindow('about');
    expect(topWindow(useStore.getState().windows)?.id).toBe('about');
    s.closeWindow('about');
    expect(useStore.getState().windows.map((w) => w.id)).toEqual(['projects']);
  });

  it('minimize hides from topWindow, restore brings back on top', () => {
    const s = useStore.getState();
    s.openApp('about'); s.openApp('projects');
    s.toggleMinimize('projects');
    expect(topWindow(useStore.getState().windows)?.id).toBe('about');
    s.toggleMinimize('projects');
    expect(topWindow(useStore.getState().windows)?.id).toBe('projects');
  });

  it('maximize toggles and un-minimizes', () => {
    const s = useStore.getState();
    s.openApp('about'); s.toggleMinimize('about'); s.toggleMaximize('about');
    const w = useStore.getState().windows[0];
    expect(w.maximized).toBe(true);
    expect(w.minimized).toBe(false);
  });

  it('resize respects each program’s minimum size', () => {
    const s = useStore.getState();
    s.openApp('about');
    s.resizeWindow('about', 10, 10);
    const w = useStore.getState().windows[0];
    expect(w.w).toBe(APP_META.about.min.w);
    expect(w.h).toBe(APP_META.about.min.h);
    s.resizeWindow('about', 420.6, 300.2);
    expect(useStore.getState().windows[0]).toMatchObject({ w: 421, h: 300 });
  });

  it('busy count never goes negative', () => {
    const s = useStore.getState();
    s.endBusy(); s.beginBusy(); s.beginBusy(); s.endBusy();
    expect(useStore.getState().busy).toBe(1);
  });

  it('opening an app passes an argument through', () => {
    const s = useStore.getState();
    s.openApp('projects', 'elafate');
    expect(useStore.getState().windows[0].arg).toBe('elafate');
    s.openApp('projects', 'voidrunner');
    expect(useStore.getState().windows[0].arg).toBe('voidrunner');
  });
});
