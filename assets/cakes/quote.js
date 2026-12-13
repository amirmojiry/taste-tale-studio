// The public catalogue contains only rounded consumer totals. No cost inputs.
export function quote(catalogue, order) {
  const { servings, sponge, filling, finish, tiers, lettering, handover } = order;
  if (!Number.isInteger(servings) || servings < 6 || servings > 30 || (tiers && servings < 16)) {
    throw new RangeError('Unsupported cake size');
  }
  const key = [sponge, filling, finish, tiers ? 'double' : 'single', lettering ? 'written' : 'plain', handover].join('/');
  const total = catalogue.prices[key]?.[servings - 6];
  if (!Number.isSafeInteger(total) || total < 1) throw new RangeError('Unknown cake');
  const tolerance = finish === 'themed' || tiers ? 0.1 : 0.05;
  return { low: Math.round(total * (1 - tolerance)), high: Math.round(total * (1 + tolerance)) };
}
