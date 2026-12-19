import { Fragment, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import { useStore, type AppId } from '../state/store';
import { AppIcon, Icon, type IconName } from './icons';
import { launch } from './launch';
import { AccessLabel, Arrow } from './ui';

type Sub = { id: AppId; label: string } | 'sep';

const PROGRAMS: Sub[] = [
  { id: 'terminal', label: 'Command Prompt' },
  { id: 'internet', label: 'Internet' },
  { id: 'contact', label: 'Mail' },
  { id: 'about', label: 'Notepad' },
  { id: 'voidrunner', label: 'VoidRunner' },
  { id: 'experience', label: 'WordPad' },
];

const DOCUMENTS: Sub[] = [
  { id: 'projects', label: 'Projects' },
  'sep',
  { id: 'experience', label: 'Experience.doc' },
  { id: 'about', label: 'README.txt' },
  { id: 'resume', label: 'Resume.pdf' },
];

interface Item { key: string; label: string; icon: IconName; sub?: Sub[]; run?: () => void }

const OPEN_DELAY = 350;

export default function StartMenu() {
  const open = useStore((s) => s.startOpen);
  const setStartOpen = useStore((s) => s.setStartOpen);
  const showDialog = useStore((s) => s.showDialog);
  const ref = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const [sub, setSub] = useState<string | null>(null);
  const timer = useRef(0);

  const items: Item[] = [
    { key: 'programs', label: '&Programs', icon: 'programs', sub: PROGRAMS },
    { key: 'documents', label: '&Documents', icon: 'documents', sub: DOCUMENTS },
    { key: 'run', label: '&Run...', icon: 'run', run: () => showDialog({ kind: 'run' }) },
    { key: 'shutdown', label: 'Sh&ut Down...', icon: 'shutdown', run: () => showDialog({ kind: 'shutdown' }) },
  ];

  // close on a press anywhere else (the Start button toggles by itself)
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) { setWasOpen(open); if (!open) setSub(null); }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (ref.current?.contains(t) || t.closest?.('.start-btn')) return;
      setStartOpen(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [open, setStartOpen]);

  // opened from the keyboard: focus the first item
  useEffect(() => {
    if (open && document.activeElement?.classList.contains('start-btn')) {
      ref.current?.querySelector<HTMLButtonElement>('.start-item')?.focus({ preventScroll: true });
    }
  }, [open]);

  // keep the cascade on screen
  useLayoutEffect(() => {
    const el = subRef.current, menu = ref.current;
    if (!el || !menu || !sub) return;
    const anchor = menu.querySelector<HTMLElement>(`[data-item="${sub}"]`);
    if (!anchor) return;
    const root = menu.offsetParent as HTMLElement | null;
    const limit = (root?.offsetHeight ?? 600) - 28 - menu.offsetTop;
    el.style.top = `${Math.min(anchor.offsetTop - 3, limit - el.offsetHeight)}px`;
  }, [sub]);

  useEffect(() => () => clearTimeout(timer.current), []);

  if (!open) return null;

  const hover = (key: string | null) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSub(key), OPEN_DELAY);
  };
  const choose = (id: AppId) => { setStartOpen(false); launch(id); };

  const onKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    const list = t.closest('.start-list');
    if (!list) return;
    const all = [...list.querySelectorAll<HTMLButtonElement>(':scope > .start-item')];
    const i = all.indexOf(t as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
    } else if (e.key === 'ArrowRight' && t.dataset.item && items.find((x) => x.key === t.dataset.item)?.sub) {
      e.preventDefault();
      setSub(t.dataset.item);
      requestAnimationFrame(() => subRef.current?.querySelector<HTMLButtonElement>('.start-item')?.focus());
    } else if ((e.key === 'ArrowLeft' || e.key === 'Escape') && list === subRef.current) {
      e.preventDefault();
      e.stopPropagation();
      const parent = sub;
      setSub(null);
      ref.current?.querySelector<HTMLButtonElement>(`[data-item="${parent}"]`)?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setStartOpen(false);
      document.querySelector<HTMLButtonElement>('.start-btn')?.focus();
    }
  };

  const current = items.find((x) => x.key === sub);

  return (
    <div ref={ref} className="start-menu" onKeyDown={onKey} onPointerLeave={() => clearTimeout(timer.current)}>
      <div className="start-list start-main" role="menu" aria-label="Start">
        <div className="start-banner" aria-hidden="true"><span><b>Ammar</b> Suleyman</span></div>
        {items.map((it, i) => (
          <Fragment key={it.key}>
            {i === items.length - 1 && <div className="menu-sep start-sep" role="separator" />}
            <button
              type="button"
              role="menuitem"
              data-item={it.key}
              aria-haspopup={it.sub ? 'menu' : undefined}
              aria-expanded={it.sub ? sub === it.key : undefined}
              className={`start-item ${sub === it.key ? 'is-open' : ''}`}
              onPointerEnter={() => hover(it.sub ? it.key : null)}
              onClick={() => {
                if (it.sub) { clearTimeout(timer.current); setSub(it.key); }
                else it.run?.();
              }}
            >
              <Icon name={it.icon} size={32} />
              <span className="start-label"><AccessLabel text={it.label} /></span>
              {it.sub && <span className="start-arrow"><Arrow /></span>}
            </button>
          </Fragment>
        ))}
      </div>
      {current?.sub && (
        <div ref={subRef} className="start-list start-sub" role="menu" aria-label={current.label.replace('&', '')} onPointerEnter={() => clearTimeout(timer.current)}>
          {current.sub.map((s, i) => s === 'sep'
            ? <div key={`sep-${i}`} className="menu-sep" role="separator" />
            : (
              <button key={`${s.id}-${s.label}`} type="button" role="menuitem" className="start-item" onClick={() => choose(s.id)}>
                <AppIcon id={s.id} size={16} />
                <span className="start-label">{s.label}</span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
