// 农场的一次连续作业。持久化数据不引用场景、DOM、回调或已经发过的事件。
import { JOBS, PLANT_CROPS, PREP_RECIPES, requestPrep, setNextCrop } from './framework-b.js';

import { canBale } from './straw.js';
import { validReceipt } from './inputs.js';
import { CONTRACT, makeContractRig } from './contract.js';

export const SAVE_KEY = 'ringsheaf.gpt.parallel.farm.v25';
export const PREVIOUS_SAVE = 'ringsheaf.gpt.parallel.farm.v24';
export function readFarmSave(storage) {
  return storage.getItem(SAVE_KEY) ?? storage.getItem(PREVIOUS_SAVE) ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v23') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v22') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v21') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v20') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v19') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v18') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v17') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v16') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v15') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v14') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v13') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v12') ?? storage.getItem('ringsheaf.gpt.parallel.farm.v11') ?? storage.getItem('ringsheaf.gpt.parallel.farm.v10') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v9') ?? storage.getItem('ringsheaf.gpt.parallel.farm.v8') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v7') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v6') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v5') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v4') ??
    storage.getItem('ringsheaf.gpt.parallel.farm.v3') ?? storage.getItem('ringsheaf.gpt.parallel.farm.v2') ?? storage.getItem('ringsheaf.gpt.parallel.farm.v1');
}

export function startSeason(farm, id, cropId = 'lastika') {
  const field = farm.fields.get(id);
  if (!field || field.defer || field.plant || field.prep || field.lock || field.nextCrop) return { ok: false };
  const crop = PLANT_CROPS[cropId];
  if (!Object.hasOwn(PLANT_CROPS, cropId)) return { ok: false, reason: 'crop' };
  if (!crop?.grounds.includes('general') && !crop?.grounds.includes(field.ground)) return { ok: false };
  if (!crop.grounds.includes(field.ground)) {
    if (field.ground !== 'raw') return { ok: false };
    const prep = requestPrep(farm, id, 'clear_general');
    if (!prep.ok) return prep;
  }
  return setNextCrop(farm, id, cropId);
}

export function captureSeason(farm, rigs, trusses) {
  return {
    version: 1,
    seq: farm.seq,
    fields: [...farm.fields.values()].map(({ moisture, ...unit }) => unit),
    queue: farm.queue,
    orders: farm.orders,
    machines: farm.machines,
    ...(farm.contract ? { contract: { x: farm.contract.x, z: farm.contract.z, ang: farm.contract.ang,
      parkX: farm.contract.parkX, parkZ: farm.contract.parkZ } } : {}),
    vehicles: rigs.filter(r => r.bDrive || r.kind === 'plow').map(r => ({
      id: r.id, machineId: r.machineId, x: r.x, z: r.z, ang: r.ang,
      kind: r.kind, bWidth: r.bWidth, role: r.role, caps: r.caps,
    })),
    trusses: trusses.filter(r => r.phase !== 'park'),
  };
}

// 先检查关联，再恢复。未知版本、工坊已删的阶段等情况保留原档，不能当作新开局覆盖。
export function validSeason(s) {
  if (s?.version !== 1 || !Number.isSafeInteger(s.seq) || s.seq < 1) return false;
  if (![s.fields, s.queue, s.orders, s.machines, s.vehicles, s.trusses].every(Array.isArray)) return false;
  const ids = new Set(s.fields.map(f => f.id));
  const machines = new Set(s.machines.map(m => m.id));
  const drives = new Set(s.vehicles.map(r => r.machineId));
  if (s.contract) {
    const { x, z, ang, parkX, parkZ } = s.contract;
    const lifter = s.machines.find(m => m.id === CONTRACT.id);
    if (![x,z,ang,parkX,parkZ].every(Number.isFinite) || !lifter?.contracted ||
      lifter.caps?.length !== 1 || lifter.caps[0] !== '收割' || drives.has(CONTRACT.id)) return false;
    if (s.orders.some(o => o.machineId === CONTRACT.id &&
      (o.jobId !== 'harvest' || !s.fields.some(f => f.id === o.fieldId && f.serviceFee)))) return false;
    drives.add(CONTRACT.id);
  } else if (machines.has(CONTRACT.id)) return false;
  if (ids.size !== s.fields.length || machines.size !== s.machines.length) return false;
  for (const f of s.fields) {
    if (f.bale != null && (f.bale !== true || (f.plant?.cropId ?? f.defer?.cropId ?? f.nextCrop) !== 'feed_barley' ||
        (f.plant?.stored && !canBale(f)))) return false;
    if (f.lastSeason?.baled != null && (f.lastSeason.baled !== true || f.lastSeason.crop !== 'feed_barley' ||
        f.lastSeason.outcome !== 'stored')) return false;
    if (f.inputs != null && (!validReceipt(f.inputs, f.plant?.cropId ?? f.defer?.cropId ?? f.nextCrop) || !(f.defer || f.prep || f.plant || f.nextCrop))) return false;
    if (f.lastSeason?.inputs != null && !validReceipt(f.lastSeason.inputs, f.lastSeason.crop)) return false;
    if (f.serviceFee != null && (!s.contract || f.serviceFee !== CONTRACT.fee || !(f.defer || f.prep || f.plant || f.nextCrop))) return false;
    if (!Number.isFinite(f.soil?.moisture) || !Number.isFinite(f.soil.day)) return false;
    if (f.defer && !Object.hasOwn(PLANT_CROPS, f.defer.cropId ?? 'lastika')) return false;
    if (f.defer && (!Number.isFinite(f.defer.seconds) || f.defer.seconds < 0)) return false;
    if (f.lock && !s.orders.some(o => o.id === f.lock && o.fieldId === f.id)) return false;
    if (f.prep && !PREP_RECIPES[f.prep.recipeId]) return false;
    if (f.plant) {
      const crop = PLANT_CROPS[f.plant.cropId];
      if (!crop || (crop.graph.entry.job !== f.plant.stageId && !crop.stages.some(t => t.id === f.plant.stageId))) return false;
    }
  }
  const known = item => ids.has(item.fieldId) && !!JOBS[item.jobId] &&
    (item.jobId !== 'bale' || item.lane === 'plant' && canBale(s.fields.find(f=>f.id===item.fieldId)));
  return s.queue.every(known)
    && s.vehicles.every(r => machines.has(r.machineId) && [r.x, r.z, r.ang].every(Number.isFinite))
    && s.orders.every(o => known(o) && drives.has(o.machineId) && o.progress >= 0 && o.progress <= 1
      && ['work', 'cruise', 'turn'].includes(o.phase) && o.pose && (!o.hitchId || machines.has(o.hitchId)))
    && s.trusses.every(r => Number.isFinite(r.u) && (r.phase === 'return' || (r.job && known(r.job))));
}

export function restoreSeason(farm, rigs, s) {
  if (!validSeason(s) || s.fields.length !== farm.fields.size || s.fields.some(f => !farm.fields.has(f.id))) return false;
  if (s.vehicles.length !== rigs.length || s.vehicles.some(v => !rigs.some(r => r.id === v.id && r.kind === v.kind))) return false;
  for (const row of s.fields) Object.assign(farm.fields.get(row.id), row);
  farm.seq = s.seq;
  farm.queue = s.queue;
  farm.orders = s.orders;
  farm.machines = s.machines;
  if (s.contract) {
    const {x,z,ang,parkX,parkZ} = s.contract;
    farm.contract = { ...makeContractRig({x:parkX,z:parkZ}), x,z,ang };
  } else delete farm.contract;
  for (const row of s.vehicles) {
    const rig = rigs.find(r => r.id === row.id);
    Object.assign(rig, row, { bDrive: row.kind !== 'plow', route: null, routeKey: '', ri: 0, navFail: '' });
  }
  return true;
}
