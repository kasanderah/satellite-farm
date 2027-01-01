import { selectStock } from './mill.js';

// 补给站按卫星世界日换单。已交付的班次只增不减，回拨时钟不能重复交付。
export const SUPPLY = Object.freeze({ days: 24, liters: 80, price: 12000, qualityBonus: 3000 });

export function supplyOffer(lots, day, last) {
  const cycle = Math.floor((day + 1e-9) / SUPPLY.days);
  const filled = cycle <= last;
  const next = (Math.max(cycle, last) + 1) * SUPPLY.days;
  const input = selectStock(lots, 'tuber', SUPPLY.liters);
  const bonus = input.missing ? 0 : Math.round(SUPPLY.qualityBonus * Math.max(0, Math.min(1, input.quality - 1)));
  const price = SUPPLY.price + bonus;
  return { input, cycle, filled, next, remaining: next - day, bonus, price,
    ready: !filled && !input.missing, gain: input.missing ? null : Math.round(price - input.value) };
}

// 只用当前库存与本批预计入仓量，已有其他田的未来收成不计入。
export function supplyArrival(offer, rows) {
  let need = offer.input.missing;
  if (!need) return 0;
  const lots = rows.filter(r => r.result === 'stored').sort((a,b) => a.stored - b.stored);
  for (const lot of lots) {
    need -= lot.liters;
    if (need < 1e-8) return lot.stored;
  }
  return null;
}
