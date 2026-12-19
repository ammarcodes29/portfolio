import { useRef, useState } from 'react';
import { PROFILE } from '../../data/portfolio';
import { StatusBar, Toolbar } from '../ui';

const PAGE = `${import.meta.env.BASE_URL}resume/page-1.png`;
const PDF = `${import.meta.env.BASE_URL}${PROFILE.resumeUrl}`;

/** The header links on the page, as fractions of the page (from the PDF). */
const LINKS = [
  { href: `mailto:${PROFILE.email}`, label: 'Email', x: 0.2129, w: 0.2176 },
  { href: PROFILE.linkedin, label: 'LinkedIn', x: 0.4459, w: 0.2412 },
  { href: PROFILE.github, label: 'GitHub', x: 0.7024, w: 0.1924 },
];
const LINK_Y = 0.0582, LINK_H = 0.0168;

const ZOOMS = [50, 75, 100, 125, 150, 200];
const LETTER_W = 816; // 8.5 in at 96 dpi

/** A one-page document viewer: the resume as a page image, with the real PDF a click away. */
export default function Resume() {
  const [zoom, setZoom] = useState<number | null>(null); // null: fit width
  const pageRef = useRef<HTMLDivElement>(null);
  const width = zoom === null ? undefined : Math.round(LETTER_W * zoom / 100);
  // from Fit Width, step to the next preset above or below the size the page is drawn at
  const current = () => zoom ?? ((pageRef.current?.offsetWidth ?? LETTER_W) / LETTER_W) * 100;
  const zoomIn = () => { const c = current(); setZoom(ZOOMS.find((z) => z > c + 0.5) ?? ZOOMS[ZOOMS.length - 1]); };
  const zoomOut = () => { const c = current(); setZoom([...ZOOMS].reverse().find((z) => z < c - 0.5) ?? ZOOMS[0]); };

  return (
    <div className="app viewer">
      <Toolbar>
        <a className="tb-btn tb-text" href={PDF} download="Ammar-Suleyman-Resume.pdf" data-tip="Save a copy of this document">
          <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M1 1h13l1 1v13H1z" fill="#000" /><path d="M2 2h11v13H2z" fill="#008080" /><path d="M4 2h7v5H4z" fill="#fff" />
            <path d="M4 10h8v5H4z" fill="#c0c0c0" /><path d="M9 11h2v3H9z" fill="#000" />
          </svg>
          <span>Save a Copy</span>
        </a>
        <a className="tb-btn tb-text" href={PDF} target="_blank" rel="noreferrer" data-tip="Open the PDF in a new window">
          <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M0 2h14v12H0z" fill="#000" /><path d="M1 3h12v2H1z" fill="#000080" /><path d="M1 5h12v8H1z" fill="#fff" />
            <path d="M9 7h6v1h-1v1h-1v1h-1V9h-1V8H9z M11 10h1v1h-1v1H8v-1h3z" fill="#000" />
          </svg>
          <span>Open PDF</span>
        </a>
        <span className="tb-sep" />
        <button type="button" className="tb-btn" aria-label="Zoom out" data-tip="Zoom out" disabled={zoom === ZOOMS[0]} onClick={zoomOut}>
          <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true"><path d="M3 7h10v2H3z" fill="currentColor" /></svg>
        </button>
        <button type="button" className="tb-btn" aria-label="Zoom in" data-tip="Zoom in" disabled={zoom === ZOOMS[ZOOMS.length - 1]} onClick={zoomIn}>
          <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true"><path d="M3 7h4V3h2v4h4v2H9v4H7V9H3z" fill="currentColor" /></svg>
        </button>
        <span className="field zoom-field" aria-live="polite">{zoom === null ? 'Fit Width' : `${zoom}%`}</span>
      </Toolbar>
      <div className="sunken viewer-frame">
        <div className={`viewer-pages ${width ? '' : 'is-fit'}`}>
          <div className="page" ref={pageRef} style={width ? { width } : undefined}>
            <img src={PAGE} alt={`Resume of ${PROFILE.name}`} draggable={false} />
            {LINKS.map((l) => (
              <a
                key={l.label}
                className="page-link"
                href={l.href}
                target={l.href.startsWith('mailto:') ? undefined : '_blank'}
                rel="noreferrer"
                aria-label={l.label}
                style={{ left: `${l.x * 100}%`, top: `${LINK_Y * 100}%`, width: `${l.w * 100}%`, height: `${LINK_H * 100}%` }}
              />
            ))}
          </div>
        </div>
      </div>
      <StatusBar fields={[{ text: 'Page 1 of 1', width: 90 }, { text: '8.5 x 11 in' }]} />
    </div>
  );
}
