import { useEffect } from 'react';
import { useStore, isZoomed } from './state/store';
import { sfx, keySound } from './audio/sfx';
import { useViewport, prefersReducedMotion } from './hooks/useViewport';
import Scene from './scene/Scene';
import Desktop from './os/Desktop';

/**
 * App = the conductor: it renders the scene and sequences the hardware
 * (fans, drives, monitor) and the phase timers that no single component owns.
 */
export default function App() {
  const phase = useStore((s) => s.phase);
  const vp = useViewport();
  const fullOS = vp.mobile && phase === 'desktop';

  // synthesize the sound set while the visitor looks at the desk
  useEffect(() => { sfx.warm(); }, []);

  // powering: PSU fan and spindle spin up, the monitor degausses, then POST
  useEffect(() => {
    if (phase !== 'powering') return;
    const st = useStore.getState();
    const reduced = prefersReducedMotion();
    const timers: number[] = [];
    if (st.warmBoot) {
      // a restart: everything is already spinning, the monitor just loses and regains sync
      timers.push(window.setTimeout(() => sfx.play('relay', { volume: 0.4 }), 500));
      timers.push(window.setTimeout(st.startBoot, reduced ? 400 : 1300));
    } else {
      sfx.loop('fan', { volume: 0.075, fadeMs: 900, fromRate: 0.25, rampMs: 2400 });
      sfx.loop('hddHum', { volume: 0.04, fadeMs: 2500, fromRate: 0.06, rampMs: 4200 });
      sfx.play('degauss', { volume: 0.5, delay: 0.2 });
      timers.push(window.setTimeout(st.startBoot, reduced ? 400 : 1250));
    }
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  // shutdown: the exit chime, programs close, "please wait", then power off (or restart)
  useEffect(() => {
    if (phase !== 'shutdown') return;
    const st = useStore.getState();
    const reduced = prefersReducedMotion();
    sfx.play('chimeDown', { volume: 0.55 });
    sfx.seek(1.5, 0.9, 0.2);
    const t1 = window.setTimeout(() => useStore.setState({ windows: [] }), 450);
    const t2 = window.setTimeout(() => {
      const s = useStore.getState();
      if (s.restarting) s.reboot(); else s.halt();
    }, reduced ? 900 : 2300);
    st.setStartOpen(false);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [phase]);

  // halt: the tube discharges, fans and spindle wind down, the camera pulls back
  useEffect(() => {
    if (phase !== 'halt') return;
    sfx.play('crtOff', { volume: 0.5 });
    sfx.stopLoop('fan', { fadeMs: 2600, toRate: 0.3 });
    sfx.stopLoop('hddHum', { fadeMs: 3200, toRate: 0.08 });
    const id = window.setTimeout(() => useStore.getState().powerOff(), prefersReducedMotion() ? 500 : 2000);
    return () => clearTimeout(id);
  }, [phase]);

  // the keyboard on the desk makes noise whenever you type into the computer
  useEffect(() => {
    if (!isZoomed(phase)) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.key === 'Meta' || e.key === 'Control') return;
      sfx.play(keySound(e.key), { volume: 0.45 });
    };
    const up = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.key === 'Meta' || e.key === 'Control') return;
      const k = keySound(e.key);
      sfx.play(`${k}Up` as const, { volume: 0.2 });
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [phase]);

  // ...and so does the mouse: both microswitches, press and release
  useEffect(() => {
    if (!isZoomed(phase)) return;
    const down = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button <= 2) sfx.play('mouseDown', { volume: 0.6 }); };
    const up = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button <= 2) sfx.play('mouseUp', { volume: 0.42 }); };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('pointerup', up, true); };
  }, [phase]);

  useEffect(() => { document.title = 'Ammar Suleyman — Software Engineer'; }, []);

  return (
    <>
      <Scene mobile={vp.mobile} hideDesktop={fullOS} />
      {fullOS && (
        <div className="full-os">
          <Desktop mode="full" />
        </div>
      )}
    </>
  );
}
