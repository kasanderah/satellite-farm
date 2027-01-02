// 只使用平面单元 ID。批次是单元上的一次性排种，日期按模拟秒递减。
import { harvestDue, JOBS, PLANT_CROPS, growthAge, cycleDays } from './framework-b.js';
import { CONTRACT, hireLifter } from './contract.js';
import { isTransplant } from './field-tools.js';
import { takeInputs, quoteInputs } from './inputs.js';
import { startSeason } from './season.js';
import { DAY_SECONDS } from './world-clock.js';

export const GAP_DAYS = 15;
export function readyToPlant(farm, field, cropId = 'lastika') {
  if (!field || field.inputs || field.defer || field.prep || field.plant || field.nextCrop || field.lock || field.manual?.length) return false;
  if (!Object.hasOwn(PLANT_CROPS, cropId)) return false;
  if (!PLANT_CROPS[cropId].grounds.includes(field.ground === 'raw' ? 'general' : field.ground)) return false;
  return !farm.orders.some(o => o.fieldId === field.id) && !farm.queue.some(q => q.fieldId === field.id);
}

export function bookBatch(farm, ids, offsets, crop, hire, wallet, pad, inventory, recycle = true, bale = false, dense = false) {
  if (dense && crop !== 'cabbage') return false;
  if (bale && crop !== 'feed_barley') return false;
  if (hire && (farm.contract || !pad)) return false;
  const cost = hire ? CONTRACT.fee * ids.length : 0;
  const quote = quoteInputs(ids.length, inventory, recycle, crop, dense);
  if (!(wallet.revenue >= cost + quote.paid)) return false;
  if (!planBatch(farm, ids, offsets, crop)) return false;
  ids.forEach((id, i) => takeInputs(farm.fields.get(id), quote.tickets[i], inventory, wallet));
  if (bale) for (const id of ids) farm.fields.get(id).bale = true;
  if (hire) hireLifter(farm, ids, wallet, pad, cost);
  return true;
}


export function planBatch(farm, ids, spaced, cropId = 'lastika') {
  const offsets = Array.isArray(spaced) ? spaced : ids.map((_, i) => spaced ? i * GAP_DAYS : 0);
  if (offsets.length !== ids.length || offsets.some(day => !Number.isInteger(day) || day < 0 || day > 360)) return false;
  if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !readyToPlant(farm, farm.fields.get(id), cropId))) return false;
  const batch = farm.seq++;
  ids.forEach((id, index) => {
    const unit = farm.fields.get(id);
    unit.defer = { batch, index, cropId, seconds: offsets[index] * DAY_SECONDS };
  });
  runBatch(farm, 0);
  return true;
}

export function runBatch(farm, dt) {
  const ready = [];
  for (const unit of farm.fields.values()) {
    if (!unit.defer) continue;
    unit.defer.seconds = Math.max(0, unit.defer.seconds - dt);
    // 连续转弯会把整数秒拆成很多小段，只消除浮点尾差。
    const nearest = Math.round(unit.defer.seconds);
    if (Math.abs(nearest - unit.defer.seconds) < 1e-7) unit.defer.seconds = nearest;
    if (unit.defer.seconds === 0) ready.push(unit);
  }
  // 同时到期时保留点选顺序，避免存档中单元的排列改变先后。
  ready.sort((a,b) => a.defer.batch - b.defer.batch || a.defer.index - b.defer.index);
  for (const unit of ready) {
    const ticket = unit.defer;
    delete unit.defer;
    const result = startSeason(farm, unit.id, ticket.cropId ?? 'lastika');
    if (!result.ok) unit.defer = ticket;
  }
}

export function cancelStart(unit) {
  if (!unit?.defer) return false;
  delete unit.defer;
  delete unit.bale;
  delete unit.estimate;
  return true;
}

export function cellReport(farm, field, truss, blocked) {
  const id = field.id;
  const order = farm.orders.find(o => o.fieldId === id);
  const queued = farm.queue.find(q => q.fieldId === id);
  const crop = PLANT_CROPS[field.plant?.cropId];
  const stage = crop?.stages.find(s => s.id === field.plant.stageId);
  const due = harvestDue(field);
  const record = field.lastSeason;
  const active = order || truss?.job;
  let text = field.ground === 'raw' ? '未整地' : '可播种';
  let tone = 'idle', level = 0;
  if (field.defer) {
    text = field.defer.seconds ? (field.defer.seconds / DAY_SECONDS).toFixed(1) + ' 日' : '待机具';
    tone = 'later';
  } else if (active) {
    text = isTransplant(field, active.jobId) ? (field.inputs?.dense ? '加密移栽' : '移栽') : JOBS[active.jobId]?.name || '作业';
    tone = active.jobId === 'harvest' ? 'harvest' : 'work';
    level = order?.progress ?? truss?.progress ?? 0;
  } else if (queued || field.nextCrop || field.manual?.length) {
    text = queued?.reserved ? '留机待收' : '排队';
    tone = 'later';
  } else if (stage) {
    text = stage.name;
    tone = 'crop';
    level = growthAge(field) / Math.max(1, cycleDays(crop));
  } else if (record) {
    text = record.outcome === 'rot' ? '失收' : '已收拾';
    tone = record.outcome === 'rot' ? 'loss' : 'done';
  }
  if (due <= DAY_SECONDS && !order) { text = '待抢收'; tone = 'harvest'; }
  if (blocked) { text = '路阻'; tone = 'loss'; }
  return {
    id, text, tone, level, due, record,
    cropId: field.plant?.cropId || field.nextCrop || (field.defer ? field.defer.cropId ?? 'lastika' : null),
    bale: !!field.bale, deferred: !!field.defer, inputs: field.inputs, serviceFee: field.serviceFee || 0,
    moisture: field.soil.moisture, ready: !truss && readyToPlant(farm, field),
    running: !!(field.prep || field.plant || field.defer || field.nextCrop || active || queued),
  };
}
