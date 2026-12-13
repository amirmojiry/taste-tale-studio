import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { quote } from '../assets/cakes/quote.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const html = await read('index.html');
const json = await read('assets/cakes/prices.json');
const catalogue = JSON.parse(json);
assert.deepEqual(Object.keys(catalogue).sort(), ['prices', 'vatIncluded']);
assert.equal(typeof catalogue.vatIncluded, 'boolean');
const choices = name => [...html.matchAll(new RegExp(`type="radio" name="${name}" value="([^"]+)"`, 'g'))].map(m => m[1]);
const sponges = choices('sponge');
const fillings = choices('filling');
const finishes = choices('finish');
const handovers = choices('handover');
assert.deepEqual([sponges.length, fillings.length, finishes.length, handovers.length], [2, 3, 4, 2]);
assert.match(html, /name="servings"[^>]+min="6" max="30" step="1"/);
assert.match(html, /name="tiers"/);
assert.match(html, /name="lettering"/);
const rows = Object.entries(catalogue.prices);
assert.equal(rows.length, sponges.length * fillings.length * finishes.length * handovers.length * 4);
for (const [key, values] of rows) {
  assert.equal(values.length, 25);
  for (const [index, amount] of values.entries()) {
    if (key.includes('/double/') && index < 10) assert.equal(amount, null);
    else assert(Number.isSafeInteger(amount) && amount > 0);
  }
}

let checked = 0;
for (const sponge of sponges) for (const filling of fillings)
for (const finish of finishes) for (const handover of handovers)
for (const tiers of [false, true]) for (const lettering of [false, true]) {
  const order = { sponge, filling, finish, handover, tiers, lettering };
  let last = 0;
  for (let servings = tiers ? 16 : 6; servings <= 30; servings++) {
    const { low, high } = quote(catalogue, { ...order, servings });
    assert(low > 0 && high > low && low >= last);
    last = low;
    checked++;
  }
}
const sample = { sponge: 'vanilla', filling: 'banana', finish: 'classic', handover: 'pickup', servings: 8 };
const synthetic = { prices: { 'vanilla/banana/classic/single/plain/pickup': [0, 0, 100] } };
assert.deepEqual(quote(synthetic, sample), { low: 95, high: 105 });
for (const change of [{ servings: 5 }, { servings: 31 }, { servings: 9.5 }, { servings: NaN }, { tiers: true }, { sponge: 'unknown' }]) {
  assert.throws(() => quote(catalogue, { ...sample, ...change }), RangeError);
}
const bytes = async path => gzipSync(await read('assets/cakes/' + path)).length;
const js = await bytes('estimator.js') + await bytes('quote.js');
const css = await bytes('estimator.css');
const prices = gzipSync(json).length;
assert(js < 4000 && css < 3500 && prices < 9000, 'Check cake estimator transfer size');
console.log(`Verified ${checked} cake estimates and invalid selections. Estimator gzip: JS ${js} B, CSS ${css} B, prices on demand ${prices} B.`);
