import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useDismiss } from '../hooks/useDismiss';

/** Shared pieces of the classic interface: menus, status bars, glyphs. */

export interface MenuItem {
  label: string;
  onSelect?: () => void;
  disabled?: boolean;
  checked?: boolean;
  shortcut?: string;
  bold?: boolean;
}
export type MenuEntry = MenuItem | 'sep';
export interface Menu { label: string; items: MenuEntry[] }

/** A label with its access key underlined (the letter after "&", or the first). */
export function AccessLabel({ text }: { text: string }) {
  const i = text.indexOf('&');
  if (i < 0) return <><u>{text[0]}</u>{text.slice(1)}</>;
  return <>{text.slice(0, i)}<u>{text[i + 1]}</u>{text.slice(i + 2)}</>;
}
const plain = (text: string) => text.replace('&', '');

export function Check() {
  return (
    <svg viewBox="0 0 7 7" width="7" height="7" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M6 0h1v2H6v1H5v1H4v1H3v1H2V5H1V4H0V2h1v1h1v1h1V3h1V2h1V1h1z" fill="currentColor" />
    </svg>
  );
}

export function Arrow() {
  return (
    <svg viewBox="0 0 4 7" width="4" height="7" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M0 0h1v1h1v1h1v1h1v1H3v1H2v1H1v1H0z" fill="currentColor" />
    </svg>
  );
}

export function DownArrow() {
  return (
    <svg viewBox="0 0 7 4" width="7" height="4" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M0 0h7v1H6v1H5v1H4v1H3V3H2V2H1V1H0z" fill="currentColor" />
    </svg>
  );
}

/**
 * A drop-down menu. Like the real thing, an item fires when the button is
 * released over it, so press-drag-release on a menu works.
 */
export function MenuList({ items, onDone, className = '' }: { items: MenuEntry[]; onDone: () => void; className?: string }) {
  const fired = useRef(false);
  const fire = (it: MenuItem) => {
    if (fired.current || it.disabled) return;
    fired.current = true;
    onDone();
    it.onSelect?.();
  };
  return (
    <div className={`menu ${className}`} role="menu" onPointerDown={(e) => e.preventDefault()}>
      {items.map((it, i) => it === 'sep'
        ? <div key={`sep-${i}`} className="menu-sep" role="separator" />
        : (
          <button
            key={it.label}
            type="button"
            role={it.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'}
            aria-checked={it.checked}
            aria-disabled={it.disabled || undefined}
            className={`menu-item ${it.disabled ? 'is-disabled' : ''} ${it.bold ? 'is-bold' : ''}`}
            onPointerUp={(e) => { if (e.button === 0) fire(it); }}
            onClick={(e) => { if (e.detail === 0) fire(it); }}
          >
            <span className="menu-check">{it.checked && <Check />}</span>
            <span className="menu-label"><AccessLabel text={it.label} /></span>
            {it.shortcut && <span className="menu-key">{it.shortcut}</span>}
          </button>
        ))}
    </div>
  );
}

export function MenuBar({ menus }: { menus: Menu[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(null), []);
  useDismiss(open !== null, ref, close);

  return (
    <div className="menubar" ref={ref} role="menubar">
      {menus.map((m, i) => (
        <div key={m.label} className="menubar-slot">
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={open === i}
            aria-label={plain(m.label)}
            className={`menubar-item ${open === i ? 'is-open' : ''}`}
            onPointerDown={(e) => { if (e.button === 0) { e.preventDefault(); setOpen(open === i ? null : i); } }}
            onPointerEnter={() => { if (open !== null) setOpen(i); }}
            onClick={(e) => { if (e.detail === 0) setOpen(open === i ? null : i); }}
          >
            <AccessLabel text={m.label} />
          </button>
          {open === i && <MenuList items={m.items} onDone={close} />}
        </div>
      ))}
    </div>
  );
}

export function StatusBar({ fields, grip = true }: { fields: { text: ReactNode; width?: number }[]; grip?: boolean }) {
  return (
    <div className="statusbar">
      {fields.map((f, i) => (
        <div key={i} className="status-field" style={f.width ? { flex: `0 0 ${f.width}px` } : undefined}>{f.text}</div>
      ))}
      {grip && <span className="status-grip" aria-hidden="true" />}
    </div>
  );
}

/** A thin raised toolbar strip with the grabber on the left. */
export function Toolbar({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`toolbar ${className}`}>
      <span className="toolbar-grab" aria-hidden="true" />
      {children}
    </div>
  );
}
