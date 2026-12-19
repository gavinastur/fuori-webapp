// @vitest-environment node
// esbuild checks its own output with TextEncoder, which breaks under happy-dom, so this file runs in plain Node.

import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASSETS, build, sourceOf } from '../scripts/build.mjs';

const PAGES = ['index.html', 'privacy.html', '404.html'];

let to: string;
let urls: Map<string, string>;

const read = (name: string) => readFileSync(join(to, name), 'utf8');

describe('build', () => {
  beforeAll(async () => {
    to = mkdtempSync(join(tmpdir(), 'fuori-build-'));
    urls = await build({ to });
  });

  afterAll(() => {
    rmSync(to, { recursive: true, force: true });
  });

  it('gives every asset a content-hashed name', () => {
    expect([...urls.keys()].sort()).toEqual(ASSETS.map((asset) => `/${asset}`).sort());
    for (const [url, hashed] of urls) {
      const [name, extension] = url.slice(1).split('.');
      expect(hashed).toMatch(new RegExp(`^/${name}\\.[A-Z0-9]{8}\\.${extension}$`));
      expect(existsSync(join(to, hashed))).toBe(true);
    }
  });

  it('leaves no unhashed copies of the assets', () => {
    for (const asset of ASSETS) {
      expect(existsSync(join(to, asset))).toBe(false);
    }
  });

  it('copies everything else unchanged', () => {
    for (const name of ['favicon.svg', 'og-image.png', 'robots.txt', 'sitemap.xml']) {
      expect(readFileSync(join(to, name))).toEqual(readFileSync(join('public', name)));
    }
  });

  it.each(PAGES)('points %s at the hashed assets', (page) => {
    const html = read(page);

    for (const [url, hashed] of urls) {
      expect(html).not.toContain(`"${url}"`);
      if (readFileSync(join('public', page), 'utf8').includes(`"${url}"`)) {
        expect(html).toContain(`"${hashed}"`);
      }
    }
  });

  it.each(PAGES)('links %s only to files that exist', (page) => {
    const local = [...read(page).matchAll(/\b(?:src|href)="(\/[^"/][^"]*\.(?:css|js|svg|png))"/g)].map(([, url]) => url);

    expect(local.length).toBeGreaterThan(0);
    for (const url of local) {
      expect(existsSync(join(to, url)), url).toBe(true);
    }
  });

  it('keeps winter.js a classic script for <head>', () => {
    const winter = read(urls.get('/winter.js') as string);

    expect(winter).not.toMatch(/\b(?:import|export)\b/);
    expect(winter).toContain('is-winter');
  });

  it('minifies the assets', () => {
    for (const [url, hashed] of urls) {
      expect(statSync(join(to, hashed)).size).toBeLessThan(statSync(sourceOf(url.slice(1))).size);
    }
  });
});
