// Builds the site into dist/ for Firebase Hosting.
// Copies public/, compiles the TypeScript in src/ and minifies it and the CSS with esbuild under content-hashed names
// (styles.ABCD1234.css), and points the HTML at them. A hashed file can be cached for a year, because any change to it gives it a new name.
// Usage: npm run build

import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { build as esbuild } from 'esbuild';

// Files the HTML links to that get hashed. The scripts are linked as .js, and built from the .ts of the same name in src/. Everything else in public/ is copied as it is: the favicon, social image,
// robots.txt and sitemap.xml are fetched by fixed URLs from outside the site, so their names must not change.
export const ASSETS = ['styles.css', 'winter.js', 'theme-toggle.js', 'put-it-back.js'];

// Where an asset is built from: the CSS in public/, the scripts in src/.
type Folders = { from?: string; to?: string; scripts?: string };

export const sourceOf = (asset: string, { from = 'public', scripts = 'src' }: Folders = {}) =>
  asset.endsWith('.js') ? join(scripts, asset.replace(/\.js$/, '.ts')) : join(from, asset);

// Returns a map of each asset's URL to its hashed URL, e.g. /styles.css -> /styles.ABCD1234.css.
export const build = async ({ from = 'public', to = 'dist', scripts = 'src' }: Folders = {}) => {
  await rm(to, { recursive: true, force: true });
  await cp(from, to, { recursive: true, filter: (source) => !ASSETS.includes(relative(from, source)) });

  // No bundling: the scripts import nothing. Without a format, esbuild leaves winter.js a classic script, which it
  // must stay, because it runs in <head> before first paint.
  const { metafile } = await esbuild({
    entryPoints: ASSETS.map((asset) => sourceOf(asset, { from, scripts })),
    outdir: to,
    entryNames: '[name].[hash]',
    minify: true,
    metafile: true,
    logLevel: 'warning',
  });

  const assets = new Map(ASSETS.map((asset) => [sourceOf(asset, { from, scripts }), asset]));
  const urls = new Map<string, string>();
  for (const [output, { entryPoint }] of Object.entries(metafile.outputs)) {
    if (entryPoint) {
      urls.set(`/${assets.get(join(entryPoint))}`, `/${relative(to, output)}`);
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
