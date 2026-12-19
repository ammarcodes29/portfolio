import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore } from '../../state/store';
import { LINKS, PROFILE, UPDATED } from '../../data/portfolio';
import { sfx } from '../../audio/sfx';
import { Icon } from '../icons';
import { MenuBar, StatusBar, Toolbar } from '../ui';

interface Repo { name: string; html_url: string; description: string | null; language: string | null; stargazers_count: number; pushed_at: string; fork: boolean }

const HOME = 'file:///C:/My Documents/links.htm';
const API = `https://api.github.com/users/${PROFILE.handle}/repos?per_page=100&sort=pushed`;
let cache: Repo[] | null = null;

function NavButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button type="button" className="tb-btn tb-big" disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 20 20" width="20" height="20" shapeRendering="crispEdges" aria-hidden="true">{children}</svg>
      <span>{label}</span>
    </button>
  );
}

/** A web browser on a local page of links, with the public GitHub repositories fetched live. */
export default function Browser() {
  const closeWindow = useStore((s) => s.closeWindow);
  const [phase, setPhase] = useState<'page' | 'repos' | 'done' | 'stopped'>('page');
  const [progress, setProgress] = useState(0);
  const [repos, setRepos] = useState<Repo[] | null>(cache);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [address, setAddress] = useState(HOME);
  const [nonce, setNonce] = useState(0);
  const pageRef = useRef<HTMLDivElement>(null);

  const loading = phase === 'page' || phase === 'repos';

  // the local page draws first, then the repository list comes over the network
  useEffect(() => {
    let alive = true;
    const ticks = [0.3, 0.65, 1].map((p, i) => window.setTimeout(() => alive && setProgress(p), 120 + i * 130));
    const toRepos = window.setTimeout(() => {
      if (!alive) return;
      if (cache) { setRepos(cache); setPhase('done'); return; }
      setPhase('repos');
      setProgress(0.15);
      fetch(API)
        .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Repo[]>; })
        .then((data) => {
          cache = data.filter((r) => !r.fork).sort((a, b) => b.stargazers_count - a.stargazers_count || b.pushed_at.localeCompare(a.pushed_at));
          if (alive) { setRepos(cache); setFailed(false); setPhase('done'); }
        })
        .catch(() => { if (alive) { setFailed(true); setPhase('done'); } });
    }, 520);
    return () => { alive = false; ticks.forEach(clearTimeout); clearTimeout(toRepos); };
  }, [nonce]);

  const refresh = () => { setAddress(HOME); setPhase('page'); setProgress(0); setNonce((n) => n + 1); };
  const go = () => {
    const v = address.trim();
    if (!v || v === HOME || /links\.htm$/i.test(v)) { refresh(); return; }
    if (/^[^\s]+\.[^\s]+$/.test(v)) {
      window.open(/^https?:\/\//i.test(v) ? v : `https://${v}`, '_blank', 'noopener');
      setAddress(HOME);
    } else {
      sfx.play('ding', { volume: 0.5 });
      setAddress(HOME);
    }
  };

  const status = hover
    ? `Shortcut to ${hover}`
    : phase === 'page' ? `Opening page ${HOME}...`
    : phase === 'repos' ? `Opening page ${API.split('?')[0]}...`
    : 'Done';

  const updated = UPDATED.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="app browser">
      <MenuBar
        menus={[
          { label: '&File', items: [{ label: '&Close', onSelect: () => closeWindow('internet') }] },
          { label: '&View', items: [{ label: '&Stop', shortcut: 'Esc', disabled: !loading, onSelect: () => setPhase('stopped') }, { label: '&Refresh', shortcut: 'F5', onSelect: refresh }] },
          { label: '&Go', items: [{ label: '&Back', disabled: true }, { label: '&Forward', disabled: true }, 'sep', { label: '&Home Page', onSelect: refresh }] },
        ]}
      />
      <Toolbar className="nav-bar">
        <NavButton label="Back" disabled><path d="M8 4h1v12H8zM7 5h1v10H7zM6 6h1v8H6zM5 7h1v6H5zM4 8h1v4H4zM3 9h1v2H3zM9 8h8v4H9z" fill="currentColor" /></NavButton>
        <NavButton label="Forward" disabled><path d="M11 4h1v12h-1zM12 5h1v10h-1zM13 6h1v8h-1zM14 7h1v6h-1zM15 8h1v4h-1zM16 9h1v2h-1zM3 8h8v4H3z" fill="currentColor" /></NavButton>
        <NavButton label="Stop" disabled={!loading} onClick={() => setPhase('stopped')}>
          <path d="M6 2h8v1h1v1h1v1h1v1h1v8h-1v1h-1v1h-1v1h-1v1H6v-1H5v-1H4v-1H3v-1H2V6h1V5h1V4h1V3h1z" fill={loading ? '#c00000' : 'currentColor'} />
          <path d="M6 6h2v1h1v1h2V7h1V6h2v2h-1v1h-1v2h1v1h1v2h-2v-1h-1v-1H9v1H8v1H6v-2h1v-1h1V9H7V8H6z" fill="#fff" />
        </NavButton>
        <NavButton label="Refresh" onClick={refresh}>
          <path d="M8 3h5v1h2v1h1v2h1v3h-2V8h-1V6h-1V5H8v1H6v1H5v2H4v3h1v2h1v1h2v1h3v-1h2v-1h1v-1h2v1h-1v2h-2v1h-2v1H8v-1H6v-1H5v-1H4v-1H3V7h1V5h1V4h1V3h2z" fill="#008000" />
          <path d="M13 9h5v1h-1v1h-1v1h-1v-1h-1v-1h-1z" fill="#008000" />
        </NavButton>
        <NavButton label="Home" onClick={refresh}>
          <path d="M10 2h1v1h1v1h1v1h1V3h2v4h1v1h1v1h1v1h-2v8h-5v-5H8v5H3v-8H1V9h1V8h1V7h1V6h1V5h1V4h1V3h1V2z" fill="#000" />
          <path d="M10 4h1v1h1v1h1v1h1v1h1v1h1v8h-3v-5H7v5H4V9h1V8h1V7h1V6h1V5h1V4z" fill="#fff" />
          <path d="M5 10h10v1H5z" fill="#c00000" />
        </NavButton>
        <span className={`throbber ${loading ? 'is-busy' : ''}`} aria-hidden="true"><Icon name="globe" size={16} /></span>
      </Toolbar>
      <form className="addressbar" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <label className="addressbar-label" htmlFor="browser-address">A<u>d</u>dress</label>
        <div className="field addressbar-field">
          <Icon name="webpage" size={16} />
          <input id="browser-address" value={address} onChange={(e) => setAddress(e.target.value)} onFocus={(e) => e.target.select()} spellCheck={false} autoComplete="off" />
        </div>
      </form>
      <div
        className="sunken page-frame"
        ref={pageRef}
        onPointerOver={(e) => setHover((e.target as Element).closest('a')?.getAttribute('href') ?? null)}
        onPointerOut={() => setHover(null)}
      >
        {phase === 'page' && progress < 0.65 ? null : (
          <div className="html">
            <h1>Links</h1>
            <p>{PROFILE.name}, software engineer in {PROFILE.location}.</p>
            <hr />
            <ul>
              {LINKS.map((l) => (
                <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.label}</a> - {l.note}</li>
              ))}
            </ul>
            <hr />
            <h2>Public repositories</h2>
            {phase === 'repos' && <p>Contacting api.github.com...</p>}
            {phase === 'stopped' && !repos && <p>Transfer interrupted. Click Refresh to try again.</p>}
            {failed && !repos && (
              <p>The repository list could not be loaded. See them on <a href={PROFILE.github} target="_blank" rel="noreferrer">GitHub</a>.</p>
            )}
            {repos && (
              <table>
                <thead>
                  <tr><th>Repository</th><th>Language</th><th>Stars</th><th>Updated</th></tr>
                </thead>
                <tbody>
                  {repos.map((r) => (
                    <tr key={r.name}>
                      <td><a href={r.html_url} target="_blank" rel="noreferrer">{r.name}</a>{r.description && <><br /><small>{r.description}</small></>}</td>
                      <td>{r.language ?? ''}</td>
                      <td className="num">{r.stargazers_count}</td>
                      <td className="num">{r.pushed_at.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <hr />
            <address>Last updated {updated}</address>
          </div>
        )}
      </div>
      <StatusBar
        fields={[
          { text: <span className="status-text"><Icon name="webpage" size={16} />{status}</span> },
          { text: loading ? <span className="progress" aria-hidden="true"><span style={{ width: `${Math.round(progress * 100)}%` }} /></span> : '', width: 110 },
          { text: <span className="status-text"><Icon name="computer" size={16} />My Computer</span>, width: 120 },
        ]}
      />
    </div>
  );
}
