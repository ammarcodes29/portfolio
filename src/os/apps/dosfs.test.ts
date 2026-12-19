import { describe, expect, it } from 'vitest';
import { shortName, resolveDir, findFile, dirListing, complete, dirAt, HOME, pathText } from './dosfs';
import { PROJECTS } from '../../data/portfolio';

describe('8.3 short names', () => {
  it.each([
    ['README.txt', 'README', 'TXT'],
    ['Experience.doc', 'EXPERI~1', 'DOC'],
    ['My Documents', 'MYDOCU~1', ''],
    ['Program Files', 'PROGRA~1', ''],
    ['Projects', 'PROJECTS', ''],
    ['links.htm', 'LINKS', 'HTM'],
    ['AI Chatbot.txt', 'AICHAT~1', 'TXT'],
    ['VoidRunner.exe', 'VOIDRU~1', 'EXE'],
  ])('%s -> %s.%s', (long, base, ext) => {
    expect(shortName(long)).toEqual({ base, ext });
  });
});

describe('paths', () => {
  it('starts in My Documents', () => {
    expect(pathText(HOME)).toBe('C:\\My Documents');
  });
  it('resolves long, short, quoted, relative and absolute paths', () => {
    expect(resolveDir(HOME, 'Projects')).toEqual(['My Documents', 'Projects']);
    expect(resolveDir(HOME, 'projects')).toEqual(['My Documents', 'Projects']);
    expect(resolveDir([], 'MYDOCU~1')).toEqual(['My Documents']);
    expect(resolveDir([], '"My Documents"')).toEqual(['My Documents']);
    expect(resolveDir(['My Documents', 'Projects'], '..')).toEqual(['My Documents']);
    expect(resolveDir(['My Documents', 'Projects'], '\\')).toEqual([]);
    expect(resolveDir(HOME, 'C:\\Program Files')).toEqual(['Program Files']);
  });
  it('rejects missing directories and files used as directories', () => {
    expect(resolveDir(HOME, 'Nope')).toBeNull();
    expect(resolveDir(HOME, 'README.TXT')).toBeNull();
  });
  it('finds files by either name, also through a subdirectory', () => {
    expect(findFile(HOME, 'readme.txt')?.long).toBe('README.txt');
    expect(findFile(HOME, 'EXPERI~1.DOC')?.long).toBe('Experience.doc');
    expect(findFile(HOME, 'projects\\elafate.txt')?.text).toContain('elafate.com');
    expect(findFile(HOME, 'nothing.txt')).toBeUndefined();
  });
});

describe('the Projects folder', () => {
  it('has one entry per project, and the game is a program', () => {
    const d = dirAt(['My Documents', 'Projects'])!;
    expect(d.entries).toHaveLength(PROJECTS.length);
    const game = d.entries.find((e) => e.ext === 'EXE');
    expect(game?.open).toEqual({ app: 'voidrunner' });
  });
  it('project files open the project in the folder window', () => {
    const e = findFile(['My Documents', 'Projects'], 'SIGNCO~1.TXT');
    expect(e?.open).toEqual({ app: 'projects', arg: 'signconnect' });
  });
});

describe('DIR', () => {
  it('lists entries with short names, sizes and totals', () => {
    const out = dirListing(HOME);
    expect(out).toContain(' Directory of C:\\My Documents');
    expect(out).toMatch(/^PROJECTS\s+<DIR>.*Projects$/m);
    expect(out).toMatch(/^README\s+TXT\s+[\d,]+ .*README\.txt$/m);
    expect(out).toMatch(/^RESUME\s+PDF\s+119,982 /m);
    expect(out).toMatch(/file\(s\)/);
    expect(out).toMatch(/bytes free$/);
  });
  it('the root has no . and .. entries', () => {
    expect(dirListing([])).not.toMatch(/^\.\s/m);
  });
});

describe('Tab completion', () => {
  it('completes a name and quotes names with spaces', () => {
    expect(complete(HOME, 'rea')).toBe('README.txt');
    expect(complete([], 'my')).toBe('"My Documents"');
    expect(complete(HOME, 'zzz')).toBeUndefined();
  });
});
