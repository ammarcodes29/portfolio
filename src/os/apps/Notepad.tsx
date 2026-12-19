import { useEffect, useRef, useState } from 'react';
import { isCoarsePointer } from '../../hooks/useViewport';
import { useStore } from '../../state/store';
import { README } from '../../data/portfolio';
import { MenuBar } from '../ui';

/** README.txt, in a plain text editor. It is editable, like the real file; nothing is saved. */
export default function Notepad() {
  const closeWindow = useStore((s) => s.closeWindow);
  const [text, setText] = useState(README);
  const [wrap, setWrap] = useState(true);
  const ref = useRef<HTMLTextAreaElement>(null);

  // the caret starts at the top of the file (not on touch screens: no keyboard popping up)
  useEffect(() => {
    const el = ref.current;
    if (!el || isCoarsePointer()) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(0, 0);
    el.scrollTop = 0;
  }, []);

  const insert = (s: string) => {
    const el = ref.current;
    if (!el) return;
    const a = el.selectionStart, b = el.selectionEnd;
    const next = text.slice(0, a) + s + text.slice(b);
    setText(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + s.length, a + s.length); });
  };
  const timeDate = () => {
    const d = new Date();
    insert(`${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} ${d.toLocaleDateString('en-US')}`);
  };
  const copy = () => {
    const el = ref.current;
    if (!el) return;
    const sel = text.slice(el.selectionStart, el.selectionEnd);
    if (sel) void navigator.clipboard?.writeText(sel).catch(() => {});
  };

  return (
    <div className="app notepad">
      <MenuBar
        menus={[
          {
            label: '&File',
            items: [
              { label: '&New', onSelect: () => setText('') },
              { label: '&Revert', onSelect: () => setText(README), disabled: text === README },
              'sep',
              { label: 'E&xit', onSelect: () => closeWindow('about') },
            ],
          },
          {
            label: '&Edit',
            items: [
              { label: '&Copy', shortcut: 'Ctrl+C', onSelect: copy },
              'sep',
              { label: 'Select &All', onSelect: () => { ref.current?.focus(); ref.current?.select(); } },
              { label: 'Time/&Date', shortcut: 'F5', onSelect: timeDate },
              'sep',
              { label: '&Word Wrap', checked: wrap, onSelect: () => setWrap((w) => !w) },
            ],
          },
        ]}
      />
      <div className="sunken notepad-frame">
        <textarea
          ref={ref}
          className={`notepad-text ${wrap ? '' : 'is-nowrap'}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'F5') { e.preventDefault(); timeDate(); } }}
          spellCheck={false}
          aria-label="README.txt"
        />
      </div>
    </div>
  );
}
