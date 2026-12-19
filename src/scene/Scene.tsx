import { useEffect, useState, type CSSProperties } from 'react';
import { useStore, clamp, isZoomed } from '../state/store';
import { sfx } from '../audio/sfx';
import { useViewport } from '../hooks/useViewport';
import { SCENE, GLASS, POWER, LED, FRAME_Y, CLOCK_DIGITS, VCR_DIGITS } from './sceneConfig';
import Screen from './Screen';
import { PROFILE } from '../data/portfolio';

interface Props { mobile: boolean; hideDesktop: boolean }

const rect = (r: { x: number; y: number; w: number; h: number }): CSSProperties =>
  ({ left: r.x, top: r.y, width: r.w, height: r.h });

/**
 * The photographic stage. A fixed-size (image pixel) div is translated and
 * scaled to either cover the viewport (machine off) or push into the CRT
 * glass (machine on). Everything on the desk (screen, LED, power button,
 * the clocks) is a child positioned in image pixels, so it rides the zoom.
 */
export default function Scene({ mobile, hideDesktop }: Props) {
  const phase = useStore((s) => s.phase);
  const powerOn = useStore((s) => s.powerOn);
  const shutdown = useStore((s) => s.shutdown);
  const showDialog = useStore((s) => s.showDialog);
  const muted = useStore((s) => s.muted);
  const toggleMuted = useStore((s) => s.toggleMuted);
  const { w: vw, h: vh } = useViewport();
  const [hint, setHint] = useState(false);

  const zoomed = isZoomed(phase);
  const powered = phase !== 'off' && phase !== 'halt';

  // the hint only appears if the visitor hasn't found the power button on their own
  if (hint && phase !== 'off') setHint(false);
  useEffect(() => {
    if (phase !== 'off') return;
    const id = setTimeout(() => setHint(true), 3200);
    return () => clearTimeout(id);
  }, [phase]);

  const gx = GLASS.x + GLASS.w / 2;
  const gy = GLASS.y + GLASS.h / 2;

  let s: number, tx: number, ty: number;
  if (!zoomed) {
    s = Math.max(vw / SCENE.w, vh / SCENE.h);
    const sw = SCENE.w * s, sh = SCENE.h * s;
    tx = clamp(vw / 2 - gx * s, vw - sw, 0);
    ty = clamp(vh * FRAME_Y - gy * s, vh - sh, 0);
  } else {
    const pad = mobile ? 1.0 : 1.1;
    s = Math.min(vw / (GLASS.w * pad), vh / (GLASS.h * pad));
    tx = vw / 2 - gx * s;
    ty = vh / 2 - gy * s;
  }

  const press = () => {
    if (phase === 'off') powerOn();
    else if (phase === 'desktop') showDialog({ kind: 'shutdown' }); // soft power button: the OS asks first
    else if (phase === 'powering' || phase === 'booting') shutdown();
  };

  const stageStyle: CSSProperties = {
    width: SCENE.w,
    height: SCENE.h,
    transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${s.toFixed(4)})`,
  };

  return (
    <div className={`viewport phase-${phase} ${zoomed ? 'is-zoomed' : ''} ${mobile ? 'is-mobile' : ''}`}>
      <div className="stage" style={stageStyle}>
        <img className="stage-bg" src={SCENE.src} alt="" draggable={false} width={SCENE.w} height={SCENE.h} />

        {/* nobody ever set the clocks after the last power cut */}
        <span className="blink" style={rect(CLOCK_DIGITS)} aria-hidden="true" />
        <span className="blink blink-late" style={rect(VCR_DIGITS)} aria-hidden="true" />

        {/* light from the tube falling on the desk and keyboard */}
        <div
          className={`spill spill-${phase}`}
          style={{ left: GLASS.x - 90, top: GLASS.y - 60, width: GLASS.w + 180, height: GLASS.h + 260 }}
          aria-hidden="true"
        />

        <Screen hideDesktop={hideDesktop} onDarkGlassClick={() => setHint(true)} />

        <div
          className={`led ${powered ? 'is-on' : ''}`}
          style={{ left: LED.x - LED.r, top: LED.y - LED.r, width: LED.r * 2, height: LED.r * 2 }}
          aria-hidden="true"
        />

        <button
          type="button"
          className="power-btn"
          style={rect(POWER)}
          onPointerDown={(e) => { if (e.button === 0) { sfx.init(); sfx.play('switchDown', { volume: 0.7 }); } }}
          onPointerUp={(e) => { if (e.button === 0) sfx.play('switchUp', { volume: 0.5, delay: 0.02 }); }}
          onClick={(e) => {
            if (e.detail === 0) { sfx.init(); sfx.play('switchDown', { volume: 0.7 }); sfx.play('switchUp', { volume: 0.5, delay: 0.12 }); }
            press();
          }}
          aria-label={powered ? 'Turn off the computer' : 'Turn on the computer'}
        />
      </div>

      {/* outside the zoom: who this is, and a way in for people in a hurry */}
      <header className={`hud hud-id ${phase !== 'off' ? 'is-hidden' : ''}`}>
        <h1 className="hud-name">{PROFILE.name}</h1>
        <p className="hud-role">{PROFILE.title}</p>
        <p className="hud-status">{PROFILE.status}</p>
        <nav className="hud-links" aria-label="Quick links">
          <a href={`${import.meta.env.BASE_URL}${PROFILE.resumeUrl}`} target="_blank" rel="noreferrer">Resume</a>
          <a href={PROFILE.github} target="_blank" rel="noreferrer">GitHub</a>
          <a href={PROFILE.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
          <a href={`mailto:${PROFILE.email}`}>Email</a>
        </nav>
      </header>

      <div className={`hud hud-hint ${phase === 'off' && (hint || mobile) ? '' : 'is-hidden'}`}>
        {mobile ? (
          <button type="button" className="hud-power" onClick={() => { sfx.init(); sfx.play('switchDown', { volume: 0.7 }); sfx.play('switchUp', { volume: 0.5, delay: 0.12 }); press(); }}>
            Turn on the computer
          </button>
        ) : (
          <p>The computer is off. Press the power button on the front of the tower.</p>
        )}
      </div>

      <button
        type="button"
        className={`hud hud-sound ${zoomed && !mobile ? 'is-quiet' : ''}`}
        onClick={() => { sfx.init(); toggleMuted(); }}
        aria-pressed={!muted}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M2 6h3l4-3v10L5 10H2z" fill="currentColor" />
          {muted
            ? <path d="M11 6l4 4M15 6l-4 4" stroke="currentColor" strokeWidth="1.4" fill="none" />
            : <path d="M11 5.5c1.2 1.3 1.2 3.7 0 5M13 3.8c2.2 2.3 2.2 6.1 0 8.4" stroke="currentColor" strokeWidth="1.3" fill="none" />}
        </svg>
        <span>{muted ? 'Sound off' : 'Sound on'}</span>
      </button>
    </div>
  );
}
