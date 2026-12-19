import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { GLASS, PICTURE, SCENE, SURFACE } from './sceneConfig';
import Boot from '../boot/Boot';
import Desktop from '../os/Desktop';
import CrtCursor from '../os/Cursor';
import { isCoarsePointer } from '../hooks/useViewport';

interface Props { hideDesktop: boolean; onDarkGlassClick: () => void }

/**
 * The CRT. The glass (from the photo) holds a picture area, inset like a real
 * tube, that shows a logical 800×573 surface scaled down to fit. The stage
 * zoom scales it back up, so the OS is always "really" on the monitor:
 * the bezel, the reflections and the curvature of the glass stay in front of it.
 */
export default function Screen({ hideDesktop, onDarkGlassClick }: Props) {
  const phase = useStore((s) => s.phase);
  const warmBoot = useStore((s) => s.warmBoot);
  const [shutdownText, setShutdownText] = useState(false);
  const k = PICTURE.w / SURFACE.w;
  const customCursor = !isCoarsePointer();

  // the OS closes its programs first, then the "please wait" screen comes up
  if (shutdownText && phase !== 'shutdown' && phase !== 'halt') setShutdownText(false);
  useEffect(() => {
    if (phase !== 'shutdown') return;
    const id = setTimeout(() => setShutdownText(true), 900);
    return () => clearTimeout(id);
  }, [phase]);

  const state =
    phase === 'off' ? 'is-off'
    : phase === 'halt' ? 'is-halting'
    : phase === 'powering' ? (warmBoot ? 'is-on is-resync' : 'is-on is-warming')
    : phase === 'booting' ? `is-on ${warmBoot ? '' : 'is-warmup'}`
    : 'is-on';

  const showDesktop = phase === 'desktop' || (phase === 'shutdown' && !shutdownText);

  return (
    <div
      className={`glass ${state} ${customCursor && phase === 'desktop' ? 'has-cursor' : ''}`}
      style={{ left: GLASS.x, top: GLASS.y, width: GLASS.w, height: GLASS.h }}
      onClick={phase === 'off' ? onDarkGlassClick : undefined}
    >
      <div className="glass-glow" />
      <div className="glass-degauss" />
      <div
        className="picture"
        style={{ left: PICTURE.x - GLASS.x, top: PICTURE.y - GLASS.y, width: PICTURE.w, height: PICTURE.h }}
      >
        <div className="surface" style={{ width: SURFACE.w, height: SURFACE.h, transform: `scale(${k})` }}>
          {phase === 'booting' && <Boot />}
          {showDesktop && !hideDesktop && <Desktop mode="framed" />}
          {showDesktop && hideDesktop && <div className="wallpaper" />}
          {(shutdownText && (phase === 'shutdown' || phase === 'halt')) && (
            <div className="shutdown-screen">Please wait while your computer shuts down.</div>
          )}
          {customCursor && phase === 'desktop' && !hideDesktop && <CrtCursor />}
          <div className="crt-lines" />
        </div>
      </div>
      <div className="crt-collapse" />
      <div className="crt-afterglow" />
      <div
        className="glass-reflection"
        style={{
          backgroundImage: `url(${SCENE.src})`,
          backgroundSize: `${SCENE.w}px ${SCENE.h}px`,
          backgroundPosition: `${-GLASS.x}px ${-GLASS.y}px`,
        }}
      />
      <div className="glass-shade" />
    </div>
  );
}
