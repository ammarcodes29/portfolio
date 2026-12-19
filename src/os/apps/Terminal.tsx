import { useEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import { useStore } from '../../state/store';
import { sfx } from '../../audio/sfx';
import { isCoarsePointer } from '../../hooks/useViewport';
import { launch, resolveProgram } from '../launch';
import { HOME, EXPERIENCE_TEXT, complete, dirAt, dirListing, find, findFile, pathText, resolveDir, type Entry } from './dosfs';

const HELP = `For more information on a specific command, type the command name.

CD       Displays the name of or changes the current directory.
CLS      Clears the screen.
DATE     Displays the date.
DIR      Displays a list of files and subdirectories in a directory.
ECHO     Displays messages.
EXIT     Quits the command interpreter.
HELP     Provides Help information for commands.
START    Opens a document or program in its own window.
TIME     Displays the time.
TYPE     Displays the contents of a text file.

Try:  TYPE README.TXT   DIR PROJECTS   TYPE PROJECTS\\ELAFATE.TXT   START RESUME.PDF`;

const BAD = 'Bad command or file name';
const ALIAS: Record<string, string> = { ls: 'dir', cat: 'type', clear: 'cls', pwd: 'cd', open: 'start', man: 'help', 'cd..': 'cd ..', 'cd\\': 'cd \\' };
const MAX_LINES = 400;

/** What TYPE shows for a file. Binary files look like binary files. */
function typeOf(e: Entry): string {
  if (e.text !== undefined) return e.text;
  if (e.ext === 'DOC') return EXPERIENCE_TEXT;
  if (e.ext === 'PDF') return '%PDF-1.5\n%âãÏÓ\n1 0 obj <</Type /Catalog /Pages 2 0 R>>\n\nUse START RESUME.PDF to view this document.';
  return 'MZ\u0090\u0003\u0004ÿÿ¸@ \u000e\u001f º\u000e\u0000´\tÍ!¸\u0001LÍ!This program cannot be run in DOS mode.';
}

export default function Terminal() {
  const closeWindow = useStore((s) => s.closeWindow);
  const [lines, setLines] = useState<string[]>(['', 'Type HELP for a list of commands.', '']);
  const [cwd, setCwd] = useState<string[]>(HOME);
  const [input, setInput] = useState('');
  const [caret, setCaret] = useState(0);
  const [arf, setArf] = useState(false);
  const hist = useRef<string[]>([]);
  const hi = useRef(-1);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight }); }, [lines, input]);
  useEffect(() => { if (!isCoarsePointer()) inputRef.current?.focus({ preventScroll: true }); }, []);

  const prompt = `${pathText(cwd)}>`;
  const print = (...out: string[]) => setLines((l) => [...l, ...out.join('\n').split('\n')].slice(-MAX_LINES));

  const start = (target: string) => {
    const e = findFile(cwd, target);
    if (e?.dir) { launch('projects'); return true; }
    if (e?.open) {
      if ('url' in e.open) window.open(e.open.url, '_blank', 'noopener');
      else launch(e.open.app, { arg: e.open.arg });
      return true;
    }
    const r = resolveProgram(target);
    if (!r) return false;
    if ('url' in r) window.open(r.url, '_blank', 'noopener');
    else launch(r.app);
    return true;
  };

  const run = (raw: string) => {
    print(`${prompt}${raw}`);
    const line = raw.trim();
    if (!line) return;
    hist.current = [line, ...hist.current.filter((h) => h !== line)].slice(0, 30);
    hi.current = -1;

    const aliased = ALIAS[line.toLowerCase()] ?? line;
    const m = aliased.match(/^(\S+?)(?=[\s\\.]|$)\s*(.*)$/);
    const cmd = (m?.[1] ?? aliased).toLowerCase();
    const arg = (m?.[2] ?? '').trim();
    const word = ALIAS[cmd] ?? cmd;

    switch (word) {
      case 'help': case '/?': print(HELP, ''); return;
      case 'cls': setLines([]); return;
      case 'echo': print(arg === '.' ? '' : arg || 'ECHO is on.'); return;
      case 'exit': closeWindow('terminal'); return;
      case 'date': print(`Current date is ${new Date().toLocaleDateString('en-US', { weekday: 'short' })} ${new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }).replace(/\//g, '-')}`, ''); return;
      case 'time': {
        const d = new Date();
        const h = d.getHours() % 12 || 12;
        print(`Current time is ${h}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(Math.floor(d.getMilliseconds() / 10)).padStart(2, '0')}${d.getHours() < 12 ? 'a' : 'p'}`, '');
        return;
      }
      case 'cd': case 'chdir': {
        if (!arg) { print(pathText(cwd), ''); return; }
        const next = arg === '~' ? HOME : resolveDir(cwd, arg);
        if (!next) print('Invalid directory', '');
        else setCwd(next);
        return;
      }
      case 'dir': {
        const target = arg.replace(/\s*\/\w\s*/g, '').trim();
        const path = target ? resolveDir(cwd, target) : cwd;
        if (!path) { print('File not found', ''); return; }
        sfx.seek(0.15, 0.5);
        print('', dirListing(path), '');
        return;
      }
      case 'type': {
        if (!arg) { print('Required parameter missing', ''); return; }
        const e = findFile(cwd, arg);
        if (!e) { print('File not found', ''); return; }
        if (e.dir) { print('Access denied', ''); return; }
        sfx.seek(0.08, 0.4);
        print(typeOf(e), '');
        return;
      }
      case 'start': {
        if (!arg) { print('Required parameter missing', ''); return; }
        if (!start(arg)) print(`Cannot find the file '${arg}'.`, '');
        return;
      }
      case 'a:': case 'b:': {
        // the floppy drive is empty
        sfx.play('floppy', { volume: 0.5 });
        print('', `Not ready reading drive ${word[0].toUpperCase()}`);
        setArf(true);
        return;
      }
      case 'c:': return;
    }

    // typing a program's name runs it
    const d = dirAt(cwd)!;
    const exe = find(d, line) ?? find(d, `${line}.EXE`) ?? find(d, `${line}.COM`);
    if (exe && /^(EXE|COM|BAT)$/.test(exe.ext)) {
      if (exe.open && 'app' in exe.open) launch(exe.open.app);
      return;
    }
    print(BAD, '');
  };

  const answerArf = (key: string) => {
    const k = key.toLowerCase();
    if (k === 'r') { sfx.play('floppy', { volume: 0.5 }); print(`Abort, Retry, Fail?${key}`, '', 'Not ready reading drive A'); return; }
    if (k === 'a' || k === 'f') { print(`Abort, Retry, Fail?${key}`, ''); setArf(false); }
  };

  const syncCaret = () => setCaret(inputRef.current?.selectionStart ?? input.length);

  const onKey = (e: RKeyboardEvent<HTMLInputElement>) => {
    if (arf) { e.preventDefault(); answerArf(e.key); return; }
    if (e.key === 'Enter') { e.preventDefault(); run(input); setInput(''); setCaret(0); return; }
    if (e.key === 'Escape') { e.preventDefault(); setInput(''); setCaret(0); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const n = Math.max(-1, Math.min(hist.current.length - 1, hi.current + (e.key === 'ArrowUp' ? 1 : -1)));
      hi.current = n;
      const v = n >= 0 ? hist.current[n] : '';
      setInput(v);
      setCaret(v.length);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.split(' ');
      const last = parts.pop() ?? '';
      if (!last) return;
      const hit = complete(cwd, last.replace(/^"/, ''));
      if (hit) { const v = [...parts, hit].join(' '); setInput(v); setCaret(v.length); }
    }
  };

  const before = input.slice(0, caret), at = input[caret] ?? ' ', after = input.slice(caret + 1);

  return (
    <div className="app dosbox" onPointerUp={() => { if (!window.getSelection()?.toString()) inputRef.current?.focus({ preventScroll: true }); }}>
      <div className="dos-screen" ref={bodyRef}>
        {lines.map((l, i) => <div key={i} className="dos-line">{l || ' '}</div>)}
        <div className="dos-line">
          {arf ? 'Abort, Retry, Fail?' : prompt}
          {!arf && <>{before}<span className="dos-caret" data-char={at}>{at}</span>{after}</>}
          {arf && <span className="dos-caret" data-char=" "> </span>}
        </div>
      </div>
      <input
        ref={inputRef}
        className="dos-input"
        value={input}
        onChange={(e) => { setInput(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); }}
        onKeyDown={onKey}
        onKeyUp={syncCaret}
        onSelect={syncCaret}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        aria-label="Command Prompt"
      />
    </div>
  );
}
