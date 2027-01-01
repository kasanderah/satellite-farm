import { planBatch } from './plot-plan.js';
import { harvestWindow, PLANT_CROPS } from './framework-b.js';
import { DAY_SECONDS } from './world-clock.js';

export const INTERVALS = [0, 2, 5, 10, 12, 15];

// 以本批从现在到全部收拾完为一轮。未完的方案没有可比较的日均。
export const dailyYield = data => data.incomplete || !(data.days > 0) ? null : data.liters / data.days;

export function bestPlan(options, goal) {
  const score = data => goal === 'daily' ? dailyYield(data) : data.liters;
  let best = null;
  for (const option of options) {
    const { data } = option;
    if (data.incomplete || !(data.days > 0)) continue;
    if (!best || score(data) > score(best.data) ||
        (score(data) === score(best.data) && data.days < best.data.days)) best = option;
  }
  return best;
}

export const uniformDays = (count, gap) => Array.from({ length: count }, (_, n) => n * gap);

// 仅观察副本，按真实工单记下阶段边界。每隔一小段交回控制权，长计划可取消。
export function* forecast(source, ids, offsets) {
  const { farm, step } = source();
  if (!farm.preview || !planBatch(farm, ids, offsets)) throw new Error('单元已不可排种');
  const draft = new Set(ids);
  // 空闲单元不参与派机，已有作物和作业必须保留，才能看见与旧计划的冲突。
  for (const [id, u] of farm.fields) {
    if (!draft.has(id) && !u.defer && !u.prep && !u.plant && !u.nextCrop && !u.manual?.length &&
      !farm.orders.some(o => o.fieldId === id) && !farm.queue.some(o => o.fieldId === id)) farm.fields.delete(id);
  }
  const window = harvestWindow(PLANT_CROPS.lastika);
  const rows = ids.map((id, i) => {
    delete farm.fields.get(id).lastSeason;
    return { id, start: offsets[i], sow: null, green: null, open: null, close: null, cut: null,
      stored: null, done: null, liters: 0, result: 'pending', waits: false };
  });
  const other = [...farm.fields.values()].filter(f => !draft.has(f.id) && !f.plant?.stored && f.plant?.stageId !== 'rot');
  for (const f of other) delete f.lastSeason;
  const horizon = (Math.max(...offsets) + 90 + 12 * ids.length) * DAY_SECONDS;
  const stride = 24;
  let seconds = 0;
  while (seconds < horizon && rows.some(row => row.done == null)) {
    step(stride);
    seconds += stride;
    const day = seconds / DAY_SECONDS;
    for (const row of rows) {
      if (row.done != null) continue;
      const field = farm.fields.get(row.id);
      const order = farm.orders.find(o => o.fieldId === row.id);
      if (order?.jobId === 'sow') row.sow ??= day;
      if (field.plant?.clock && row.green == null) {
        row.green = day;
        if (window) {
          row.open = day + window.from;
          row.close = day + window.to;
        }
      }
      if (farm.queue.some(q => q.fieldId === row.id && q.reserved)) row.waits = true;
      if (order?.jobId === 'harvest') row.cut ??= day;
      if (field.lastSeason && row.result === 'pending') {
        row.result = field.lastSeason.outcome;
        row.liters = field.lastSeason.liters;
        row.topdress = field.lastSeason.topdress;
        row.quality = field.lastSeason.quality;
        row.baseLiters = field.lastSeason.baseLiters ?? 0;
        row.stored = day;
      }
      if (!field.plant && !field.prep && !field.defer && !field.nextCrop && !order && field.lastSeason) row.done = day;
    }
    if ((seconds / stride) % 16 === 0) yield seconds / horizon;
  }
  return {
    rows, days: seconds / DAY_SECONDS, liters: rows.reduce((s, r) => s + r.liters, 0),
    gain: rows.reduce((sum, r) => sum + (r.result === 'stored' ? r.liters - r.baseLiters : 0), 0),
    incomplete: rows.filter(r => r.done == null).length,
    losses: rows.filter(r => r.result === 'rot').length,
    waits: rows.filter(r => r.waits).length,
    otherLosses: other.filter(f => f.lastSeason?.outcome === 'rot').length,
    late: rows.filter(r => r.cut != null && r.close != null && r.close - r.cut < 0.25).length,
  };
}

export async function project(source, ids, offsets, cancelled) {
  const iterator = forecast(source, ids, offsets);
  while (!cancelled()) {
    const end = performance.now() + 8;
    do {
      const next = iterator.next();
      if (next.done) return next.value;
    } while (performance.now() < end);
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  return null;
}
