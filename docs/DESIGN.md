# Portfolio workstation: design spec (2026-09-10, revised 2026-12-18)

Interactive portfolio for Ammar Suleyman, inspired by moviepalaceonline.com.
You land on a photoreal late-90s workstation. Press the tower's power button. The
monitor degausses and warms up, the BIOS runs its self-test, the camera pushes
into the monitor, and the desktop loads. Everything about Ammar lives on that
computer as ordinary files and programs.

## Revision 2026-12-18
- Content from the January 2027 resume: Zoox (incoming, Jan–Jul 2027), Axon,
  Apple; B.S. CS, San Jose State, December 2026. Headstarter is no longer on the
  resume, so it is no longer on the site.
- The invented OS name ("SpartanOS" by "Suleyman Systems") is gone. The computer
  is an unbranded machine of its era; nothing on screen names an operating
  system. The BIOS vendor, Analog Echo Systems, matches the posters in the photo.
- Goal of the revision: indistinguishable from a real machine. Real program
  idioms (Notepad, WordPad, Command Prompt, a folder window, Run, Shut Down),
  real timings, real sounds, no decoration a real computer wouldn't have.

## Goals
- Memorable first impression; still fast to navigate for a recruiter (the
  README opens by itself once the desktop loads).
- Sound design that sounds like hardware, mutable and saved.
- Accurate content from the resume, plus live GitHub data.
- Works on phones (the phone *is* the screen) and respects reduced motion.

## Non-goals
- No backend, no analytics, no CMS. Content is one TypeScript file.
- No 3D/WebGL. The scene is a still image + DOM layers + CSS transforms.
- Few audio files: only the mouse and keyboard are recordings (CC0, in
  `public/sfx/`); every other sound is synthesized at runtime.

## Reference findings (moviepalaceonline.com)
- Scene is a fixed 3506×1972 wrapper scaled with `--appScale = max(vw/W, vh/H)`
  (cover). "Zoom in" = same wrapper, larger scale + translate to center the screen.
- The OS renders *inside* an 800×600 div positioned over the CRT glass at all
  times; zoom simply scales it up. Bezel stays visible when zoomed in.
- CRT on: clip-path grows from a dot → horizontal line → full rect (0.5s).
  CRT off: rect → line → dot, plus a white flash line and a glow.
- Overlays: scanline video at 20% opacity, RGB-fringe image at 40% (screen blend),
  1–2s micro-jitter keyframes.

## Architecture (Vite + React 19 + TypeScript + Zustand, custom CSS)
```
src/
  data/portfolio.ts       content: profile, README, projects, experience, education, skills
  state/store.ts          phase machine + window manager
  audio/dsp.ts, sfx.ts    sound synthesis and the Web Audio mixer (volume, mute, loops)
  scene/Scene.tsx         stage, photo, light spill, power button, LED, room HUD
  scene/Screen.tsx        the CRT: boot or desktop content + tube effects
  boot/Boot.tsx           80×25 text-mode POST
  os/Desktop.tsx          wallpaper, icons, staged loading, dialogs, tooltips
  os/Window.tsx           window frame: outline move/resize, system menu, caption buttons
  os/Taskbar.tsx          Start button, task buttons, volume, clock
  os/StartMenu.tsx        cascading Start menu
  os/Dialogs.tsx          message boxes, Run, Shut Down
  os/Cursor.tsx           the pointer, drawn on the CRT (arrow, busy, wait, I-beam, hand, resize)
  os/launch.ts            launching programs (load delay, disk seek, title-bar zoom), Run names
  os/apps/*.tsx           Notepad, Projects, WordPad, Resume viewer, Command Prompt,
                          Browser, Mail, VoidRunner, Recycle Bin; dosfs.ts is the
                          Command Prompt's file system
```

### Phase machine
`off → powering → booting → desktop → shutdown → halt → off`, and a restart runs
`shutdown → powering (warm) → booting`.
- `powering` (1.25s): PSU fan and drive spindle spin up, the monitor degausses,
  the LED turns green, the camera starts pushing in.
- `booting` (~5s, any key or click skips): video BIOS banner, POST beep, memory
  count, floppy seek, IDE detection with drive seeks, configuration table, PCI
  listing, DMI pool, the relay click as the monitor changes mode.
- `desktop`: wallpaper, then icons, then the taskbar and the startup chime, with
  the hourglass up and the disk busy; then README.txt opens.
- `shutdown` (2.3s): exit chime, programs close, "Please wait while your computer
  shuts down."
- `halt` (2s): the picture collapses to a dot and fades, fan and spindle wind
  down, the camera pulls back.

### Scene math
Scene image native size W×H. Wrapper is W×H px, `transform: translate(...) scale(s)`.
- Zoomed out: `s = max(vw/W, vh/H)`, centered with a small vertical bias.
- Zoomed in: fit the glass with a margin, translate so it lands centered.
- Glass and power-button rects are measured in image pixels
  (`scene/sceneConfig.ts`); the screen is a logical 800×573 surface scaled into
  the picture area of the glass.

### Phones (narrow or portrait)
The scene still plays, with a "Turn on the computer" button under the desk. After
boot the desktop fills the viewport at 1:1; every window opens maximized; the
taskbar stays.

### Sound (Web Audio, synthesized in `audio/dsp.ts` except mouse and keyboard)
| event | sound |
|---|---|
| power button | switch down/up |
| powering | PSU fan loop, HDD spindle hum (spin up), degauss thump |
| POST | beep, floppy seek, HDD seeks |
| mode change | relay click |
| desktop / exit | startup and exit chimes |
| mouse, keyboard | recorded: a microswitch click; an IBM Model M (8 keys, 3 stabilized keys for space, enter, backspace/shift); releases replay the press slightly faster and softer |
| programs loading | HDD seek chatter |
| dialogs | error, ding (also clicking outside a modal dialog) |
| VoidRunner | laser, explosion, hit, power-up, hurt |
| halt | tube discharge; fan and spindle wind down |
The AudioContext resumes on the first gesture (the power click). Volume and mute
live in the tray's volume control and the room's sound button, saved in
localStorage. Reduced-motion users keep sound.

### Visual system
- Fonts: Tahoma/Verdana 11px for the UI; Lucida Console/Andale Mono for Notepad;
  Times for WordPad and web pages; VT323 for text mode and the Command Prompt.
- Palette: the 16-color VGA set. Gray 3D bevels from inset box-shadows (raised,
  pressed, sunken, thin), navy `#000080` active title bars, gray inactive ones,
  teal `#008080` desktop. 32×32 pixel icons drawn as rectangles, with the
  dithered selection overlay. 50% checker for drag outlines and pressed buttons.
- Motion: menus unroll in steps; windows open and minimize with the title-bar
  zoom; move and resize drag an outline. No easing curves on the desktop.
- CRT: degauss wobble, warm-up, scanlines, glass reflection and shading, light
  spill on the desk, collapse to a dot with afterglow.
- The room HUD (name, links, sound button) is set in Helvetica Neue, kept
  quiet so the photo carries the page.

### Content
README (Notepad), Experience.doc (WordPad: experience, education, skills),
Projects folder (BiteSense, elafate.com, SignConnect, VoidRunner, Syllabus Agent, GPU Triage
Copilot, SalesVision AI, MindSync, CryptoAPI, AI Chatbot; shortcuts open live
sites, folders open repositories, VoidRunner runs), Resume.pdf (page viewer with
live header links, Save a Copy, Open PDF), Contact (mail window that hands off
to the visitor's mail program), Internet (links page + live public repositories
from the GitHub API), Command Prompt (HELP, DIR, CD, TYPE, START, CLS, DATE,
TIME, ECHO, EXIT, drive A:, Tab completion, history; `ls`/`cat`/`clear` aliases).

### Accessibility & robustness
- Real `<button>`s and roles throughout; keyboard navigation for icons, menus,
  the Start menu and dialogs; any key skips boot; Esc closes menus and dialogs.
- `prefers-reduced-motion` shortens timings and removes animation.
- Vitest: phase machine and window manager, sound synthesis, the Command
  Prompt's file system, Run box names.
- Browser-verified at desktop and phone widths.

### Deploy
Static build (`npm run build` → `dist/`) with relative asset paths.
