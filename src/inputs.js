// 各作物独立领苗、种子或种薯，底肥共用。生长期间的追肥另从余库领取。
import { productById, recipeById, LOOP_OFFSETS } from './products.js';

import { TRANSPLANT } from './field-tools.js';

const fertPrice = productById('fertilizer').buyPrice;
const fertNeed = recipeById('potato-field').inputs.find(i => i.id === 'fertilizer').qty;
function seedFor(cropId, dense = false) {
  const byCrop = {soy:'soy-field', cabbage:'cabbage-field', feed_barley:'barley-field'};
  const recipe = recipeById(byCrop[cropId] || 'potato-field');
  const seed = recipe.inputs.find(i => i.id !== 'fertilizer');
  return dense && cropId === 'cabbage' ? { ...seed, qty: seed.qty * TRANSPLANT.dose } : seed;
}
const offset = LOOP_OFFSETS.frassToFert;
const clamp = (n, cap) => Math.max(0, Math.min(n || 0, cap));
export function basalPlan(available) {
  const frass = clamp(available, offset.frassPerFullOffset);
  const cap = offset.maxFraction;
  const cover = offset.frassPerFullOffset > 0 ? frass / offset.frassPerFullOffset * cap : 0;
  return { fromFert: fertNeed - cover, frass, cover, cap };
}

function receipt(stock, { id, qty: seedNeed }) {
  const seedPrice = productById(id).buyPrice;
  const { fromFert, frass } = basalPlan(stock.frass);
  const seed = clamp(stock.seed, seedNeed);
  const fertilizer = clamp(stock.fertilizer, fromFert);
  const paid = Math.round((seedNeed - seed) * seedPrice + (fromFert - fertilizer) * fertPrice);
  return { seed, fertilizer, frass, paid, ...(id === 'seed' ? {} : { seedId: id }) };
}

export function validReceipt(row, cropId) {
  if ('dense' in Object(row) && (cropId !== 'cabbage' || row.dense !== true)) return false;
  const seed = seedFor(cropId, row.dense);
  if ((row.seedId ?? 'seed') !== seed.id) return false;
  const canonical = receipt(row, seed);
  return ['seed','fertilizer','frass','paid'].every(k => Number.isFinite(row[k]) && row[k] === canonical[k]);
}

// 依点选顺序分配，不随开工日变化。每格保留自己的实物和订单金额，可独立撤回。
export function quoteInputs(count, inventory, recycle = true, cropId = 'lastika', dense = false) {
  const grain = seedFor(cropId, dense);
  const left = { seed: inventory[grain.id] ?? 0, fertilizer: inventory.fertilizer, frass: recycle ? inventory.frass : 0 };
  const tickets = [];
  let seed = 0, fertilizer = 0, frass = 0, paid = 0, cover = 0;
  for (let i = 0; i < count; i++) {
    const t = receipt(left, grain);
    if (dense && cropId === 'cabbage') t.dense = true;
    tickets.push(t);
    for (const k of ['seed','fertilizer','frass']) left[k] -= t[k];
    seed += t.seed;
    fertilizer += t.fertilizer;
    frass += t.frass;
    paid += t.paid;
    cover += basalPlan(t.frass).cover;
  }
  return { tickets, paid, seed, fertilizer, frass, cover,
    seedName: productById(grain.id).nameZh, buySeed: count * grain.qty - seed, buyFert: count * fertNeed - cover - fertilizer };
}

export function takeInputs(field, ticket, inventory, wallet) {
  inventory[ticket.seedId ?? 'seed'] -= ticket.seed;
  inventory.fertilizer -= ticket.fertilizer;
  inventory.frass -= ticket.frass;
  wallet.revenue -= ticket.paid;
  field.inputs = ticket;
}

export function refundInputs(field, inventory, wallet) {
  if (!field.inputs) return; // 旧预约从未扣料
  inventory[field.inputs.seedId ?? 'seed'] += field.inputs.seed;
  inventory.fertilizer += field.inputs.fertilizer;
  inventory.frass += field.inputs.frass;
  wallet.revenue += field.inputs.paid;
  delete field.inputs;
}
