// Put it back: a small game on the 404 page. The headword "fuori luogo" (out of place) is knocked
// out of place, and the visitor puts its letters back in order by clicking or tapping them, or with the keyboard.
// Nothing runs until the button is pressed. The best time is kept in memory only, so nothing is
// stored on the visitor's device.

// A module, so these names stay out of the global scope (`status` is also a window property).
export {};

type Size = { width: number; height: number };
type Rect = { left: number; top: number; right: number; bottom: number };
// A letter button, and where it wobbles around. The wobble is set when the game starts, before the letter is used.
type Letter = HTMLButtonElement & { wobble: { x: number; y: number; angle: number; phase: number } };
type State = {
  text: string;
  slots: HTMLElement[];
  letters: Letter[];
  layer: HTMLElement;
  next: number;
  placed: number;
  total: number;
  startedAt: number;
  frame: number;
};

// Any of these can be missing on a page without the game. The guard at the bottom keeps the script inert then, so the
// functions below only ever run with all of them present, and the types say so.
const word = document.querySelector<HTMLElement>('.entry__word') as HTMLElement;
const game = document.querySelector<HTMLElement>('.entry__game') as HTMLElement;
const startButton = game?.querySelector<HTMLButtonElement>('.game__start') as HTMLButtonElement;
const timer = game?.querySelector<HTMLElement>('.game__timer') as HTMLElement;
const status = game?.querySelector<HTMLElement>('.game__status') as HTMLElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const START_LABEL = 'Knock it out of place';
const MARGIN = 16;

let current: State | null = null;
let best: number | null = null;

// The game in progress. Everything that calls this runs only while a game is, so a missing one is a bug.
const running = (): State => {
  if (!current) {
    throw new Error('No game in progress');
  }
  return current;
};

const shuffle = <T>(items: T[]): T[] => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};

const overlaps = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const formatTime = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

const announce = (message: string) => {
  status.textContent = message;
};

// Picks a spot in the viewport that avoids the headword and the letters already placed.
const findSpot = (size: Size, avoid: Rect[]) => {
  const maxX = Math.max(MARGIN, window.innerWidth - size.width - MARGIN);
  const maxY = Math.max(MARGIN, window.innerHeight - size.height - MARGIN);
  let spot = { x: MARGIN, y: MARGIN };
  for (let attempt = 0; attempt < 40; attempt++) {
    const x = MARGIN + Math.random() * (maxX - MARGIN);
    const y = MARGIN + Math.random() * (maxY - MARGIN);
    spot = { x, y };
    const rect = { left: x, top: y, right: x + size.width, bottom: y + size.height };
    if (!avoid.some((other) => overlaps(rect, other))) {
      break;
    }
  }
  return spot;
};

const nextChar = () => {
  const state = running();
  return state.text[state.next];
};

const highlightNextSlot = () => {
  const state = running();
  for (const slot of state.slots) {
    slot.classList.toggle('is-next', slot.dataset.index === String(state.next));
  }
};

const skipSpaces = () => {
  const state = running();
  while (state.next < state.text.length && state.text[state.next] === ' ') {
    state.next++;
  }
};

const place = (letter: Letter) => {
  const state = running();
  const slot = state.slots.find((s) => s.dataset.index === String(state.next)) as HTMLElement;
  slot.classList.remove('is-empty', 'is-next');
  slot.classList.add('is-placed');

  // Keep keyboard focus in the game: move it to the letter after the one placed, in tab order.
  const remaining = state.letters.filter((l) => l.isConnected && l !== letter);
  const position = state.letters.indexOf(letter);
  const following = remaining.find((l) => state.letters.indexOf(l) > position) ?? remaining[0];
  const hadFocus = document.activeElement === letter;
  letter.remove();

  state.placed++;
  state.next++;
  skipSpaces();

  if (state.placed === state.total) {
    finish();
    return;
  }
  highlightNextSlot();
  if (hadFocus && following) {
    following.focus();
  }
  announce(`${state.placed} of ${state.total} back in place. Next: ${nextChar()}.`);
};

const reject = (letter: Letter) => {
  letter.classList.remove('is-wrong');
  // Restart the shake animation if the same letter is pressed twice in a row.
  void letter.offsetWidth;
  letter.classList.add('is-wrong');
  announce(`Not ${letter.textContent}. Next: ${nextChar()}.`);
};

const onLetter = (event: Event) => {
  const letter = event.currentTarget as Letter;
  if (letter.textContent === nextChar()) {
    place(letter);
  } else {
    reject(letter);
  }
};

// Letters wobble gently around where they landed, unless the visitor prefers reduced motion.
const tick = (now: number) => {
  const state = current;
  if (!state) {
    return;
  }
  timer.textContent = formatTime(now - state.startedAt);
  if (!reduceMotion.matches) {
    for (const letter of state.letters) {
      if (!letter.isConnected || !letter.classList.contains('is-landed')) {
        continue;
      }
      const { x, y, angle, phase } = letter.wobble;
      const t = now / 1000 + phase;
      letter.style.translate = `${x + Math.sin(t * 0.9) * 10}px ${y + Math.cos(t * 0.7) * 10}px`;
      letter.style.rotate = `${angle + Math.sin(t * 0.6) * 6}deg`;
    }
  }
  state.frame = requestAnimationFrame(tick);
};

const restoreWord = () => {
  const state = running();
  word.textContent = state.text;
  word.removeAttribute('aria-label');
  state.layer.remove();
  cancelAnimationFrame(state.frame);
  document.removeEventListener('keydown', onKeydown);
  window.removeEventListener('resize', onResize);
  current = null;
  startButton.textContent = START_LABEL;
};

const finish = () => {
  const time = performance.now() - running().startedAt;
  restoreWord();
  const isBest = best === null || time < best;
  best = isBest ? time : best;
  timer.textContent = formatTime(time);
  announce(
    isBest
      ? `Back in place in ${formatTime(time)}. Best this visit.`
      : `Back in place in ${formatTime(time)}. Best this visit: ${formatTime(best as number)}.`,
  );
  startButton.textContent = 'Again';
  startButton.focus();
};

const giveUp = () => {
  restoreWord();
  timer.textContent = '';
  announce('Put back where it was.');
  startButton.focus();
};

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    giveUp();
  }
}

// Keep letters inside the viewport if it gets smaller.
function onResize() {
  for (const letter of running().letters) {
    if (!letter.isConnected) {
      continue;
    }
    const maxX = Math.max(MARGIN, window.innerWidth - letter.offsetWidth - MARGIN);
    const maxY = Math.max(MARGIN, window.innerHeight - letter.offsetHeight - MARGIN);
    letter.wobble.x = Math.min(letter.wobble.x, maxX);
    letter.wobble.y = Math.min(letter.wobble.y, maxY);
    letter.style.translate = `${letter.wobble.x}px ${letter.wobble.y}px`;
  }
}

const start = () => {
  const text = word.textContent.trim();
  const wordRect = word.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'game-layer';

  // The heading keeps its accessible name while its letters are replaced by empty slots.
  word.setAttribute('aria-label', text);
  word.textContent = '';
  const slots: HTMLElement[] = [];
  const letters: Letter[] = [];
  [...text].forEach((char, index) => {
    const slot = document.createElement('span');
    slot.className = 'game-slot';
    slot.setAttribute('aria-hidden', 'true');
    slot.dataset.index = String(index);
    slot.textContent = char;
    word.append(slot);
    if (char === ' ') {
      return;
    }
    slot.classList.add('is-empty');
    slots.push(slot);

    const letter = document.createElement('button') as Letter;
    letter.type = 'button';
    letter.className = 'game-letter';
    letter.textContent = char;
    letter.setAttribute('aria-label', `Letter ${char}`);
    letter.addEventListener('click', onLetter);
    letters.push(letter);
  });

  // Shuffle so the tab order doesn't spell the answer.
  shuffle(letters);
  layer.append(...letters);
  (word.closest('main') as HTMLElement).append(layer);

  // Start each letter on its slot, then send it somewhere else on the page.
  const avoid: Rect[] = [wordRect, game.getBoundingClientRect()];
  for (const letter of letters) {
    const slot = slots.find((s) => s.textContent === letter.textContent && !s.dataset.taken) as HTMLElement;
    slot.dataset.taken = 'true';
    const from = slot.getBoundingClientRect();
    const size = { width: letter.offsetWidth, height: letter.offsetHeight };
    const to = findSpot(size, avoid);
    avoid.push({ left: to.x, top: to.y, right: to.x + size.width, bottom: to.y + size.height });
    letter.wobble = { x: to.x, y: to.y, angle: Math.random() * 50 - 25, phase: Math.random() * 10 };
    letter.style.translate = `${from.left}px ${from.top}px`;
    letter.addEventListener('transitionend', () => letter.classList.add('is-landed'), { once: true });
  }
  for (const slot of slots) {
    delete slot.dataset.taken;
  }

  const state: State = { text, slots, letters, layer, next: 0, placed: 0, total: letters.length, startedAt: performance.now(), frame: 0 };
  current = state;
  skipSpaces();
  highlightNextSlot();

  // Apply the starting positions before scattering, otherwise the browser merges both into one
  // style change and the letters jump instead of flying out.
  layer.getBoundingClientRect();
  requestAnimationFrame(() => {
    for (const letter of letters) {
      letter.style.translate = `${letter.wobble.x}px ${letter.wobble.y}px`;
      letter.style.rotate = `${letter.wobble.angle}deg`;
      if (reduceMotion.matches) {
        letter.classList.add('is-landed');
      }
    }
  });

  document.addEventListener('keydown', onKeydown);
  window.addEventListener('resize', onResize);
  startButton.textContent = 'Give up';
  timer.textContent = formatTime(0);
  announce(`Letters scattered. Click or tap them in order, starting with ${nextChar()}. Press Escape to give up.`);
  letters[0].focus({ preventScroll: true });
  state.frame = requestAnimationFrame(tick);
};

if (word && game && startButton && timer && status) {
  startButton.addEventListener('click', () => (current ? giveUp() : start()));
  game.classList.add('is-ready');
}
