import { loadPage, resetRoot } from './page.ts';

// A stand-in for matchMedia('(prefers-color-scheme: dark)') whose answer the test can change, like flipping the system setting.
const fakeSystemTheme = (dark: boolean) => {
  const listeners: (() => void)[] = [];
  const query = {
    matches: dark,
    addEventListener: (_type: string, listener: () => void) => listeners.push(listener),
  };
  vi.stubGlobal('matchMedia', () => query);
  return {
    change: (nowDark: boolean) => {
      query.matches = nowDark;
      for (const listener of listeners) {
        listener();
      }
    },
  };
};

const load = async ({ dark = false, page = 'index.html' } = {}) => {
  loadPage(page);
  const system = fakeSystemTheme(dark);
  vi.resetModules();
  await import('../src/theme-toggle.ts');
  return { system, button: document.querySelector('.theme-toggle') as HTMLButtonElement };
};

const theme = () => document.documentElement.dataset.theme;

describe('theme-toggle.js', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetRoot();
  });

  it('shows the button once the script has run', async () => {
    const { button } = await load();

    expect(button.hidden).toBe(false);
  });

  it.each(['index.html', 'privacy.html', '404.html'])('works on %s', async (page) => {
    const { button } = await load({ page });

    button.click();

    expect(theme()).toBe('dark');
  });

  it('starts from a light system setting and switches to dark and back', async () => {
    const { button } = await load({ dark: false });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(theme()).toBeUndefined();

    button.click();
    expect(theme()).toBe('dark');
    expect(button.getAttribute('aria-pressed')).toBe('true');

    button.click();
    expect(theme()).toBe('light');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('starts from a dark system setting and switches to light', async () => {
    const { button } = await load({ dark: true });
    expect(button.getAttribute('aria-pressed')).toBe('true');

    button.click();

    expect(theme()).toBe('light');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('follows the system setting until the button is pressed', async () => {
    const { button, system } = await load({ dark: false });

    system.change(true);

    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(theme()).toBeUndefined();
  });

  it('keeps the chosen theme when the system setting changes afterwards', async () => {
    const { button, system } = await load({ dark: false });
    button.click();

    system.change(false);

    expect(theme()).toBe('dark');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it('does nothing on a page without the button', async () => {
    document.body.innerHTML = '<main></main>';
    fakeSystemTheme(false);
    vi.resetModules();

    await expect(import('../src/theme-toggle.ts')).resolves.toBeDefined();
    expect(theme()).toBeUndefined();
  });
});
