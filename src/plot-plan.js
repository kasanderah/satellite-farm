// 只使用平面单元 ID。批次是单元上的一次性排种，日期按模拟秒递减。
import { harvestDue, JOBS, PLANT_CROPS, growthAge, cycleDays } from './framework-b.js';
import { startSeason } from './season.js';
import { DAY_SECONDS } from './world-clock.js';

export const GAP_DAYS = 15;
export function readyToPlant(farm, field) {
  if (!field || field.defer || field.prep || field.plant || field.nextCrop || field.lock || field.manual?.length) return false;
  if (field.ground !== 'raw' && !PLANT_CROPS.lastika.grounds.includes(field.ground)) return false;
  return !farm.orders.some(o => o.fieldId === field.id) && !farm.queue.some(q => q.fieldId === field.id);
}

export function planBatch(farm, ids, spaced) {
  if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !readyToPlant(farm, farm.fields.get(id)))) return false;
  const batch = farm.seq++;
  ids.forEach((id, index) => {
    const unit = farm.fields.get(id);
    unit.defer = { batch, index, seconds: spaced ? index * GAP_DAYS * DAY_SECONDS : 0 };
  });
  runBatch(farm, 0);
  return true;
}

export function runBatch(farm, dt) {
  for (const unit of farm.fields.values()) {
    if (!unit.defer) continue;
    const ticket = unit.defer;
    ticket.seconds = Math.max(0, ticket.seconds - dt);
    if (ticket.seconds > 0) continue;
    delete unit.defer;
    const result = startSeason(farm, unit.id);
    if (!result.ok) unit.defer = ticket;
  }
}

export function cancelStart(unit) {
  if (!unit?.defer) return false;
  delete unit.defer;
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
    text = JOBS[active.jobId]?.name || '作业';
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
    id, text, tone, level, due, record, deferred: !!field.defer,
    moisture: field.soil.moisture, ready: !truss && readyToPlant(farm, field),
    running: !!(field.prep || field.plant || field.defer || field.nextCrop || active || queued),
  };
}
