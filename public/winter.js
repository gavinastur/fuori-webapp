// Winter: switches the fairy lights on from 1 December to Twelfth Night (6 January), in the visitor's local time.
// Loaded in <head> without defer, so the class is set before first paint and the masthead doesn't jump when the lights appear.

const isWinter = (date) => date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);

if (isWinter(new Date())) {
  document.documentElement.classList.add('is-winter');
}
