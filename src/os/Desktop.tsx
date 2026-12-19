import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import { useStore, type AppId } from '../state/store';
import { sfx } from '../audio/sfx';
import { isCoarsePointer, prefersReducedMotion } from '../hooks/useViewport';
import { AppIcon } from './icons';
import { launch } from './launch';
import Window from './Window';
import Taskbar from './Taskbar';
import StartMenu from './StartMenu';
import DialogHost from './Dialogs';
import Tooltip from './Tooltip';

const DESKTOP_ICONS: { id: AppId; label: string }[] = [
  { id: 'about', label: 'README.txt' },
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience.doc' },
  { id: 'resume', label: 'Resume.pdf' },
  { id: 'contact', label: 'Contact' },
  { id: 'internet', label: 'Internet' },
  { id: 'terminal', label: 'Command Prompt' },
  { id: 'voidrunner', label: 'VoidRunner' },
  { id: 'trash', label: 'Recycle Bin' },
];

const CELL_H = 70;

export default function Desktop({ mode }: { mode: 'framed' | 'full' }) {
  const windows = useStore((s) => s.windows);
  const stage = useStore((s) => s.desktopStage);
  const setSurface = useStore((s) => s.setSurface);
  const rootRef = useRef<HTMLDivElement>(null);
  const iconsRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<AppId | null>(null);

  // report the logical surface size to the store (used for window placement)
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const report = () => setSurface(el.offsetWidth, el.offsetHeight);
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [setSurface]);

  // the desktop loads in pieces: wallpaper, icons, taskbar, the startup sound, then the README
  useEffect(() => {
    const st = useStore.getState();
    if (st.desktopStage >= 3) return;
    const reduced = prefersReducedMotion();
    const at = reduced ? [60, 120, 160, 220] : [700, 1300, 1500, 2600];
    st.setWaitCursor(true);
    sfx.seek(reduced ? 0.2 : 2.3, 0.8);
    const timers = [
      window.setTimeout(() => useStore.getState().setDesktopStage(1), at[0]),
      window.setTimeout(() => useStore.getState().setDesktopStage(2), at[1]),
      window.setTimeout(() => sfx.play('chimeUp', { volume: 0.6 }), at[2]),
      window.setTimeout(() => {
        const s = useStore.getState();
        s.setDesktopStage(3);
        s.setWaitCursor(false);
        if (s.windows.length === 0) launch('about');
      }, at[3]),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const open = (id: AppId) => {
    const img = iconsRef.current?.querySelector(`[data-icon="${id}"] .icon-img`);
    launch(id, { from: img });
  };

  const onIconKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    const i = DESKTOP_ICONS.findIndex((ic) => ic.id === selected);
    if (e.key === 'Enter' && selected) { e.preventDefault(); open(selected); return; }
    const perCol = Math.max(1, Math.floor((iconsRef.current?.clientHeight ?? CELL_H) / CELL_H));
    const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: perCol, ArrowLeft: -perCol }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = DESKTOP_ICONS[Math.min(DESKTOP_ICONS.length - 1, Math.max(0, (i < 0 ? 0 : i + step)))];
    setSelected(next.id);
    iconsRef.current?.querySelector<HTMLButtonElement>(`[data-icon="${next.id}"]`)?.focus();
  };

  return (
    <div
      ref={rootRef}
      className={`desktop mode-${mode}`}
      data-desktop
      onContextMenu={(e) => { if (!(e.target as Element).closest('input, textarea, [contenteditable="true"]')) e.preventDefault(); }}
    >
      <div className="wallpaper" onPointerDown={() => setSelected(null)} />

      {stage >= 1 && (
        <div
          ref={iconsRef}
          className="icons"
          onPointerDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
          onKeyDown={onIconKey}
        >
          {DESKTOP_ICONS.map((ic) => {
            const sel = selected === ic.id;
            return (
              <button
                key={ic.id}
                type="button"
                data-icon={ic.id}
                className={`icon ${sel ? 'is-selected' : ''}`}
                onPointerDown={(e) => { if (e.button === 0) setSelected(ic.id); }}
                onDoubleClick={() => open(ic.id)}
                onClick={(e) => { if (isCoarsePointer() && e.detail > 0) open(ic.id); }}
                onFocus={() => setSelected(ic.id)}
                aria-label={ic.label}
              >
                <span className="icon-img"><AppIcon id={ic.id} selected={sel} /></span>
                <span className="icon-label">{ic.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {windows.map((w) => <Window key={w.id} win={w} />)}

      {stage >= 2 && <Taskbar />}
      <StartMenu />
      <DialogHost />
      <Tooltip />
    </div>
  );
}
