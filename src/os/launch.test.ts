import { describe, expect, it } from 'vitest';
import { resolveProgram } from './launch';

describe('Run box / START names', () => {
  it.each([
    ['notepad', 'about'],
    ['README.txt', 'about'],
    ['C:\\My Documents\\Resume.pdf', 'resume'],
    ['cmd', 'terminal'],
    ['command.com', 'terminal'],
    ['explorer', 'projects'],
    ['wordpad', 'experience'],
    ['EXPERI~1.DOC', 'experience'],
    ['links.htm', 'internet'],
    ['mailto:', 'contact'],
    ['mailto:someone@example.com', 'contact'],
    ['VoidRunner.exe', 'voidrunner'],
    ['"voidrunner"', 'voidrunner'],
  ])('%s opens %s', (input, app) => {
    expect(resolveProgram(input)).toEqual({ app });
  });

  it('opens web addresses in the real browser', () => {
    expect(resolveProgram('https://github.com/ammarcodes29')).toEqual({ url: 'https://github.com/ammarcodes29' });
    expect(resolveProgram('www.example.com')).toEqual({ url: 'https://www.example.com' });
  });

  it('does not know anything else', () => {
    expect(resolveProgram('format c:')).toBeNull();
    expect(resolveProgram('regedit')).toBeNull();
  });
});
