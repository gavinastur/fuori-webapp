// Winter: hangs fairy lights across the top of every page from 1 December to Twelfth Night (6 January),
// in the visitor's local time.
// Loaded in <head> without defer, so .is-winter is set before first paint and the masthead makes room for
// the lights straight away. The lights themselves are positioned over the page, so adding them later moves nothing.

const BULBS = 80;

const isWinter = (date: Date) => date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);

const hangLights = () => {
  const lights = document.createElement('ul');
  lights.className = 'lights';
  lights.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < BULBS; i++) {
    lights.append(document.createElement('li'));
  }
  document.body.prepend(lights);
};

if (isWinter(new Date())) {
  document.documentElement.classList.add('is-winter');
  document.addEventListener('DOMContentLoaded', hangLights);
}
