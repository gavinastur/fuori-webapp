import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPage } from './page.js';

// The 404 headword is "fuori luogo": 10 letters, with u and o appearing more than once.
const WORD = 'fuori luogo';
const LETTERS = [...WORD.replace(' ', '')];

let now;

const headword = () => document.querySelector('.entry__word');
const startButton = () => document.querySelector('.game__start');
const status = () => document.querySelector('.game__status').textContent;
const timer = () => document.querySelector('.game__timer').textContent;
const letterButtons = () => [...document.querySelectorAll('.game-letter')];
const press = (char) =>
  letterButtons()
    .find((letter) => letter.textContent === char)
    .click();
const pressEscape = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

// Puts every letter back, the last one at the given time in milliseconds.
const solve = (finishAt) => {
  for (const char of LETTERS.slice(0, -1)) {
    press(char);
  }
  now = finishAt;
  press(LETTERS.at(-1));
};

describe('put-it-back.js', () => {
  beforeEach(async () => {
    loadPage('404.html');
    // Control the clock, and don't run animation frames: the wobble only moves letters, and layout is all zeros here anyway.
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 1),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.resetModules();
    await import('../public/put-it-back.js');
  });

  afterEach(() => {
    // End any game still running, so its key and resize listeners are removed before the next test.
    pressEscape();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the game once the script has run', () => {
    expect(document.querySelector('.entry__game').classList.contains('is-ready')).toBe(true);
    expect(startButton().textContent).toBe('Knock it out of place');
  });

  it('scatters the letters when the button is pressed', () => {
    startButton().click();

    expect(
      letterButtons()
        .map((letter) => letter.textContent)
        .sort(),
    ).toEqual([...LETTERS].sort());
    expect(document.querySelectorAll('.game-slot.is-empty')).toHaveLength(LETTERS.length);
    expect(headword().getAttribute('aria-label')).toBe(WORD);
    expect(startButton().textContent).toBe('Give up');
    expect(timer()).toBe('0.0 s');
    expect(status()).toBe('Letters scattered. Click or tap them in order, starting with f. Press Escape to give up.');
  });

  it('marks the first slot as next', () => {
    startButton().click();

    const next = document.querySelector('.game-slot.is-next');
    expect(next.dataset.index).toBe('0');
  });

  it('puts a letter back when it is the next one', () => {
    startButton().click();

    press('f');

    expect(letterButtons()).toHaveLength(LETTERS.length - 1);
    expect(document.querySelector('.game-slot[data-index="0"]').classList.contains('is-placed')).toBe(true);
    expect(status()).toBe('1 of 10 back in place. Next: u.');
  });

  it('rejects a letter that is not the next one', () => {
    startButton().click();

    press('g');

    expect(letterButtons()).toHaveLength(LETTERS.length);
    expect(
      letterButtons()
        .find((letter) => letter.textContent === 'g')
        .classList.contains('is-wrong'),
    ).toBe(true);
    expect(status()).toBe('Not g. Next: f.');
  });

  it('skips the space between the words', () => {
    startButton().click();

    for (const char of 'fuori') {
      press(char);
    }

    expect(status()).toBe('5 of 10 back in place. Next: l.');
    expect(document.querySelector('.game-slot.is-next').dataset.index).toBe('6');
  });

  it('puts the headword back and shows the time when every letter is back', () => {
    startButton().click();

    solve(4200);

    expect(headword().textContent).toBe(WORD);
    expect(headword().hasAttribute('aria-label')).toBe(false);
    expect(document.querySelector('.game-layer')).toBeNull();
    expect(timer()).toBe('3.2 s');
    expect(status()).toBe('Back in place in 3.2 s. Best this visit.');
    expect(startButton().textContent).toBe('Again');
  });

  it('keeps the best time this visit', () => {
    startButton().click();
    solve(4200);

    now = 10_000;
    startButton().click();
    solve(15_000);

    expect(status()).toBe('Back in place in 5.0 s. Best this visit: 3.2 s.');

    now = 20_000;
    startButton().click();
    solve(22_500);

    expect(status()).toBe('Back in place in 2.5 s. Best this visit.');
  });

  it('gives up when Escape is pressed', () => {
    startButton().click();
    press('f');

    pressEscape();

    expect(headword().textContent).toBe(WORD);
    expect(document.querySelector('.game-layer')).toBeNull();
    expect(timer()).toBe('');
    expect(status()).toBe('Put back where it was.');
    expect(startButton().textContent).toBe('Knock it out of place');
  });

  it('gives up when the button is pressed during a game', () => {
    startButton().click();

    startButton().click();

    expect(headword().textContent).toBe(WORD);
    expect(status()).toBe('Put back where it was.');
  });
});
