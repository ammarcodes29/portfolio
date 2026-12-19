import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore, type DialogState } from '../state/store';
import { sfx } from '../audio/sfx';
import { Icon } from './icons';
import { launch, resolveProgram } from './launch';
import { DownArrow } from './ui';

/**
 * Modal dialogs. Clicking anywhere outside a modal dialog beeps, the way the
 * system refused input to the windows behind it.
 */
function Modal({ children, dim = false, place = 'center' }: { children: ReactNode; dim?: boolean; place?: 'center' | 'run' }) {
  return (
    <div
      className={`modal ${dim ? 'is-dimmed' : ''} place-${place}`}
      onPointerDown={(e) => { if (e.target === e.currentTarget) sfx.play('ding', { volume: 0.5 }); }}
    >
      {children}
    </div>
  );
}

function DialogFrame({ title, onClose, children, className = '' }: { title: string; onClose?: () => void; children: ReactNode; className?: string }) {
  return (
    <div className={`window dialog is-active ${className}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="title">
        <span className="title-text">{title}</span>
        <span className="title-buttons">
          <button type="button" className="cap-btn cap-close" aria-label="Close" onClick={onClose} disabled={!onClose}>
            <svg viewBox="0 0 8 7" width="8" height="7" shapeRendering="crispEdges" aria-hidden="true">
              <path d="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v1h1v1h1v1h1v1H6V6H5V5H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z" fill="currentColor" />
            </svg>
          </button>
        </span>
      </div>
      {children}
    </div>
  );
}

function MessageBox({ title, message, icon, then }: { title: string; message: string; icon: 'error' | 'info' | 'warning'; then?: DialogState }) {
  const closeDialog = useStore((s) => s.closeDialog);
  const showDialog = useStore((s) => s.showDialog);
  // a box raised by another dialog returns to it, as the Run box does after an error
  const close = then ? () => showDialog(then) : closeDialog;
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ok.current?.focus({ preventScroll: true });
    sfx.play(icon === 'info' ? 'ding' : 'error', { volume: 0.6 });
  }, [icon]);
  return (
    <Modal>
      <DialogFrame title={title} onClose={close} className="msgbox">
        <div className="msgbox-body">
          <Icon name={icon} />
          <p>{message}</p>
        </div>
        <div className="dialog-buttons">
          <button ref={ok} type="button" className="btn is-default" onClick={close}>OK</button>
        </div>
      </DialogFrame>
    </Modal>
  );
}

function ShutDownDialog() {
  const close = useStore((s) => s.closeDialog);
  const [choice, setChoice] = useState<'shutdown' | 'restart'>('shutdown');
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => { ok.current?.focus({ preventScroll: true }); }, []);
  const go = () => {
    close();
    useStore.getState().shutdown(choice === 'restart');
  };
  return (
    <Modal dim>
      <DialogFrame title="Shut Down" onClose={close} className="shutdown-dialog">
        <form className="shutdown-body" onSubmit={(e) => { e.preventDefault(); go(); }}>
          <Icon name="shutdown" />
          <fieldset>
            <legend>What do you want the computer to do?</legend>
            <label className="radio">
              <input type="radio" name="sd" checked={choice === 'shutdown'} onChange={() => setChoice('shutdown')} />
              <span className="radio-dot" aria-hidden="true" />
              <span><u>S</u>hut down</span>
            </label>
            <label className="radio">
              <input type="radio" name="sd" checked={choice === 'restart'} onChange={() => setChoice('restart')} />
              <span className="radio-dot" aria-hidden="true" />
              <span><u>R</u>estart</span>
            </label>
          </fieldset>
          <div className="dialog-buttons is-right">
            <button ref={ok} type="submit" className="btn is-default">OK</button>
            <button type="button" className="btn" onClick={close}>Cancel</button>
          </div>
        </form>
      </DialogFrame>
    </Modal>
  );
}

const RUN_LIST = ['README.txt', 'Projects', 'Experience.doc', 'Resume.pdf', 'links.htm', 'command', 'mailto:', 'VoidRunner.exe'];

function RunDialog({ initial = '' }: { initial?: string }) {
  const close = useStore((s) => s.closeDialog);
  const showDialog = useStore((s) => s.showDialog);
  const [value, setValue] = useState(initial);
  const [list, setList] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus({ preventScroll: true }); input.current?.select(); }, []);

  const run = () => {
    const text = value.trim();
    if (!text) return;
    const r = resolveProgram(text);
    if (!r) {
      showDialog({
        kind: 'message',
        title: text,
        icon: 'error',
        message: `Cannot find the file '${text}' (or one of its components). Make sure the path and filename are correct and that all required libraries are available.`,
        then: { kind: 'run', value: text },
      });
      return;
    }
    close();
    if ('url' in r) window.open(r.url, '_blank', 'noopener');
    else launch(r.app);
  };

  return (
    <Modal place="run">
      <DialogFrame title="Run" onClose={close} className="run-dialog">
        <form className="run-body" onSubmit={(e) => { e.preventDefault(); run(); }}>
          <div className="run-intro">
            <Icon name="run" />
            <p>Type the name of a program, folder, document, or Internet resource, and it will be opened for you.</p>
          </div>
          <div className="run-field">
            <label htmlFor="run-input"><u>O</u>pen:</label>
            <div className="combo">
              <input
                id="run-input"
                ref={input}
                className="field"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                spellCheck={false}
                autoComplete="off"
                onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); if (list) setList(false); else close(); } }}
              />
              <button type="button" className="combo-btn" tabIndex={-1} aria-label="Show list" onPointerDown={(e) => { e.preventDefault(); setList((v) => !v); }}>
                <DownArrow />
              </button>
              {list && (
                <ul className="combo-list" role="listbox">
                  {RUN_LIST.map((x) => (
                    <li key={x} role="option" aria-selected={x === value} onPointerDown={(e) => { e.preventDefault(); setValue(x); setList(false); input.current?.focus(); }}>{x}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="dialog-buttons is-right">
            <button type="submit" className="btn is-default" disabled={!value.trim()}>OK</button>
            <button type="button" className="btn" onClick={close}>Cancel</button>
            <button type="button" className="btn" disabled>Browse...</button>
          </div>
        </form>
      </DialogFrame>
    </Modal>
  );
}

export default function DialogHost() {
  const dialog = useStore((s) => s.dialog);
  const close = useStore((s) => s.closeDialog);
  const showDialog = useStore((s) => s.showDialog);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (dialog.kind === 'message' && dialog.then) showDialog(dialog.then);
      else close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, close, showDialog]);

  if (!dialog) return null;
  switch (dialog.kind) {
    case 'message': return <MessageBox key={dialog.title + dialog.message} {...dialog} />;
    case 'shutdown': return <ShutDownDialog />;
    case 'run': return <RunDialog key={dialog.value ?? ''} initial={dialog.value} />;
  }
}
