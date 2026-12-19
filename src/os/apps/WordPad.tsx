import { useStore } from '../../state/store';
import { EXPERIENCE, EDUCATION, SKILLS, PROFILE } from '../../data/portfolio';
import { MenuBar, StatusBar, Toolbar, DownArrow } from '../ui';

/** A ruler in inches: numbers every inch, ticks every eighth. */
function Ruler() {
  const ticks = [];
  for (let i = 0; i <= 6 * 8; i++) {
    const x = 24 + i * 12;
    const major = i % 8 === 0, half = i % 4 === 0;
    ticks.push(
      major && i > 0
        ? <text key={i} x={x} y={10} textAnchor="middle">{i / 8}</text>
        : <rect key={i} x={x} y={half ? 6 : 8} width={1} height={half ? 5 : 2} />,
    );
  }
  return (
    <div className="ruler" aria-hidden="true">
      <svg width="620" height="16" shapeRendering="crispEdges">
        <rect x="24" y="2" width="576" height="12" fill="#fff" />
        {ticks}
        <path d="M20 0h9l-4.5 5z M20 16h9l-4.5-5z" fill="#c0c0c0" stroke="#000" strokeWidth="1" />
      </svg>
    </div>
  );
}

/** Experience.doc: the work history, education and skills, as a document. */
export default function WordPad() {
  const closeWindow = useStore((s) => s.closeWindow);
  const decorative = (label: string) => ({ label, disabled: true });
  return (
    <div className="app wordpad">
      <MenuBar
        menus={[
          { label: '&File', items: [{ label: '&Print...', shortcut: 'Ctrl+P', onSelect: () => window.print() }, 'sep', { label: 'E&xit', onSelect: () => closeWindow('experience') }] },
          { label: '&Edit', items: [{ label: 'Select &All', onSelect: () => selectDoc() }] },
          { label: '&View', items: [{ label: '&Toolbar', checked: true, disabled: true }, { label: '&Ruler', checked: true, disabled: true }] },
          { label: '&Insert', items: [decorative('&Date and Time...'), decorative('&Object...')] },
          { label: 'F&ormat', items: [decorative('&Font...'), decorative('Bullet &Style'), decorative('&Paragraph...')] },
        ]}
      />
      <Toolbar className="format-bar">
        <span className="field select is-static font-name" aria-hidden="true">Times New Roman<span className="combo-btn"><DownArrow /></span></span>
        <span className="field select is-static font-size" aria-hidden="true">10<span className="combo-btn"><DownArrow /></span></span>
        <span className="tb-sep" />
        <span className="tb-btn" aria-hidden="true"><b>B</b></span>
        <span className="tb-btn" aria-hidden="true"><i>I</i></span>
        <span className="tb-btn" aria-hidden="true"><u>U</u></span>
      </Toolbar>
      <Ruler />
      <div className="sunken wordpad-frame">
        <div className="doc" contentEditable suppressContentEditableWarning spellCheck={false} data-textfield>
          <h1>{PROFILE.name}</h1>
          <p className="doc-sub">{PROFILE.title} · {PROFILE.location} · {PROFILE.email}</p>

          <h2>Experience</h2>
          {EXPERIENCE.map((e) => (
            <section key={e.company} className="doc-entry">
              <p className="doc-line"><b>{e.company}</b><span>{e.location}</span></p>
              <p className="doc-line"><i>{e.role}</i><span>{e.period}</span></p>
              <ul>{e.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            </section>
          ))}

          <h2>Education</h2>
          <section className="doc-entry">
            <p className="doc-line"><b>{EDUCATION.school}</b><span>{EDUCATION.location}</span></p>
            <p className="doc-line"><i>{EDUCATION.degree}</i><span>{EDUCATION.period}</span></p>
            <p>Coursework: {EDUCATION.coursework.join(', ')}</p>
          </section>

          <h2>Skills</h2>
          {Object.entries(SKILLS).map(([group, items]) => (
            <p key={group}><b>{group}:</b> {items.join(', ')}</p>
          ))}
        </div>
      </div>
      <StatusBar fields={[{ text: 'For Help, press F1' }, { text: 'NUM', width: 40 }]} />
    </div>
  );
}

function selectDoc() {
  const doc = document.querySelector('[data-window="experience"] .doc');
  if (!doc) return;
  const range = document.createRange();
  range.selectNodeContents(doc);
  const s = window.getSelection();
  s?.removeAllRanges();
  s?.addRange(range);
}
