import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRIVATE_PAGES, PRIVATE_ROOTS } from '@playpeak/shared';

const APP = join(import.meta.dirname, '..', 'app');

function pagesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return pagesUnder(full);
    return name === 'page.tsx' ? [full] : [];
  });
}

const routeOf = (file: string) =>
  `/${relative(APP, file).split(sep).slice(0, -1).join('/')}`.replace(/\/$/, '') || '/';

const privateFiles = PRIVATE_ROOTS.flatMap((root) => pagesUnder(join(APP, root)));
const fileFor = (route: string) => join(APP, route, 'page.tsx');

describe('the list of private pages', () => {
  it('names every page under a private folder, and nothing that does not exist', () => {
    expect(privateFiles.map(routeOf).sort()).toEqual(
      PRIVATE_PAGES.map((page) => page.route).sort(),
    );
  });

  it('has each page check its own access with the right guard', () => {
    for (const { route, access } of PRIVATE_PAGES) {
      const source = readFileSync(fileFor(route), 'utf8');
      const expected =
        access === 'user'
          ? 'requireUser('
          : access === 'staff'
            ? 'requireStaff('
            : `requirePermission('${access}'`;
      expect([route, source.includes(expected)]).toEqual([route, true]);
    }
  });

  it('keeps the admin layout refusing anyone signed in who is not staff', () => {
    expect(readFileSync(join(APP, 'admin', 'layout.tsx'), 'utf8')).toContain('isStaff(');
  });
});
