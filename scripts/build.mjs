// Builds the site into dist/ for Firebase Hosting.
// Copies public/, minifies the CSS and JS with esbuild under content-hashed names (styles.ABCD1234.css), and points the
// HTML at them. A hashed file can be cached for a year, because any change to it gives it a new name.
// Usage: npm run build

import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { build as esbuild } from 'esbuild';

// Files the HTML links to that get hashed. Everything else in public/ is copied as it is: the favicon, social image,
// robots.txt and sitemap.xml are fetched by fixed URLs from outside the site, so their names must not change.
export const ASSETS = ['styles.css', 'winter.js', 'theme-toggle.js', 'put-it-back.js'];

// Returns a map of each asset's URL to its hashed URL, e.g. /styles.css -> /styles.ABCD1234.css.
export const build = async ({ from = 'public', to = 'dist' } = {}) => {
  await rm(to, { recursive: true, force: true });
  await cp(from, to, { recursive: true, filter: (source) => !ASSETS.includes(relative(from, source)) });

  // No bundling: the scripts import nothing. Without a format, esbuild leaves winter.js a classic script, which it
  // must stay, because it runs in <head> before first paint.
  const { metafile } = await esbuild({
    entryPoints: ASSETS.map((asset) => join(from, asset)),
    outdir: to,
    entryNames: '[name].[hash]',
    minify: true,
    metafile: true,
    logLevel: 'warning',
  });

  const urls = new Map();
  for (const [output, { entryPoint }] of Object.entries(metafile.outputs)) {
    if (entryPoint) {
      urls.set(`/${relative(from, entryPoint)}`, `/${relative(to, output)}`);
    }
  }

  for (const name of await readdir(to)) {
    if (!name.endsWith('.html')) {
      continue;
    }
    const file = join(to, name);
    const html = await readFile(file, 'utf8');
    const linked = html.replace(/\b(src|href)="(\/[^"]+)"/g, (match, attribute, url) =>
      urls.has(url) ? `${attribute}="${urls.get(url)}"` : match,
    );
    await writeFile(file, linked);
  }

  return urls;
};

if (import.meta.main) {
  const urls = await build();
  for (const [url, hashed] of urls) {
    console.log(`${url} -> ${hashed}`);
  }
}
