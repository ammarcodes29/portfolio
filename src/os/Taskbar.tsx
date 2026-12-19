import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useStore, APP_META, topWindow } from '../state/store';
import { sfx } from '../audio/sfx';
import { AppIcon, Icon } from './icons';
import { minimizeWindow, restoreWindow } from './launch';
import { useDismiss } from '../hooks/useDismiss';

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date();
      setNow((prev) => (prev.getMinutes() === d.getMinutes() && prev.getDate() === d.getDate() ? prev : d));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Single-click the speaker: the little volume slider pops up above the tray. */
function VolumePopup() {
  const volume = useStore((s) => s.volume);
  const muted = useStore((s) => s.muted);
  const setVolume = useStore((s) => s.setVolume);
  const toggleMuted = useStore((s) => s.toggleMuted);
  const track = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const TRACK = 74;
  const fromPointer = (e: RPointerEvent) => {
    const t = track.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    setVolume(1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
  };
  // letting go of the slider plays the default sound at the new level, as it always did
  const release = () => {
    if (!dragging.current) return;
    dragging.current = false;
    if (!useStore.getState().muted) sfx.play('ding', { volume: 0.6 });
  };

  return (
    <div className="volume-pop" role="dialog" aria-label="Volume">
      <div className="volume-label">Volume</div>
      <div
        className="volume-slider"
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(volume * 100)}
        onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); fromPointer(e); }}
        onPointerMove={(e) => { if (dragging.current) fromPointer(e); }}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={(e) => {
          const d = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key];
          if (d) { e.preventDefault(); setVolume(Math.round((volume + d) * 10) / 10); }
        }}
      >
        <div className="volume-ticks" aria-hidden="true" />
        <div ref={track} className="volume-track" style={{ height: TRACK }} />
        <div className="volume-thumb" style={{ top: Math.round((1 - volume) * TRACK) }} />
      </div>
      <label className="check volume-mute">
        <input type="checkbox" checked={muted} onChange={() => toggleMuted()} />
        <span className="check-box" aria-hidden="true" />
        <span><u>M</u>ute</span>
      </label>
    </div>
  );
}

export default function Taskbar() {
  const windows = useStore((s) => s.windows);
  const startOpen = useStore((s) => s.startOpen);
  const setStartOpen = useStore((s) => s.setStartOpen);
  const focusWindow = useStore((s) => s.focusWindow);
  const muted = useStore((s) => s.muted);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const closeVolume = useCallback(() => setVolumeOpen(false), []);
  const volRef = useRef<HTMLSpanElement>(null);
  useDismiss(volumeOpen, volRef, closeVolume);
  const now = useNow();
  const dialogOpen = useStore((s) => s.dialog !== null);
  const top = dialogOpen ? undefined : topWindow(windows);
  const time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const date = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <nav className="taskbar" aria-label="Taskbar">
      <button
        type="button"
        className={`btn start-btn ${startOpen ? 'is-pressed' : ''}`}
        onPointerDown={(e) => { if (e.button === 0) { e.preventDefault(); setStartOpen(!startOpen); } }}
        onClick={(e) => { if (e.detail === 0) setStartOpen(!startOpen); }}
        aria-expanded={startOpen}
        aria-haspopup="menu"
        data-tip="Click here to begin."
      >
        <Icon name="logo" size={16} />
        <b>Start</b>
      </button>
      <span className="taskbar-grab" aria-hidden="true" />
      <div className="tasks">
        {windows.map((w) => {
          const isTop = top?.id === w.id;
          return (
            <button
              key={w.id}
              type="button"
              data-task={w.id}
              className={`btn task ${isTop ? 'is-pressed' : ''}`}
              data-tip={APP_META[w.id].title}
              onClick={() => {
                if (w.minimized) restoreWindow(w.id);
                else if (isTop) minimizeWindow(w.id);
                else focusWindow(w.id);
              }}
            >
              <AppIcon id={w.id} size={16} />
              <span className="task-label">{APP_META[w.id].title}</span>
            </button>
          );
        })}
      </div>
      <div className="tray">
        <span className="tray-vol" ref={volRef}>
        <button
          type="button"
          className="tray-icon"
          aria-label={muted ? 'Volume (muted)' : 'Volume'}
          aria-expanded={volumeOpen}
          data-tip="Volume"
          onClick={() => setVolumeOpen((v) => !v)}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M1 6h3v4H1z" fill="#c0c0c0" />
            <path d="M0 5h4v1H1v4h3v1H0zM4 4h1v8H4zM5 3h1v1H5zM6 2h1v12H6zM5 12h1v1H5z" fill="#000" />
            <path d="M5 4h1v8H5z" fill="#808080" />
            {muted ? (
              <path d="M8 4h2v1h1v1h1V5h1V4h2v1h-1v1h-1v1h-1v1h1v1h1v1h1v1h-2v-1h-1V9h-1v1h-1v1H8v-1h1V9h1V8h1V7h-1V6H9V5H8z" fill="#ff0000" />
            ) : (
              <path d="M9 6h1v4H9zM11 4h1v1h1v6h-1v1h-1v-1h1V5h-1zM13 2h1v1h1v10h-1v1h-1v-1h1V3h-1z" fill="#000" />
            )}
          </svg>
        </button>
        {volumeOpen && <VolumePopup />}
        </span>
        <span className="tray-clock" data-tip={date}>{time}</span>
      </div>
    </nav>
  );
}
