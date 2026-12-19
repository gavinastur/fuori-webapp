// Test helpers: puts a real page's markup into the test document, so the scripts are tested against the HTML visitors get.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Replaces the document body with the body of a page in public/. Script tags are dropped: each test loads the script it needs.
// The path is built from the working directory (npm runs tests from the project root), not with new URL(..., import.meta.url):
// happy-dom replaces the global URL, which resolves it against a web address instead of the file system.
export const loadPage = (name: string) => {
  const html = readFileSync(join(process.cwd(), 'public', name), 'utf8');
  const body = (html.match(/<body>([\s\S]*)<\/body>/) as RegExpMatchArray)[1];
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '');
};

// Returns the element for a selector, or fails the test if the page has none.
export const find = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Nothing matches ${selector}`);
  }
  return element;
};

// Clears anything a script set on <html>, so tests don't leak into each other.
export const resetRoot = () => {
  document.documentElement.removeAttribute('class');
  delete document.documentElement.dataset.theme;
};
