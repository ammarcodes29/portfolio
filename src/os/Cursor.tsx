import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';

/**
 * The mouse pointer, drawn *on the CRT* rather than by the visitor's OS:
 * it snaps to the screen's pixel grid, sits under the scanlines and the
 * glass, and changes shape the way the system pointer did (busy, text, link,
 * resize). The real pointer is hidden over the picture.
 */

type Kind = 'arrow' | 'text' | 'hand' | 'nwse' | 'nesw' | 'ew' | 'ns';
type SpriteName = Kind | 'wait' | 'app';
interface SpriteDef { rows: string[]; hot: [number, number] }

const BASE: Record<Exclude<SpriteName, 'nesw' | 'ns'>, SpriteDef> = {
  arrow: {
    hot: [0, 0],
    rows: [
      'B...........',
      'BB..........',
      'BWB.........',
      'BWWB........',
      'BWWWB.......',
      'BWWWWB......',
      'BWWWWWB.....',
      'BWWWWWWB....',
      'BWWWWWWWB...',
      'BWWWWWWWWB..',
      'BWWWWWBBBBB.',
      'BWWBWWB.....',
      'BWB.BWWB....',
      'BB..BWWB....',
      'B....BWWB...',
      '.....BWWB...',
      '......BWWB..',
      '......BWWB..',
      '.......BB...',
    ],
  },
  app: {
    hot: [0, 0],
    rows: [
      'B...................',
      'BB..................',
      'BWB.................',
      'BWWB................',
      'BWWWB...............',
      'BWWWWB..............',
      'BWWWWWB.............',
      'BWWWWWWB............',
      'BWWWWWWWB...........',
      'BWWWWWWWWB..........',
      'BWWWWWBBBBBBBBBBBB..',
      'BWWBWWB....BWWWWWB..',
      'BWB.BWWB....BWBWB...',
      'BB..BWWB.....BWB....',
      'B....BWWB.....B.....',
      '.....BWWB....BWB....',
      '......BWWB..BWWWB...',
      '......BWWB.BWBWBWB..',
      '.......BB.BBBBBBBBB.',
    ],
  },
  wait: {
    hot: [6, 9],
    rows: [
      'BBBBBBBBBBBBB',
      'BWWWWWWWWWWWB',
      'BBBBBBBBBBBBB',
      '.BWWWWWWWWWB.',
      '.BWBWBWBWBWB.',
      '.BWWBWBWBWWB.',
      '..BWWBWBWWB..',
      '...BWWBWWB...',
      '....BWWWB....',
      '.....BWB.....',
      '....BWWWB....',
      '...BWWWWWB...',
      '..BWWWBWWWB..',
      '.BWWWBWBWWWB.',
      '.BWWBWBWBWWB.',
      '.BWBWBWBWBWB.',
      'BBBBBBBBBBBBB',
      'BWWWWWWWWWWWB',
      'BBBBBBBBBBBBB',
    ],
  },
  text: {
    hot: [3, 8],
    rows: [
      'WWW.WWW',
      'WBBWBBW',
      '.WWBWW.',
      '..WBW..',
      '..WBW..',
      '..WBW..',
      '..WBW..',
      '..WBW..',
      '..WBW..',
      '..WBW..',
      '..WBW..',
      '..WBW..',
      '..WBW..',
      '.WWBWW.',
      'WBBWBBW',
      'WWW.WWW',
    ],
  },
  hand: {
    hot: [5, 0],
    rows: [
      '.....BB.........',
      '....BWWB........',
      '....BWWB........',
      '....BWWB........',
      '....BWWBBB......',
      '....BWWBWWBBB...',
      '....BWWBWWBWWBB.',
      '.BB.BWWBWWBWWBWB',
      'BWWBBWWWWWWWWBWB',
      'BWWWBWWWWWWWWWWB',
      '.BWWBWWWWWWWWWWB',
      '..BWWWWWWWWWWWWB',
      '..BWWWWWWWWWWWB.',
      '...BWWWWWWWWWWB.',
      '....BWWWWWWWWB..',
      '....BWWWWWWWWB..',
      '....BBBBBBBBBB..',
    ],
  },
  nwse: {
    hot: [7, 7],
    rows: [
      'BBBBBBB........',
      'BWWWWB.........',
      'BWWWB..........',
      'BWWWWB.........',
      'BWBWWWB........',
      'BB.BWWWB.......',
      'B...BWWWB......',
      '.....BWWWB.....',
      '......BWWWB...B',
      '.......BWWWB.BB',
      '........BWWWBWB',
      '.........BWWWWB',
      '..........BWWWB',
      '.........BWWWWB',
      '........BBBBBBB',
    ],
  },
  ew: {
    hot: [10, 4],
    rows: [
      '....B...........B....',
      '...BB...........BB...',
      '..BWB...........BWB..',
      '.BWWBBBBBBBBBBBBBWWB.',
      'BWWWWWWWWWWWWWWWWWWWB',
      '.BWWBBBBBBBBBBBBBWWB.',
      '..BWB...........BWB..',
      '...BB...........BB...',
      '....B...........B....',
    ],
  },
};

const transpose = (d: SpriteDef): SpriteDef => ({
  hot: [d.hot[1], d.hot[0]],
  rows: Array.from({ length: d.rows[0].length }, (_, x) => d.rows.map((r) => r[x]).join('')),
});
const mirror = (d: SpriteDef): SpriteDef => ({
  hot: [d.rows[0].length - 1 - d.hot[0], d.hot[1]],
  rows: d.rows.map((r) => [...r].reverse().join('')),
});

const SPRITES: Record<SpriteName, SpriteDef> = { ...BASE, ns: transpose(BASE.ew), nesw: mirror(BASE.nwse) };

function Sprite({ name }: { name: SpriteName }) {
  const { rows, hot } = SPRITES[name];
  const paths: Record<string, string> = { B: '', W: '' };
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let run = 1;
      while (row[x + run] === ch) run++;
      if (ch === 'B' || ch === 'W') paths[ch] += `M${x} ${y}h${run}v1h-${run}z`;
      x += run;
    }
  });
  const w = rows[0].length, h = rows.length;
  return (
    <svg
      className={`cur cur-${name}`}
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      shapeRendering="crispEdges"
      style={{ left: -hot[0], top: -hot[1] }}
      aria-hidden="true"
    >
      <path d={paths.W} fill="#fff" />
      <path d={paths.B} fill="#000" />
    </svg>
  );
}

function kindFor(t: EventTarget | null): Kind {
  if (!(t instanceof Element)) return 'arrow';
  const explicit = t.closest('[data-cursor]')?.getAttribute('data-cursor');
  if (explicit) return explicit as Kind;
  if (t.closest('textarea, input:not([type]), input[type="text"], input[type="email"], [data-textfield]')) return 'text';
  if (t.closest('a[href]')) return 'hand';
  return 'arrow';
}

export default function CrtCursor() {
  const busy = useStore((s) => s.busy);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const surface = el?.parentElement;
    if (!el || !surface) return;
    let kind: Kind = 'arrow';

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') { el.style.visibility = 'hidden'; return; }
      const r = surface.getBoundingClientRect();
      const k = r.width / surface.offsetWidth || 1;
      const x = Math.floor((e.clientX - r.left) / k);
      const y = Math.floor((e.clientY - r.top) / k);
      const inside = x >= 0 && y >= 0 && x < surface.offsetWidth && y < surface.offsetHeight;
      el.style.visibility = inside ? 'visible' : 'hidden';
      el.style.transform = `translate(${x}px, ${y}px)`;
      const next = kindFor(e.target);
      if (next !== kind) { kind = next; el.dataset.kind = next; }
    };
    const leave = (e: MouseEvent) => { if (!e.relatedTarget) el.style.visibility = 'hidden'; };

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', move, { passive: true });
    document.addEventListener('mouseout', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', move);
      document.removeEventListener('mouseout', leave);
    };
  }, []);

  const wait = useStore((s) => s.waitCursor || s.phase === 'shutdown');
  const mode = wait ? 'wait' : busy > 0 ? 'app' : 'normal';

  return (
    <div ref={ref} className="crt-cursor" data-kind="arrow" data-mode={mode} style={{ visibility: 'hidden' }} aria-hidden="true">
      <Sprite name="arrow" />
      <Sprite name="app" />
      <Sprite name="wait" />
      <Sprite name="text" />
      <Sprite name="hand" />
      <Sprite name="nwse" />
      <Sprite name="nesw" />
      <Sprite name="ew" />
      <Sprite name="ns" />
    </div>
  );
}
