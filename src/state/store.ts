import { create } from 'zustand';
import { sfx } from '../audio/sfx';

/**
 * off ─power→ powering ─→ booting ─→ desktop ─shutdown→ shutdown ─→ halt ─→ off
 *                ↑                                         │
 *                └──────────────── restart ────────────────┘
 *
 * powering: the monitor warms up and the tower spins up (zoomed in)
 * booting:  BIOS POST in text mode
 * desktop:  the operating system
 * shutdown: "please wait" screen while the OS saves settings
 * halt:     the power is cut: tube collapses, fans spin down, camera pulls back
 */
export type Phase = 'off' | 'powering' | 'booting' | 'desktop' | 'shutdown' | 'halt';

export type AppId =
  | 'about' | 'projects' | 'experience' | 'terminal' | 'resume'
  | 'contact' | 'internet' | 'voidrunner' | 'trash';

export interface WinState {
  id: AppId;
  x: number; y: number; w: number; h: number;
  z: number;
  minimized: boolean;
  maximized: boolean;
  /** optional payload, e.g. which project to select */
  arg?: string;
}

export type DialogState =
  | { kind: 'message'; title: string; message: string; icon: 'error' | 'info' | 'warning'; then?: DialogState }
  | { kind: 'shutdown' }
  | { kind: 'run'; value?: string };

export interface AppMeta {
  /** window title, as the title bar and taskbar show it */
  title: string;
  w: number; h: number;
  min: { w: number; h: number };
  /** how long the program takes to load from disk the first time (ms) */
  load: number;
}

export const APP_META: Record<AppId, AppMeta> = {
  about:      { title: 'README.txt - Notepad',     w: 540, h: 400, min: { w: 240, h: 140 }, load: 320 },
  projects:   { title: 'Projects',                 w: 660, h: 440, min: { w: 360, h: 220 }, load: 520 },
  experience: { title: 'Experience.doc - WordPad', w: 620, h: 450, min: { w: 320, h: 200 }, load: 640 },
  terminal:   { title: 'Command Prompt',           w: 580, h: 360, min: { w: 300, h: 160 }, load: 380 },
  resume:     { title: 'Resume.pdf - Viewer',      w: 560, h: 500, min: { w: 300, h: 220 }, load: 700 },
  contact:    { title: 'New Message',              w: 500, h: 380, min: { w: 340, h: 260 }, load: 460 },
  internet:   { title: 'Links - Web Browser',      w: 640, h: 460, min: { w: 340, h: 220 }, load: 820 },
  voidrunner: { title: 'VoidRunner',               w: 496, h: 400, min: { w: 260, h: 220 }, load: 900 },
  trash:      { title: 'Recycle Bin',              w: 420, h: 300, min: { w: 240, h: 160 }, load: 260 },
};

export const TASKBAR_H = 28;

interface Store {
  phase: Phase;
  /** set when the user chose Restart: the shutdown ends in a new boot instead of power-off */
  restarting: boolean;
  /** the current boot is a warm restart (monitor and drives already running) */
  warmBoot: boolean;
  muted: boolean;
  volume: number;
  windows: WinState[];
  topZ: number;
  startOpen: boolean;
  dialog: DialogState | null;
  /** programs currently loading (arrow + hourglass cursor) */
  busy: number;
  /** the whole system is busy (full hourglass), e.g. while the desktop loads */
  waitCursor: boolean;
  /** desktop loading: 0 wallpaper, 1 icons, 2 taskbar, 3 ready */
  desktopStage: number;
  /** size of the OS surface (logical px), reported by the Desktop root */
  surface: { w: number; h: number };

  powerOn: () => void;
  startBoot: () => void;
  bootDone: () => void;
  shutdown: (restart?: boolean) => void;
  halt: () => void;
  reboot: () => void;
  powerOff: () => void;
  toggleMuted: () => void;
  setVolume: (v: number) => void;
  setSurface: (w: number, h: number) => void;
  setStartOpen: (open: boolean) => void;
  showDialog: (d: DialogState) => void;
  closeDialog: () => void;
  beginBusy: () => void;
  endBusy: () => void;
  setWaitCursor: (on: boolean) => void;
  setDesktopStage: (stage: number) => void;

  openApp: (id: AppId, arg?: string) => void;
  closeWindow: (id: AppId) => void;
  focusWindow: (id: AppId) => void;
  moveWindow: (id: AppId, x: number, y: number) => void;
  resizeWindow: (id: AppId, w: number, h: number) => void;
  toggleMinimize: (id: AppId) => void;
  toggleMaximize: (id: AppId) => void;
}

const BASE_Z = 10;

const cleanSlate = { windows: [] as WinState[], topZ: BASE_Z, startOpen: false, dialog: null, busy: 0, waitCursor: false, desktopStage: 0 };

/** Where a newly opened window goes: centered, cascading a little per open window. */
export function placeWindow(id: AppId, surface: { w: number; h: number }, openCount: number) {
  const meta = APP_META[id];
  const availH = surface.h - TASKBAR_H;
  const w = Math.min(meta.w, surface.w - 16);
  const h = Math.min(meta.h, availH - 16);
  const step = openCount % 5;
  const x = clamp(Math.round((surface.w - w) / 2) + step * 22 - 30, 8, Math.max(8, surface.w - w - 8));
  const y = clamp(Math.round((availH - h) / 2) + step * 20 - 26, 6, Math.max(6, availH - h - 6));
  return { x, y, w, h };
}

export const useStore = create<Store>((set, get) => ({
  phase: 'off',
  restarting: false,
  warmBoot: false,
  muted: sfx.muted,
  volume: sfx.volume,
  ...cleanSlate,
  surface: { w: 800, h: 574 },

  powerOn: () => {
    if (get().phase !== 'off') return;
    set({ phase: 'powering', warmBoot: false, restarting: false });
  },
  startBoot: () => {
    if (get().phase !== 'powering') return;
    set({ phase: 'booting' });
  },
  bootDone: () => {
    if (get().phase !== 'booting') return;
    set({ phase: 'desktop' });
  },
  shutdown: (restart = false) => {
    const p = get().phase;
    if (p === 'desktop') set({ phase: 'shutdown', restarting: restart, startOpen: false, dialog: null });
    // pressing the power button during POST cuts the power immediately
    else if (p === 'booting' || p === 'powering') set({ phase: 'halt', restarting: false, ...cleanSlate });
  },
  halt: () => {
    if (get().phase !== 'shutdown') return;
    set({ phase: 'halt', restarting: false, ...cleanSlate });
  },
  reboot: () => {
    if (get().phase !== 'shutdown') return;
    set({ phase: 'powering', restarting: false, warmBoot: true, ...cleanSlate });
  },
  powerOff: () => set({ phase: 'off', restarting: false, warmBoot: false, ...cleanSlate }),

  toggleMuted: () => {
    const muted = !get().muted;
    sfx.setMuted(muted);
    set({ muted });
  },
  setVolume: (v) => {
    sfx.setVolume(v);
    set({ volume: sfx.volume });
  },
  setSurface: (w, h) => {
    const cur = get().surface;
    if (cur.w === w && cur.h === h) return;
    set({ surface: { w, h } });
  },
  setStartOpen: (open) => set({ startOpen: open }),
  showDialog: (dialog) => set({ dialog, startOpen: false }),
  closeDialog: () => set({ dialog: null }),
  beginBusy: () => set({ busy: get().busy + 1 }),
  endBusy: () => set({ busy: Math.max(0, get().busy - 1) }),
  setWaitCursor: (waitCursor) => set({ waitCursor }),
  setDesktopStage: (desktopStage) => set({ desktopStage }),

  openApp: (id, arg) => {
    const { windows, topZ, surface } = get();
    const z = topZ + 1;
    const existing = windows.find((w) => w.id === id);
    if (existing) {
      set({
        topZ: z,
        startOpen: false,
        windows: windows.map((w) => w.id === id ? { ...w, z, minimized: false, arg: arg ?? w.arg } : w),
      });
      return;
    }
    const rect = placeWindow(id, surface, windows.length);
    set({
      topZ: z,
      startOpen: false,
      windows: [...windows, { id, ...rect, z, minimized: false, maximized: false, arg }],
    });
  },

  closeWindow: (id) => set({ windows: get().windows.filter((w) => w.id !== id) }),

  focusWindow: (id) => {
    const { windows, topZ } = get();
    const target = windows.find((w) => w.id === id);
    if (!target || target.z === topZ) return;
    const z = topZ + 1;
    set({ topZ: z, windows: windows.map((w) => w.id === id ? { ...w, z } : w) });
  },

  moveWindow: (id, x, y) =>
    set({ windows: get().windows.map((w) => w.id === id ? { ...w, x, y } : w) }),

  resizeWindow: (id, w, h) => {
    const meta = APP_META[id];
    set({
      windows: get().windows.map((win) => win.id === id
        ? { ...win, w: Math.max(meta.min.w, Math.round(w)), h: Math.max(meta.min.h, Math.round(h)) }
        : win),
    });
  },

  toggleMinimize: (id) => {
    const { windows, topZ } = get();
    const target = windows.find((w) => w.id === id);
    if (!target) return;
    const restoring = target.minimized;
    const z = restoring ? topZ + 1 : target.z;
    set({
      topZ: restoring ? z : topZ,
      windows: windows.map((w) => w.id === id ? { ...w, minimized: !w.minimized, z } : w),
    });
  },

  toggleMaximize: (id) => {
    const { windows, topZ } = get();
    const z = topZ + 1;
    set({ topZ: z, windows: windows.map((w) => w.id === id ? { ...w, maximized: !w.maximized, minimized: false, z } : w) });
  },
}));

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** The window currently on top (not minimized), if any. */
export function topWindow(windows: WinState[]): WinState | undefined {
  return windows.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0];
}

/** The machine is zoomed in (camera at the monitor) in these phases. */
export function isZoomed(phase: Phase): boolean {
  return phase === 'powering' || phase === 'booting' || phase === 'desktop' || phase === 'shutdown';
}
