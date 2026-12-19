import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useStore, APP_META, TASKBAR_H, clamp, topWindow, type WinState } from '../state/store';
import { AppIcon } from './icons';
import { MenuList } from './ui';
import { useDismiss } from '../hooks/useDismiss';
import { isCoarsePointer } from '../hooks/useViewport';
import { minimizeWindow, toggleMaximizeWindow, type Box } from './launch';
import AppContent from './apps/AppContent';

type Dir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
const DIRS: Dir[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const CURSOR: Record<Dir, string> = { n: 'ns', s: 'ns', e: 'ew', w: 'ew', ne: 'nesw', sw: 'nesw', nw: 'nwse', se: 'nwse' };

interface Op { dir: Dir | 'move'; sx: number; sy: number; k: number; start: Box; moved: boolean }

/**
 * A window with the classic frame. Moving and resizing drag an outline, and
 * the window jumps to it on release: what a 1998 machine did by default,
 * because redrawing the contents while dragging was too slow.
 */
export default function Window({ win }: { win: WinState }) {
  const windows = useStore((s) => s.windows);
  const surface = useStore((s) => s.surface);
  const dialogOpen = useStore((s) => s.dialog !== null);
  const focusWindow = useStore((s) => s.focusWindow);
  const closeWindow = useStore((s) => s.closeWindow);
  const moveWindow = useStore((s) => s.moveWindow);
  const resizeWindow = useStore((s) => s.resizeWindow);
  const ref = useRef<HTMLElement>(null);
  const op = useRef<Op | null>(null);
  const [frame, setFrame] = useState<Box | null>(null);
  const [sysMenu, setSysMenu] = useState(false);
  const sysRef = useRef<HTMLDivElement>(null);
  const closeSys = useCallback(() => setSysMenu(false), []);
  useDismiss(sysMenu, sysRef, closeSys);

  const meta = APP_META[win.id];
  const active = !dialogOpen && topWindow(windows)?.id === win.id; // a dialog takes the active caption
  const forceMax = surface.w < 640; // phones: every window fills the screen
  const maximized = win.maximized || forceMax;
  const min = meta.min;

  // keyboard focus follows the active window, back to the control that last had it
  const lastFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!active || win.minimized || isCoarsePointer()) return;
    if (ref.current?.contains(document.activeElement)) return;
    if (lastFocus.current?.isConnected) lastFocus.current.focus({ preventScroll: true });
  }, [active, win.minimized]);

  const begin = (dir: Op['dir']) => (e: RPointerEvent<HTMLElement>) => {
    if (maximized || e.button !== 0) return;
    if (dir === 'move' && (e.target as HTMLElement).closest('button, .title-icon')) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const k = rect.width / el.offsetWidth || 1;
    op.current = { dir, sx: e.clientX, sy: e.clientY, k, start: { x: win.x, y: win.y, w: win.w, h: win.h }, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const move = (e: RPointerEvent<HTMLElement>) => {
    const o = op.current;
    if (!o) return;
    const dx = Math.round((e.clientX - o.sx) / o.k);
    const dy = Math.round((e.clientY - o.sy) / o.k);
    if (!o.moved && Math.abs(dx) + Math.abs(dy) < 2) return;
    o.moved = true;
    const s = o.start;
    if (o.dir === 'move') {
      setFrame({
        x: clamp(s.x + dx, -s.w + 40, surface.w - 40),
        y: clamp(s.y + dy, 0, surface.h - TASKBAR_H - 18),
        w: s.w, h: s.h,
      });
      return;
    }
    let { x, y, w, h } = s;
    if (o.dir.includes('e')) w = Math.max(min.w, s.w + dx);
    if (o.dir.includes('s')) h = Math.max(min.h, s.h + dy);
    if (o.dir.includes('w')) { w = Math.max(min.w, s.w - dx); x = s.x + s.w - w; }
    if (o.dir.includes('n')) { h = Math.max(min.h, s.h - dy); y = Math.max(0, s.y + s.h - h); h = s.y + s.h - y; }
    setFrame({ x, y, w, h });
  };

  const end = (e: RPointerEvent<HTMLElement>) => {
    const o = op.current;
    if (!o) return;
    op.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (o.moved && frame) {
      if (o.dir === 'move') moveWindow(win.id, frame.x, frame.y);
      else { moveWindow(win.id, frame.x, frame.y); resizeWindow(win.id, frame.w, frame.h); }
    }
    setFrame(null);
  };

  const close = () => closeWindow(win.id);

  const style = maximized
    ? { left: 0, top: 0, width: surface.w, height: surface.h - TASKBAR_H, zIndex: win.z }
    : { left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z };

  return (
    <>
      <section
        ref={ref}
        data-window={win.id}
        className={`window ${active ? 'is-active' : ''} ${maximized ? 'is-maximized' : ''}`}
        style={style}
        hidden={win.minimized}
        onPointerDownCapture={() => focusWindow(win.id)}
        onFocus={(e) => { lastFocus.current = e.target; }}
        role="dialog"
        aria-label={meta.title}
      >
        <div
          className="title"
          onPointerDown={begin('move')}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onDoubleClick={(e) => { if (!forceMax && !(e.target as HTMLElement).closest('button, .title-icon')) toggleMaximizeWindow(win.id); }}
        >
          <div className="title-icon" ref={sysRef}>
            <button
              type="button"
              className="title-icon-btn"
              aria-label="System menu"
              aria-haspopup="menu"
              aria-expanded={sysMenu}
              onPointerDown={(e) => { if (e.button === 0) { e.preventDefault(); setSysMenu((v) => !v); } }}
              onClick={(e) => { if (e.detail === 0) setSysMenu((v) => !v); }}
              onDoubleClick={close}
            >
              <AppIcon id={win.id} size={16} />
            </button>
            {sysMenu && (
              <MenuList
                className="sys-menu"
                onDone={closeSys}
                items={[
                  { label: '&Restore', disabled: !win.maximized || forceMax, onSelect: () => toggleMaximizeWindow(win.id) },
                  { label: '&Move', disabled: true },
                  { label: '&Size', disabled: true },
                  { label: 'Mi&nimize', onSelect: () => minimizeWindow(win.id) },
                  { label: 'Ma&ximize', disabled: win.maximized || forceMax, onSelect: () => toggleMaximizeWindow(win.id) },
                  'sep',
                  { label: '&Close', shortcut: 'Alt+F4', bold: true, onSelect: close },
                ]}
              />
            )}
          </div>
          <span className="title-text">{meta.title}</span>
          <span className="title-buttons">
            <button type="button" className="cap-btn" aria-label="Minimize" data-tip="Minimize" onClick={() => minimizeWindow(win.id)}>
              <svg viewBox="0 0 6 2" width="6" height="2" shapeRendering="crispEdges" aria-hidden="true"><rect width="6" height="2" fill="currentColor" /></svg>
            </button>
            {!forceMax && (
              <button type="button" className="cap-btn" aria-label={win.maximized ? 'Restore' : 'Maximize'} data-tip={win.maximized ? 'Restore' : 'Maximize'} onClick={() => toggleMaximizeWindow(win.id)}>
                {win.maximized ? (
                  <svg viewBox="0 0 8 8" width="8" height="8" shapeRendering="crispEdges" aria-hidden="true">
                    <path d="M2 0h6v5H7V2H3V1H2zM0 3h6v5H0zm1 2v2h4V5z" fill="currentColor" fillRule="evenodd" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 9 9" width="9" height="9" shapeRendering="crispEdges" aria-hidden="true">
                    <path d="M0 0h9v9H0zm1 2v6h7V2z" fill="currentColor" fillRule="evenodd" />
                  </svg>
                )}
              </button>
            )}
            <button type="button" className="cap-btn cap-close" aria-label="Close" data-tip="Close" onClick={close}>
              <svg viewBox="0 0 8 7" width="8" height="7" shapeRendering="crispEdges" aria-hidden="true">
                <path d="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v1h1v1h1v1h1v1H6V6H5V5H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z" fill="currentColor" />
              </svg>
            </button>
          </span>
        </div>
        <div className="window-body">
          <AppContent id={win.id} arg={win.arg} />
        </div>
        {!maximized && DIRS.map((d) => (
          <div
            key={d}
            className={`grip grip-${d}`}
            data-cursor={CURSOR[d]}
            onPointerDown={begin(d)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
        ))}
      </section>
      {frame && <div className="drag-frame" style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }} />}
    </>
  );
}
