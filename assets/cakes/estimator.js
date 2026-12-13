import { quote } from './quote.js';

const form = document.querySelector('#cake-form');
const servings = form.elements.servings;
const tiers = form.elements.tiers;
const [less, more] = form.querySelectorAll('[data-step]');
const submit = form.querySelector('.cake-submit');
const result = document.querySelector('#cake-quote');
const total = document.querySelector('#cake-total');
const summary = document.querySelector('#cake-summary');
const copyStatus = document.querySelector('#cake-copy-status');
const copyText = document.querySelector('#cake-copy-text');
const error = form.querySelector('.cake-error');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const examples = {
  classic: ['raspberry', 'A simple cream finish'],
  drip: ['chocolate', 'Chocolate drip'],
  floral: ['floral', 'Flowers in buttercream'],
  themed: ['butterfly', 'A custom theme']
};
let catalogue;
let pending;

function updateSize() {
  const count = servings.valueAsNumber;
  less.disabled = count <= Number(servings.min);
  more.disabled = count >= Number(servings.max);
  tiers.disabled = !(count >= 16);
  if (tiers.disabled && tiers.checked) tiers.checked = false;
}

function updateExample() {
  const [slug, caption] = examples[form.elements.finish.value];
  const photo = document.querySelector('#cake-photo');
  const source = document.querySelector(`.creation img[src$="/${slug}-cake-480.webp"]`);
  if (source) {
    const link = source.closest('a');
    if (photo.src !== link.href) photo.src = link.href;
    photo.alt = source.alt;
  }
  document.querySelector('#cake-caption').textContent = caption;
}

function setBusy(value) {
  submit.setAttribute('aria-busy', String(value));
  submit.setAttribute('aria-disabled', String(value));
  submit.querySelector('.cake-idle').hidden = value;
  submit.querySelector('.cake-mixing').hidden = !value;
}

for (const button of [less, more]) {
  button.addEventListener('click', () => {
    if (button === less) servings.stepDown();
    else servings.stepUp();
    servings.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
form.addEventListener('input', event => {
  if (event.target === servings) updateSize();
  if (event.target.name === 'finish') updateExample();
  error.textContent = '';
  if (pending) {
    pending.abort();
    pending = null;
    setBusy(false);
  }
});

async function loadPrices(signal) {
  if (catalogue) return catalogue;
  const response = await fetch(new URL('./prices.json', import.meta.url), { signal, cache: 'no-cache' });
  if (!response.ok) throw new Error('Prices unavailable');
  return response.json();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (pending) return;
  const controller = new AbortController();
  pending = controller;
  const timeout = setTimeout(() => controller.abort(), 8000);
  error.textContent = '';
  setBusy(true);
  try {
    const [data] = await Promise.all([
      loadPrices(controller.signal),
      new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 0 : 950))
    ]);
    if (controller.signal.aborted) return;
    const order = Object.fromEntries(new FormData(form));
    order.servings = servings.valueAsNumber;
    const { low, high } = quote(data, order);
    catalogue = data;
    const choice = name => form.querySelector(`input[name="${name}"]:checked`).labels[0].textContent.trim();
    const tax = data.vatIncluded ? ' incl. VAT' : '';
    const description = [
      `${order.servings} servings`, order.tiers ? 'Two tiers' : 'One tier',
      `${choice('sponge')} sponge`, `${choice('filling')} filling`,
      examples[order.finish][1], order.lettering && 'Piped message', choice('handover')
    ].filter(Boolean).join(' · ');
    total.textContent = `€${low}–€${high}`;
    total.setAttribute('aria-label', `Estimated total €${low} to €${high}${tax}`);
    result.querySelector('.eyebrow').textContent = 'ESTIMATED TOTAL' + (data.vatIncluded ? ' · INCL. VAT' : '');
    summary.textContent = description;
    copyText.value = `Hi Hanieh! I’d like to ask about a cake.\n${description}\nWebsite estimate: ${total.textContent}${tax}.\nCelebration date: `;
    form.hidden = true;
    result.hidden = false;
    total.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  } catch {
    if (pending === controller) error.textContent = 'We couldn’t load the prices. Please try again or ask Hanieh below.';
  } finally {
    clearTimeout(timeout);
    if (pending === controller) {
      pending = null;
      setBusy(false);
    }
  }
});

document.querySelector('#edit-cake').addEventListener('click', () => {
  copyText.hidden = true;
  copyStatus.textContent = '';
  result.hidden = true;
  form.hidden = false;
  servings.focus({ preventScroll: true });
  form.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
});

document.querySelector('#copy-cake').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copyText.value);
    copyStatus.textContent = 'Copied. Paste into Instagram and add your date.';
  } catch {
    copyStatus.textContent = 'Select and copy your details below.';
    copyText.hidden = false;
    copyText.focus();
    copyText.select();
  }
});

updateSize();
updateExample();
form.hidden = false;
document.querySelector('.cake-fallback').hidden = true;
