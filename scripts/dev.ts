// Dev server: builds the site, serves dist/ with the Firebase Hosting emulator, and rebuilds when public/ or src/ change.
// Refresh the browser after a rebuild. Stop with Ctrl-C, which stops the emulator too.
// Usage: npm run dev

import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import { build } from './build.ts';

const WATCHED = ['public', 'src'];

let building = false;
let changedWhileBuilding = false;

// Builds one at a time: a change that arrives mid-build triggers one more build afterwards, not an overlapping one.
const rebuild = async () => {
  if (building) {
    changedWhileBuilding = true;
    return;
  }
  building = true;
  try {
    await build();
    console.log(`Built ${new Date().toLocaleTimeString()}`);
  } catch (error) {
    // A syntax error mid-edit shouldn't stop the server: keep watching, and say what went wrong.
    console.error(error);
  }
  building = false;
  if (changedWhileBuilding) {
    changedWhileBuilding = false;
    await rebuild();
  }
};

await rebuild();

const emulator = spawn('firebase', ['emulators:start', '--only', 'hosting'], { stdio: 'inherit' });
emulator.on('exit', (code) => process.exit(code ?? 0));

// Editors save in bursts, so wait a moment after the last change.
let timer: NodeJS.Timeout | undefined;
for (const folder of WATCHED) {
  watch(folder, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 100);
  });
}
