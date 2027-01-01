// 两种试种薯共用商品薯投入。预约只锁种薯和底肥，生长期间的追肥另从余库领取。
import { productById, recipeById, LOOP_OFFSETS } from './products.js';

const quantity = id => recipeById('potato-field').inputs.find(row => row.id === id).qty;
const seedNeed = quantity('seed'), fertNeed = quantity('fertilizer');
const seedPrice = productById('seed').buyPrice, fertPrice = productById('fertilizer').buyPrice;
const offset = LOOP_OFFSETS.frassToFert;
const clamp = (n, cap) => Math.max(0, Math.min(n || 0, cap));
export function basalPlan(available) {
  const frass = clamp(available, offset.frassPerFullOffset);
  const cap = offset.maxFraction;
  const cover = offset.frassPerFullOffset > 0 ? frass / offset.frassPerFullOffset * cap : 0;
  return { fromFert: fertNeed - cover, frass, cover, cap };
}

function receipt(stock) {
  const { fromFert, frass } = basalPlan(stock.frass);
  const seed = clamp(stock.seed, seedNeed);
  const fertilizer = clamp(stock.fertilizer, fromFert);
  const paid = Math.round((seedNeed - seed) * seedPrice + (fromFert - fertilizer) * fertPrice);
  return { seed, fertilizer, frass, paid };
}

export function validReceipt(row) {
  const canonical = receipt(row);
  return Object.keys(canonical).every(k => Number.isFinite(row[k]) && row[k] === canonical[k]);
}

// 依点选顺序分配，不随开工日变化。每格保留自己的实物和订单金额，可独立撤回。
export function quoteInputs(count, inventory, recycle = true) {
  const left = { seed: inventory.seed, fertilizer: inventory.fertilizer, frass: recycle ? inventory.frass : 0 };
  const tickets = [];
  let seed = 0, fertilizer = 0, frass = 0, paid = 0, cover = 0;
  for (let i = 0; i < count; i++) {
    const t = receipt(left);
    tickets.push(t);
    for (const k of ['seed','fertilizer','frass']) left[k] -= t[k];
    seed += t.seed;
    fertilizer += t.fertilizer;
    frass += t.frass;
    paid += t.paid;
    cover += basalPlan(t.frass).cover;
  }
  return { tickets, paid, seed, fertilizer, frass, cover,
    buySeed: count * seedNeed - seed, buyFert: count * fertNeed - cover - fertilizer };
}

export function takeInputs(field, ticket, inventory, wallet) {
  for (const k of ['seed','fertilizer','frass']) inventory[k] -= ticket[k];
  wallet.revenue -= ticket.paid;
  field.inputs = ticket;
}

export function refundInputs(field, inventory, wallet) {
  if (!field.inputs) return; // 旧预约从未扣料
  for (const k of ['seed','fertilizer','frass']) inventory[k] += field.inputs[k];
  wallet.revenue += field.inputs.paid;
  delete field.inputs;
}
