# Ammar Suleyman's portfolio

An interactive portfolio built as a late-90s workstation. You land on a
photograph of a desk. Press the power button on the tower: the CRT degausses and
warms up, the BIOS runs its self-test, the view pushes into the monitor, and the
desktop loads. Everything about me lives on that computer: a README in Notepad,
a Projects folder, my experience in WordPad, my resume, a Command Prompt, a web
browser, a mail window, and a playable version of my Pygame game, VoidRunner.

Inspired by the wonderful [moviepalaceonline.com](https://moviepalaceonline.com).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serve the production build
npm test           # vitest
npm run lint       # oxlint
```

Node 20+ recommended.

## How it works

| Piece | Where | Notes |
|---|---|---|
| Scene & zoom | `src/scene/Scene.tsx`, `sceneConfig.ts` | A fixed-size stage (image pixels) is translated and scaled to cover the viewport (off) or push into the CRT glass (on). Screen, LED, and power button are positioned in image pixels, so they ride the zoom. |
| CRT | `src/scene/Screen.tsx`, `styles/scene.css` | A logical 800×573 surface scaled into the glass: degauss wobble, warm-up, collapse to a dot with afterglow, scanlines, glass reflection and shading, light spill onto the desk. |
| Boot | `src/boot/Boot.tsx` | 80×25 text mode paced like a real board: video BIOS banner, memory count, floppy seek, IDE detection, configuration table, PCI listing, DMI. Any key or click skips it. |
| Desktop | `src/os/*` | Icons, windows with outline drag and resize, title-bar zoom animation, taskbar and clock, cascading Start menu, Run and Shut Down dialogs, tooltips, and a pixel cursor drawn on the CRT. On phones every window fills the screen. |
| Programs | `src/os/apps/*` | Notepad, Projects folder, WordPad, resume viewer, Command Prompt (`HELP`, `DIR`, `TYPE`, `CD`, `START`, …), web browser with a live GitHub repository list, mail, VoidRunner, Recycle Bin. |
| State | `src/state/store.ts` | Zustand phase machine `off → powering → booting → desktop → shutdown → halt` and the window manager. |
| Sound | `src/audio/sfx.ts`, `dsp.ts`, `public/sfx/` | The mouse and keyboard play real recordings (credits below); everything else is synthesized in Web Audio at runtime. Volume and mute are saved. |
| Content | `src/data/portfolio.ts` | The one file to edit to update the portfolio. |

Tests cover the phase machine and window manager, the sound synthesis, the
Command Prompt's file system, and the Run box.

## Sound credits

Both recordings are CC0 (public domain); credit is a courtesy.

- Keyboard (`public/sfx/key-*.wav`): single keystrokes cut from
  [Typing - Model M 1986](https://commons.wikimedia.org/wiki/File:Typing_-_Model_M_1986.ogg),
  an IBM Model M recorded by Raymangold22, Wikimedia Commons.
- Mouse (`public/sfx/mouse-click.wav`):
  [Computer Mouse Click](https://commons.wikimedia.org/wiki/File:Computer_Mouse_Click.wav)
  by FlowgerWikiCommons, Wikimedia Commons.

They were trimmed so the hit starts within 1–2 ms, high-passed and de-noised,
and saved as short mono WAVs, which decode in every browser with no encoder
delay. A release plays the press recording slightly faster and quieter.

## Deploy

`npm run build` produces a fully static `dist/` with relative asset paths, so it
works at the root of a domain or under a sub-path. Drop it on Vercel, Netlify,
Cloudflare Pages, or GitHub Pages.

## Updating content

- Text, links, projects, experience: `src/data/portfolio.ts`
- Resume: replace `public/AmmarSuleyman-Resume.pdf` and `public/AmmarSuleyman.pdf`
  (the same file at an older URL), and re-render `public/resume/page-1.png` for
  the viewer.
- Scene photo: replace `public/scene/workstation.jpg` and re-measure the glass
  and power-button rectangles in `src/scene/sceneConfig.ts` (image pixels).
