import { useStore, APP_META, TASKBAR_H, placeWindow, type AppId } from '../state/store';
import { sfx } from '../audio/sfx';
import { prefersReducedMotion } from '../hooks/useViewport';

/**
 * Starting programs the way a 1998 PC did: the first launch reads the program
 * from disk (hourglass, drive chatter), later launches come from the cache and
 * are quick. Windows open, minimize and restore with the stepped outline
 * animation the shell drew between the icon and the window.
 */

export interface Box { x: number; y: number; w: number; h: number }

const cached = new Set<AppId>();
const pending = new Set<AppId>();

export function desktopRoot(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-desktop]');
}

/** An element's box in the desktop's logical pixels (the desktop may be CSS-scaled). */
export function boxOf(el: Element | null): Box | null {
  const root = desktopRoot();
  if (!el || !root) return null;
  const rr = root.getBoundingClientRect();
  const k = rr.width / root.offsetWidth || 1;
  const r = el.getBoundingClientRect();
  return { x: (r.left - rr.left) / k, y: (r.top - rr.top) / k, w: r.width / k, h: r.height / k };
}

const titleBar = (b: Box): Box => ({ x: b.x + 3, y: b.y + 3, w: Math.max(40, b.w - 6), h: 18 });

function maximizedBox(): Box {
  const { surface } = useStore.getState();
  return { x: 0, y: 0, w: surface.w, h: surface.h - TASKBAR_H };
}

/** Draw the title-bar outline travelling from one box to another in 8 steps, then call done. */
export function caption(from: Box | null, to: Box, done?: () => void, active = true): void {
  const root = desktopRoot();
  if (!from || !root || prefersReducedMotion()) { done?.(); return; }
  const el = document.createElement('div');
  el.className = `caption-anim${active ? '' : ' is-inactive'}`;
  const place = (p: number) => {
    const lerp = (a: number, b: number) => a + (b - a) * p;
    el.style.left = `${lerp(from.x, to.x)}px`;
    el.style.top = `${lerp(from.y, to.y)}px`;
    el.style.width = `${lerp(from.w, to.w)}px`;
    el.style.height = `${lerp(from.h, to.h)}px`;
  };
  place(0);
  root.appendChild(el);
  const frames = 8;
  let i = 0;
  const id = window.setInterval(() => {
    i++;
    place(i / frames);
    if (i >= frames) {
      window.clearInterval(id);
      el.remove();
      done?.();
    }
  }, 24);
}

/** Open a program (or bring it forward if it is already running). */
export function launch(id: AppId, opts: { arg?: string; from?: Element | null } = {}): void {
  const st = useStore.getState();
  const existing = st.windows.find((w) => w.id === id);
  if (existing) {
    if (existing.minimized) restoreWindow(id, opts.arg);
    else st.openApp(id, opts.arg);
    return;
  }
  if (pending.has(id)) return;
  pending.add(id);

  const from = boxOf(opts.from ?? null);
  const cold = !cached.has(id);
  const delay = prefersReducedMotion() ? 60
    : cold ? APP_META[id].load * (0.85 + Math.random() * 0.3)
    : 80 + Math.random() * 70;
  st.beginBusy();
  sfx.seek(cold ? (delay / 1000) * 0.9 : 0.05, cold ? 1 : 0.5);

  window.setTimeout(() => {
    pending.delete(id);
    cached.add(id);
    const s = useStore.getState();
    s.endBusy();
    if (s.phase !== 'desktop') return;
    const target = s.surface.w < 640 ? maximizedBox() : placeWindow(id, s.surface, s.windows.length);
    caption(from, titleBar(target), () => useStore.getState().openApp(id, opts.arg));
  }, delay);
}

function taskButton(id: AppId): Element | null {
  return document.querySelector(`[data-task="${id}"]`);
}

function windowEl(id: AppId): Element | null {
  return document.querySelector(`[data-window="${id}"]`);
}

export function minimizeWindow(id: AppId): void {
  const from = boxOf(windowEl(id));
  const to = boxOf(taskButton(id));
  useStore.getState().toggleMinimize(id);
  if (from && to) caption(titleBar(from), to);
}

export function restoreWindow(id: AppId, arg?: string): void {
  const st = useStore.getState();
  const win = st.windows.find((w) => w.id === id);
  if (!win) return;
  const from = boxOf(taskButton(id));
  const to = win.maximized || st.surface.w < 640 ? maximizedBox() : { x: win.x, y: win.y, w: win.w, h: win.h };
  caption(from, titleBar(to), () => {
    const s = useStore.getState();
    const w = s.windows.find((x) => x.id === id);
    if (w?.minimized) s.toggleMinimize(id);
    if (arg !== undefined) s.openApp(id, arg);
  });
}

export function toggleMaximizeWindow(id: AppId): void {
  const st = useStore.getState();
  const win = st.windows.find((w) => w.id === id);
  if (!win) return;
  const normal: Box = { x: win.x, y: win.y, w: win.w, h: win.h };
  const [from, to] = win.maximized ? [maximizedBox(), normal] : [normal, maximizedBox()];
  caption(titleBar(from), titleBar(to), () => useStore.getState().toggleMaximize(id));
}

/** Names the Run box and the Command Prompt's START understand. */
const PROGRAMS: Record<string, AppId> = {
  readme: 'about', 'readme.txt': 'about', notepad: 'about', 'notepad.exe': 'about',
  projects: 'projects', explorer: 'projects', 'explorer.exe': 'projects',
  experience: 'experience', 'experience.doc': 'experience', 'experi~1.doc': 'experience', wordpad: 'experience', 'wordpad.exe': 'experience', write: 'experience',
  resume: 'resume', 'resume.pdf': 'resume',
  cmd: 'terminal', 'cmd.exe': 'terminal', command: 'terminal', 'command.com': 'terminal',
  internet: 'internet', browser: 'internet', 'links.htm': 'internet', links: 'internet',
  mail: 'contact', contact: 'contact', 'mailto:': 'contact',
  voidrunner: 'voidrunner', 'voidrunner.exe': 'voidrunner', 'voidru~1.exe': 'voidrunner',
  'recycle bin': 'trash', recycled: 'trash',
};

export type Resolved = { app: AppId } | { url: string } | null;

export function resolveProgram(input: string): Resolved {
  const raw = input.trim().replace(/^"(.*)"$/, '$1');
  if (/^(https?:\/\/|www\.)\S+$/i.test(raw)) return { url: /^www\./i.test(raw) ? `https://${raw}` : raw };
  if (/^mailto:/i.test(raw)) return { app: 'contact' };
  const name = raw.toLowerCase().replace(/^c:\\(my documents\\|mydocu~1\\)?/, '').replace(/^projects\\/, '');
  const app = PROGRAMS[name];
  return app ? { app } : null;
}
