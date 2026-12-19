import type { AppId } from '../../state/store';
import { README, PROJECTS, SKILLS, PROFILE, LINKS, EXPERIENCE, EDUCATION, UPDATED, type Project } from '../../data/portfolio';

/**
 * The little disk the Command Prompt sees: real long names with their 8.3
 * short names, sizes and dates, and what each file shows (TYPE) or opens (START).
 */

export interface Entry {
  long: string;
  base: string;
  ext: string;
  dir?: Dir;
  size: number;
  /** what TYPE prints */
  text?: string;
  /** what START (or running it) opens */
  open?: { app: AppId; arg?: string } | { url: string };
}
export interface Dir { long: string; entries: Entry[] }

/** The 8.3 alias of a long file name, the way the file system generated it. */
export function shortName(long: string): { base: string; ext: string } {
  const dot = long.lastIndexOf('.');
  const rawBase = dot > 0 ? long.slice(0, dot) : long;
  const rawExt = dot > 0 ? long.slice(dot + 1) : '';
  const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9_\-~!#$%&'()@^`{}]/g, '');
  const b = clean(rawBase), e = clean(rawExt).slice(0, 3);
  const lossy = b !== rawBase.toUpperCase() || b.length > 8;
  return { base: lossy ? `${b.slice(0, 6)}~1` : b, ext: e };
}

const wrap = (text: string, width = 72): string =>
  text.split('\n').map((line) => {
    if (line.length <= width) return line;
    const indent = line.match(/^\s*(- )?/)?.[0].replace('-', ' ') ?? '';
    const out: string[] = [];
    let cur = '';
    for (const word of line.split(' ')) {
      if ((cur + ' ' + word).trimStart().length > width && cur.trim()) { out.push(cur); cur = indent + word; }
      else cur = cur ? `${cur} ${word}` : word;
    }
    if (cur) out.push(cur);
    return out.join('\n');
  }).join('\n');

const crlf = (s: string) => s.length + (s.match(/\n/g)?.length ?? 0);

function file(long: string, text?: string, size?: number, open?: Entry['open']): Entry {
  const { base, ext } = shortName(long);
  return { long, base, ext, text, size: size ?? (text ? crlf(text) : 0), open };
}

function dir(long: string, entries: Entry[]): Entry {
  const { base, ext } = shortName(long);
  return { long, base, ext, size: 0, dir: { long, entries } };
}

function projectText(p: Project): string {
  return wrap([
    `${p.name} (${p.year})`,
    '',
    p.blurb,
    '',
    ...p.details.map((d) => `- ${d}`),
    '',
    `Built with: ${p.stack.join(', ')}`,
    ...(p.live ? [`Live:       ${p.live}`] : []),
    ...(p.repo ? [`Source:     ${p.repo}`] : []),
  ].join('\n'));
}

export const EXPERIENCE_TEXT = wrap([
  ...EXPERIENCE.flatMap((e) => [
    `${e.company}, ${e.location}`,
    `${e.role}, ${e.period}`,
    ...e.bullets.map((b) => `- ${b}`),
    '',
  ]),
  `${EDUCATION.school}, ${EDUCATION.location}`,
  `${EDUCATION.degree}, ${EDUCATION.period}`,
].join('\n'));

const SKILLS_TEXT = wrap(Object.entries(SKILLS).map(([g, s]) => `${g}:\n  ${s.join(', ')}`).join('\n\n'));

const CONTACT_TEXT = [
  `Email     ${PROFILE.email}`,
  `LinkedIn  ${PROFILE.linkedin}`,
  `GitHub    ${PROFILE.github}`,
].join('\n');

export const LINKS_HTML = [
  '<HTML>',
  '<HEAD><TITLE>Links</TITLE></HEAD>',
  '<BODY>',
  '<H1>Links</H1>',
  '<UL>',
  ...LINKS.map((l) => `<LI><A HREF="${l.url}">${l.label}</A> - ${l.note}`),
  '</UL>',
  '</BODY>',
  '</HTML>',
].join('\n');

const projectsDir = dir('Projects', PROJECTS.map((p) => p.kind === 'game'
  ? file(`${p.name}.exe`, undefined, 386_048, { app: 'voidrunner' })
  : file(`${p.name.replace(/\.com$/, '')}.txt`, projectText(p), undefined, { app: 'projects', arg: p.slug })));

const myDocs = dir('My Documents', [
  projectsDir,
  file('README.txt', wrap(README), undefined, { app: 'about' }),
  file('Experience.doc', undefined, 24_576, { app: 'experience' }),
  file('Resume.pdf', undefined, 119_680, { app: 'resume' }),
  file('Skills.txt', SKILLS_TEXT),
  file('Contact.txt', CONTACT_TEXT, undefined, { app: 'contact' }),
  file('links.htm', LINKS_HTML, undefined, { app: 'internet' }),
]);

export const ROOT: Dir = {
  long: '',
  entries: [
    myDocs,
    dir('Program Files', []),
    file('COMMAND.COM', undefined, 93_890, { app: 'terminal' }),
    file('AUTOEXEC.BAT', '@ECHO OFF\nPROMPT $p$g\nSET TEMP=C:\\TEMP'),
    file('CONFIG.SYS', 'DEVICE=C:\\HIMEM.SYS\nFILES=40\nBUFFERS=30'),
  ],
};

export const HOME = ['My Documents'];

/** Find a directory entry by long or short name (case-insensitive). */
export function find(d: Dir, name: string): Entry | undefined {
  const n = name.toUpperCase().replace(/^"(.*)"$/, '$1');
  return d.entries.find((e) =>
    e.long.toUpperCase() === n
    || `${e.base}${e.ext ? `.${e.ext}` : ''}` === n
    || (!e.ext && e.base === n));
}

/** Walk a path from `cwd` (list of long names). Returns the new path, or null if not found. */
export function resolveDir(cwd: string[], path: string): string[] | null {
  let p = path.trim().replace(/^"(.*)"$/, '$1').replace(/\//g, '\\');
  if (/^c:/i.test(p)) p = p.slice(2) || '\\';
  let parts = p.startsWith('\\') ? [] : [...cwd];
  for (const seg of p.split('\\').filter(Boolean)) {
    if (seg === '.') continue;
    if (seg === '..') { parts = parts.slice(0, -1); continue; }
    const e = find(dirAt(parts)!, seg);
    if (!e?.dir) return null;
    parts = [...parts, e.long];
  }
  return parts;
}

export function dirAt(path: string[]): Dir | null {
  let d: Dir = ROOT;
  for (const seg of path) {
    const e = d.entries.find((x) => x.long === seg);
    if (!e?.dir) return null;
    d = e.dir;
  }
  return d;
}

/** Find a file by a path relative to `cwd`. */
export function findFile(cwd: string[], path: string): Entry | undefined {
  const p = path.trim().replace(/^"(.*)"$/, '$1').replace(/\//g, '\\');
  const i = p.lastIndexOf('\\');
  const dirPath = i >= 0 ? resolveDir(cwd, p.slice(0, i) || '\\') : cwd;
  if (!dirPath) return undefined;
  return find(dirAt(dirPath)!, p.slice(i + 1));
}

export const pathText = (path: string[]) => `C:\\${path.join('\\')}`;

const n = (v: number) => v.toLocaleString('en-US');
const STAMP = (() => {
  const d = UPDATED;
  const p2 = (v: number) => String(v).padStart(2, '0');
  const h = d.getHours() % 12 || 12;
  return `${p2(d.getMonth() + 1)}-${p2(d.getDate())}-${p2(d.getFullYear() % 100)}  ${String(h).padStart(2)}:${p2(d.getMinutes())}${d.getHours() < 12 ? 'a' : 'p'}`;
})();

/** DIR's listing, column for column. */
export function dirListing(path: string[]): string {
  const d = dirAt(path)!;
  const rows: string[] = [];
  const row = (base: string, ext: string, size: string, long: string) =>
    `${base.padEnd(8)} ${ext.padEnd(3)} ${size.padStart(13)} ${STAMP} ${long}`;
  if (path.length) {
    rows.push(row('.', '', '<DIR>     ', '.'), row('..', '', '<DIR>     ', '..'));
  }
  let files = 0, dirs = path.length ? 2 : 0, bytes = 0;
  for (const e of d.entries) {
    if (e.dir) { dirs++; rows.push(row(e.base, e.ext, '<DIR>     ', e.long)); }
    else { files++; bytes += e.size; rows.push(row(e.base, e.ext, n(e.size), e.long)); }
  }
  return [
    ' Volume in drive C has no label',
    ' Volume Serial Number is 2A69-1F0C',
    ` Directory of ${pathText(path)}`,
    '',
    ...rows,
    `${String(files).padStart(9)} file(s)${n(bytes).padStart(15)} bytes`,
    `${String(dirs).padStart(9)} dir(s)${'1,814,036,480'.padStart(16)} bytes free`,
  ].join('\n');
}

/** Names in a directory that start with `prefix`, for Tab completion. */
export function complete(path: string[], prefix: string): string | undefined {
  const d = dirAt(path);
  if (!d) return undefined;
  const p = prefix.toUpperCase();
  const hit = d.entries.find((e) => e.long.toUpperCase().startsWith(p));
  return hit ? (hit.long.includes(' ') ? `"${hit.long}"` : hit.long) : undefined;
}
