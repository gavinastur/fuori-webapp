// Put it back: a small game on the 404 page. The headword "fuori luogo" (out of place) is knocked
// out of place, and the visitor puts its letters back in order by clicking or tapping them, or with the keyboard.
// Nothing runs until the button is pressed. The best time is kept in memory only, so nothing is
// stored on the visitor's device.

const word = document.querySelector('.entry__word');
const game = document.querySelector('.entry__game');
const startButton = game?.querySelector('.game__start');
const timer = game?.querySelector('.game__timer');
const status = game?.querySelector('.game__status');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const START_LABEL = 'Knock it out of place';
const MARGIN = 16;

let state = null;
let best = null;

const shuffle = (items) => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};

const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const formatTime = (ms) => `${(ms / 1000).toFixed(1)} s`;

const announce = (message) => {
  status.textContent = message;
};

// Picks a spot in the viewport that avoids the headword and the letters already placed.
const findSpot = (size, avoid) => {
  const maxX = Math.max(MARGIN, window.innerWidth - size.width - MARGIN);
  const maxY = Math.max(MARGIN, window.innerHeight - size.height - MARGIN);
  let spot = null;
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

const nextChar = () => state.text[state.next];

const highlightNextSlot = () => {
  for (const slot of state.slots) {
    slot.classList.toggle('is-next', slot.dataset.index === String(state.next));
  }
};

const skipSpaces = () => {
  while (state.next < state.text.length && state.text[state.next] === ' ') {
    state.next++;
  }
};

const place = (letter) => {
  const slot = state.slots.find((s) => s.dataset.index === String(state.next));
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

const reject = (letter) => {
  letter.classList.remove('is-wrong');
  // Restart the shake animation if the same letter is pressed twice in a row.
  void letter.offsetWidth;
  letter.classList.add('is-wrong');
  announce(`Not ${letter.textContent}. Next: ${nextChar()}.`);
};

const onLetter = (event) => {
  const letter = event.currentTarget;
  if (letter.textContent === nextChar()) {
    place(letter);
  } else {
    reject(letter);
  }
};

// Letters wobble gently around where they landed, unless the visitor prefers reduced motion.
const tick = (now) => {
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
  word.textContent = state.text;
  word.removeAttribute('aria-label');
  state.layer.remove();
  cancelAnimationFrame(state.frame);
  document.removeEventListener('keydown', onKeydown);
  window.removeEventListener('resize', onResize);
  state = null;
  startButton.textContent = START_LABEL;
};

const finish = () => {
  const time = performance.now() - state.startedAt;
  restoreWord();
  const isBest = best === null || time < best;
  best = isBest ? time : best;
  timer.textContent = formatTime(time);
  announce(
    isBest
      ? `Back in place in ${formatTime(time)}. Best this visit.`
      : `Back in place in ${formatTime(time)}. Best this visit: ${formatTime(best)}.`,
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

function onKeydown(event) {
  if (event.key === 'Escape') {
    giveUp();
  }
}

// Keep letters inside the viewport if it gets smaller.
function onResize() {
  for (const letter of state.letters) {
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
  const slots = [];
  const letters = [];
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

    const letter = document.createElement('button');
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
  word.closest('main').append(layer);

  // Start each letter on its slot, then send it somewhere else on the page.
  const avoid = [wordRect, game.getBoundingClientRect()];
  for (const letter of letters) {
    const slot = slots.find((s) => s.textContent === letter.textContent && !s.dataset.taken);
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

  state = { text, slots, letters, layer, next: 0, placed: 0, total: letters.length, startedAt: performance.now() };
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
  startButton.addEventListener('click', () => (state ? giveUp() : start()));
  game.classList.add('is-ready');
}
