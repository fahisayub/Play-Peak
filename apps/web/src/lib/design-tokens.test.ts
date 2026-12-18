import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..');
const TOKENS_FILE = join(SRC, 'app/globals.css');

function filesIn(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return filesIn(path);
    return /\.(css|ts|tsx)$/.test(name) && !name.endsWith('.test.ts') && !name.endsWith('.test.tsx')
      ? [path]
      : [];
  });
}

/** Everything outside the `:root` token block of globals.css. */
function outsideTokenBlock(path: string): string {
  const text = readFileSync(path, 'utf8');
  if (path !== TOKENS_FILE) return text;
  const start = text.indexOf(':root {');
  const end = text.indexOf('\n}\n', start) + 3;
  return text.slice(0, start) + text.slice(end);
}

/** docs/DESIGN.md section 2: the token block is the only place literal colours, fonts and shadows are written. */
describe('design tokens', () => {
  const files = filesIn(SRC);

  it('finds the token file and the shared sources', () => {
    expect(files).toContain(TOKENS_FILE);
    expect(files.length).toBeGreaterThan(20);
  });

  it('has no literal colour outside the token block', () => {
    const offenders = files.flatMap((path) => {
      const text = outsideTokenBlock(path);
      const found = text.match(
        /#[0-9a-fA-F]{3,8}\b|(?<![A-Za-z])(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/g,
      );
      return found ? [`${relative(SRC, path)}: ${found.join(', ')}`] : [];
    });
    expect(offenders).toEqual([]);
  });

  it('names fonts only through the token variables', () => {
    const offenders = files.flatMap((path) => {
      const text = outsideTokenBlock(path);
      const found = [...text.matchAll(/font-family:\s*([^;}\n]+)/g)].filter(
        (m) => !m[1]?.trim().startsWith('var('),
      );
      return found.length ? [`${relative(SRC, path)}: ${found.map((m) => m[0]).join(', ')}`] : [];
    });
    expect(offenders).toEqual([]);
  });

  it('never animates every property', () => {
    const offenders = files.filter((path) =>
      /transition(-property)?:\s*all\b|\btransition-all\b/.test(outsideTokenBlock(path)),
    );
    expect(offenders.map((path) => relative(SRC, path))).toEqual([]);
  });

  it('gives every token the design document lists', () => {
    const css = readFileSync(TOKENS_FILE, 'utf8');
    const document = readFileSync(join(SRC, '../../../docs/DESIGN.md'), 'utf8');
    const block = document.slice(
      document.indexOf('```css'),
      document.indexOf('```', document.indexOf('```css') + 6),
    );
    const wanted = [...block.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map(
      (m) => [m[1], m[2]?.trim()] as const,
    );
    const missing = wanted.filter(([name, value]) => {
      const mine = css.match(new RegExp(`${name}:\\s*([^;]+);`, 'i'));
      return !mine || mine[1]?.trim().toLowerCase() !== value?.toLowerCase();
    });
    expect(missing.map(([name]) => name)).toEqual([]);
  });
});
