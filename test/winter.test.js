import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPage, resetRoot } from './page.js';

// Loads winter.js on the given local date and returns the DOMContentLoaded handler it registered, if any.
// The handler is called directly rather than by dispatching the event, so handlers from earlier tests don't run again.
const runOn = async (year, month, day) => {
  vi.setSystemTime(new Date(year, month - 1, day));
  const addEventListener = vi.spyOn(document, 'addEventListener');
  vi.resetModules();
  await import('../public/winter.js');
  const call = addEventListener.mock.calls.find(([type]) => type === 'DOMContentLoaded');
  return call?.[1];
};

describe('winter.js', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    loadPage('index.html');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetRoot();
  });

  it.each([
    ['1 December', 2026, 12, 1],
    ['Christmas Day', 2026, 12, 25],
    ['New Year’s Eve', 2026, 12, 31],
    ['New Year’s Day', 2027, 1, 1],
    ['Twelfth Night', 2027, 1, 6],
  ])('hangs the lights on %s', async (_, year, month, day) => {
    const hangLights = await runOn(year, month, day);

    expect(document.documentElement.classList.contains('is-winter')).toBe(true);
    hangLights();
    const lights = document.body.firstElementChild;
    expect(lights.matches('ul.lights')).toBe(true);
    expect(lights.getAttribute('aria-hidden')).toBe('true');
    expect(lights.children).toHaveLength(80);
  });

  it.each([
    ['30 November', 2026, 11, 30],
    ['7 January', 2027, 1, 7],
    ['midsummer', 2027, 6, 21],
  ])('leaves the page alone on %s', async (_, year, month, day) => {
    const hangLights = await runOn(year, month, day);

    expect(document.documentElement.classList.contains('is-winter')).toBe(false);
    expect(hangLights).toBeUndefined();
    expect(document.querySelector('.lights')).toBeNull();
  });
});
