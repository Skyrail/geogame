// Flag <img> elements. One place decides the alt text, so a flag shown as a question never names its country.

export const QUESTION_LABEL = 'Flag to identify';

// A flag shown as the question: empty alt and a generic label, so nothing gives the answer away.
export const questionFlagProps = (url) => ({ url, alt: '', ariaLabel: QUESTION_LABEL, className: 'gp-flag' });
// A flag shown after the answer (beside the message): it names its country.
export const answerFlagProps = (url, name) => ({ url, alt: `Flag of ${name}`, className: 'gp-msg-flag' });
// A flag in the missed list: the name is in the same button, so the alt stays empty.
export const listFlagProps = (url) => ({ url, alt: '', className: 'ep-flag' });

export function buildFlagImg(doc, { url, alt = '', ariaLabel = null, className = '' }) {
  const img = doc.createElement('img');
  img.src = url;
  img.alt = alt;
  if (ariaLabel) {
    img.setAttribute('role', 'img'); // an empty alt would otherwise hide the label
    img.setAttribute('aria-label', ariaLabel);
  }
  if (className) img.className = className;
  img.draggable = false;
  return img;
}

// Starts loading flags so the next question has no blank flash. Does nothing outside a browser.
export function preloadFlags(urls) {
  if (typeof Image === 'undefined') return;
  for (const url of urls) new Image().src = url;
}
