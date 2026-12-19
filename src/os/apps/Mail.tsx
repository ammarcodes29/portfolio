import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../state/store';
import { PROFILE } from '../../data/portfolio';
import { isCoarsePointer } from '../../hooks/useViewport';
import { MenuBar, StatusBar, Toolbar } from '../ui';

/**
 * A new e-mail message, already addressed. Send hands it to the visitor's own
 * mail program (a mailto: link), the only honest way a static page can send mail.
 */
export default function Mail() {
  const closeWindow = useStore((s) => s.closeWindow);
  const showDialog = useStore((s) => s.showDialog);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const subjectRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!isCoarsePointer()) subjectRef.current?.focus({ preventScroll: true }); }, []);

  const href = `mailto:${PROFILE.email}?subject=${encodeURIComponent(subject || 'Hello')}&body=${encodeURIComponent(body)}`;
  const send = () => {
    window.location.href = href;
    showDialog({
      kind: 'message',
      title: 'New Message',
      icon: 'info',
      message: `Your message was handed to your e-mail program.\n\nIf nothing opened, write to ${PROFILE.email}.`,
    });
  };
  const copyAddress = () => { void navigator.clipboard?.writeText(PROFILE.email).catch(() => {}); };

  return (
    <div className="app mail">
      <MenuBar
        menus={[
          { label: '&File', items: [{ label: '&Send Message', shortcut: 'Ctrl+Enter', onSelect: send }, 'sep', { label: '&Close', onSelect: () => closeWindow('contact') }] },
          { label: '&Edit', items: [{ label: '&Copy Address', onSelect: copyAddress }] },
        ]}
      />
      <Toolbar>
        <button type="button" className="tb-btn tb-big" onClick={send}>
          <svg viewBox="0 0 20 20" width="20" height="20" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M1 5h18v11H1z" fill="#000" /><path d="M2 6h16v9H2z" fill="#fff" />
            <path d="M3 7h2v1h2v1h2v1h2V9h2V8h2V7h2v1h-2v1h-2v1h-2v1H9v-1H7V9H5V8H3z" fill="#808080" />
            <path d="M13 1h2v1h1v1h1v1h1v1h-3v4h-2V5h-3V4h1V3h1V2h1z" fill="#008000" />
          </svg>
          <span>Send</span>
        </button>
      </Toolbar>
      <div className="mail-head">
        <label className="mail-row">
          <span className="mail-label">To:</span>
          <input className="field" value={PROFILE.email} readOnly />
        </label>
        <label className="mail-row">
          <span className="mail-label">Subject:</span>
          <input ref={subjectRef} className="field" value={subject} onChange={(e) => setSubject(e.target.value)} spellCheck={false} />
        </label>
      </div>
      <textarea
        className="field mail-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }}
        aria-label="Message"
      />
      <StatusBar fields={[{ text: 'Send opens the message in your e-mail program.' }]} />
    </div>
  );
}
