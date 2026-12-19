// Theme toggle: the sun and moon in the masthead switch between light and dark.
// The page starts from the visitor's system setting. The choice is kept in memory only, so nothing is
// stored on the visitor's device and a reload goes back to the system setting.

// A module, so its names stay out of the global scope.
export {};

const button = document.querySelector<HTMLButtonElement>('.theme-toggle');
const root = document.documentElement;
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

// data-theme is only set once the button has been pressed; until then the system setting decides.
const isDark = () => (root.dataset.theme ?? (systemDark.matches ? 'dark' : 'light')) === 'dark';

// Pressed means dark: the button shows the sun, to switch back to light.
const sync = () => button?.setAttribute('aria-pressed', String(isDark()));

if (button) {
  button.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    sync();
  });
  systemDark.addEventListener('change', sync);
  sync();
  button.hidden = false;
}
