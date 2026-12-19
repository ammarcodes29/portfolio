import { useRef, useState, type KeyboardEvent as RKeyboardEvent, type MouseEvent as RMouseEvent, type PointerEvent as RPointerEvent } from 'react';
import { useStore } from '../../state/store';
import { PROJECTS, type Project } from '../../data/portfolio';
import { Icon, ProjectIcon } from '../icons';
import { launch } from '../launch';
import { MenuBar, StatusBar, DownArrow } from '../ui';
import { isCoarsePointer } from '../../hooks/useViewport';

const TYPE: Record<Project['kind'], string> = {
  web: 'Internet Shortcut',
  game: 'Application',
  repo: 'File Folder',
};

function openProject(p: Project) {
  if (p.kind === 'game') { launch('voidrunner'); return; }
  const url = p.live ?? p.repo;
  if (url) window.open(url, '_blank', 'noopener');
}

/** The Projects folder, as a folder window with the web-style side panel. */
export default function Projects({ initial }: { initial?: string }) {
  const closeWindow = useStore((s) => s.closeWindow);
  const [view, setView] = useState<'icons' | 'details'>('icons');
  const [sel, setSel] = useState<string | null>(initial ?? null);
  const listRef = useRef<HTMLDivElement>(null);
  const selected = PROJECTS.find((p) => p.slug === sel) ?? null;

  // opened again with a different project: select it
  const [shown, setShown] = useState(initial);
  if (initial !== shown) { setShown(initial); if (initial) setSel(initial); }

  const onKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    const i = PROJECTS.findIndex((p) => p.slug === sel);
    if (e.key === 'Enter' && selected) { e.preventDefault(); openProject(selected); return; }
    const perRow = view === 'details' ? 1 : Math.max(1, Math.floor((listRef.current?.clientWidth ?? 75) / 75));
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: perRow, ArrowUp: -perRow }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = PROJECTS[Math.min(PROJECTS.length - 1, Math.max(0, i < 0 ? 0 : i + step))];
    setSel(next.slug);
    listRef.current?.querySelector<HTMLElement>(`[data-slug="${next.slug}"]`)?.focus();
  };

  const item = (p: Project) => ({
    'data-slug': p.slug,
    tabIndex: sel === p.slug || (!sel && p === PROJECTS[0]) ? 0 : -1,
    onPointerDown: (e: RPointerEvent) => { if (e.button === 0) setSel(p.slug); },
    onDoubleClick: () => openProject(p),
    onClick: (e: RMouseEvent) => { if (isCoarsePointer() && e.detail > 0) setSel(p.slug); },
    onFocus: () => setSel(p.slug),
  });

  return (
    <div className="app explorer">
      <MenuBar
        menus={[
          {
            label: '&File',
            items: [
              { label: '&Open', disabled: !selected, bold: true, onSelect: () => selected && openProject(selected) },
              'sep',
              { label: '&Close', onSelect: () => closeWindow('projects') },
            ],
          },
          {
            label: '&View',
            items: [
              { label: 'Lar&ge Icons', checked: view === 'icons', onSelect: () => setView('icons') },
              { label: '&Details', checked: view === 'details', onSelect: () => setView('details') },
            ],
          },
        ]}
      />
      <div className="addressbar">
        <span className="addressbar-label">A<u>d</u>dress</span>
        <div className="field addressbar-field">
          <Icon name="folder" size={16} />
          <span>C:\My Documents\Projects</span>
          <span className="combo-btn is-static" aria-hidden="true"><DownArrow /></span>
        </div>
      </div>
      <div className="sunken explorer-frame">
        <aside className="webview">
          <Icon name="folder" />
          <h1 className="webview-title">Projects</h1>
          <div className="webview-rule" />
          {selected ? (
            <div className="webview-info">
              <p className="webview-name">{selected.name}</p>
              <p className="webview-type">{TYPE[selected.kind]} · {selected.year}</p>
              <p>{selected.blurb}</p>
              {selected.details.map((d) => <p key={d}>{d}</p>)}
              <p><b>Built with:</b> {selected.stack.join(', ')}</p>
              <p className="webview-links">
                {selected.kind === 'game' && <a href="#" onClick={(e) => { e.preventDefault(); launch('voidrunner'); }}>Play it on this computer</a>}
                {selected.live && <a href={selected.live} target="_blank" rel="noreferrer">Visit the live site</a>}
                {selected.repo && <a href={selected.repo} target="_blank" rel="noreferrer">View the source code</a>}
              </p>
            </div>
          ) : (
            <p className="webview-info">Select an item to view its description.<br /><br />Double-click a shortcut to open it in your web browser.</p>
          )}
        </aside>
        <div
          ref={listRef}
          className={`file-list view-${view}`}
          role="listbox"
          aria-label="Projects"
          onKeyDown={onKey}
          onPointerDown={(e) => { if (e.target === e.currentTarget) setSel(null); }}
        >
          {view === 'icons'
            ? PROJECTS.map((p) => (
              <div key={p.slug} role="option" aria-selected={sel === p.slug} className={`file ${sel === p.slug ? 'is-selected' : ''}`} {...item(p)}>
                <ProjectIcon kind={p.kind} selected={sel === p.slug} />
                <span className="file-label">{p.name}</span>
              </div>
            ))
            : (
              <>
                <div className="details-head" aria-hidden="true">
                  <span className="btn col-name">Name</span>
                  <span className="btn col-type">Type</span>
                  <span className="btn col-year">Year</span>
                  <span className="btn col-stack">Built with</span>
                </div>
                {PROJECTS.map((p) => (
                  <div key={p.slug} role="option" aria-selected={sel === p.slug} className={`file-row ${sel === p.slug ? 'is-selected' : ''}`} {...item(p)}>
                    <span className="col-name"><ProjectIcon kind={p.kind} size={16} /><span className="file-label">{p.name}</span></span>
                    <span className="col-type">{TYPE[p.kind]}</span>
                    <span className="col-year">{p.year}</span>
                    <span className="col-stack">{p.stack.slice(0, 3).join(', ')}</span>
                  </div>
                ))}
              </>
            )}
        </div>
      </div>
      <StatusBar
        fields={[
          { text: selected ? '1 object(s) selected' : `${PROJECTS.length} object(s)`, width: 150 },
          { text: selected ? (selected.live ?? selected.repo ?? '') : '' },
        ]}
      />
    </div>
  );
}
