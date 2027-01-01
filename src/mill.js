// 仓库和加工厂共用一份核价单。按入仓顺序取料，跨批时以实际取出的升数加权。
import { MILL_BATCH_L, RECIPES, productById, utilityCost } from './products.js';

export const lines = RECIPES.filter(r => r.device === 'mill' && r.inputs[0]?.id === 'lastika');

export const feedLine = RECIPES.find(r => r.id === 'barley-feed');
export const workshopLines = [...lines, feedLine];
export const plannedLine = id => workshopLines.find(line=>line.id===id);
export const grainLot = feedLine.inputs[0].qty;
export const feedBatches = liters => Math.floor((liters + 1e-8) / grainLot);

// 按原粮入仓顺序卖到只剩一批。估价和执行取同一段库存，避免百分比出售吞掉尾数。
export function grainBalance(lots) {
  const total = lots.reduce((n,l) => n + (l.crop === 'feed_barley' && (!l.unit || l.unit === 'L') ? l.liters : 0), 0);
  const surplus = Math.max(0, total - grainLot);
  const sale = selectStock(lots, 'feed_barley', surplus);
  const input = selectStock(lots, 'feed_barley', grainLot);
  const cost = utilityCost(feedLine.utilities);
  const portions = feedLine.outputs[0].qty;
  const value = productById('feed').buyPrice * portions;
  return { total, surplus, sale, input, cost, portions, value, gain: input.missing ? null : value - cost - input.value };
}

export function selectStock(lots, crop, amount) {
  if (amount === 0) return { parts: [], value: 0, missing: 0, quality: 0 };
  let left = amount, quality = 0, value = 0;
  const parts = [];
  for (const lot of lots) {
    if (lot.crop !== crop || !(lot.liters > 0) || (lot.unit && lot.unit !== 'L')) continue;
    const liters = Math.min(left, lot.liters);
    const price = lot.listPrice * (liters / lot.liters);
    parts.push({ lot, liters, price });
    quality += (Number.isFinite(lot.quality) ? lot.quality : 1) * liters;
    value += price;
    left -= liters;
    if (left < 1e-8) break;
  }
  return { parts, value, missing: left < 1e-8 ? 0 : left, quality: quality / amount };
}

export const millInput = lots => selectStock(lots, 'lastika', MILL_BATCH_L);

export function millQuote(recipe, input) {
  const [out, side] = recipe.outputs;
  const product = productById(out.id);
  const cost = utilityCost(recipe.utilities);
  const bonus = Math.round((recipe.qualityBonus || 0) * Math.max(0, Math.min(1, input.quality - 1)));
  const price = product.sellPrice + bonus;
  return { product, qty: out.qty, peel: side?.qty || 0, cost, price, bonus,
    gain: input.missing ? null : Math.round(price - cost - input.value) };
}

export function takeStock(warehouse, input) {
  if (input.missing) return;
  for (const { lot, liters, price } of input.parts) {
    lot.liters -= liters;
    lot.listPrice -= price;
    if (lot.liters < 1e-8) warehouse.splice(warehouse.indexOf(lot), 1);
  }
}

export function validMillJob(job) {
  if (!job) return true;
  if (!Number.isFinite(job.startedAt) || !Number.isFinite(job.doneAt) || job.doneAt < job.startedAt) return false;
  if (!job.recipe) return Number.isFinite(job.potato) && job.potato > 0;
  if (job.recipe === feedLine.id) return job.doneAt === job.startedAt + feedLine.timeDays;
  return lines.some(r => r.id === job.recipe) && Number.isFinite(job.quality) &&
    Number.isSafeInteger(job.price) && job.price >= 0;
}
