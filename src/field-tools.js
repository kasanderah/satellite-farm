// 同一份领料单决定栽植密度。收获入账时领料单随收成归档，下一季从常规株距开始。
import { STRAW } from './straw.js';

export const TRANSPLANT = Object.freeze({ dose: 1.25, speed: .5, origin: -4.75 });
export const isTransplant = (field, job) => job === 'sow' && field?.plant?.cropId === 'cabbage';

export function densityFactor(field) {
  if (field?.plant?.cropId !== 'cabbage') return 1;
  const ticket = field.plant.stored ? field.lastSeason?.inputs : field.inputs;
  return ticket?.dense === true ? TRANSPLANT.dose : 1;
}

// 只减慢实际落苗 / 打捆，转弯和公路速度照旧。排期、推演和真机共用。
export function workPace(machine, job, field) {
  if (job === 'bale') return machine.workSpeed * STRAW.speed;
  if (isTransplant(field, job) && densityFactor(field) > 1) return machine.workSpeed * TRANSPLANT.speed;
  return machine.workSpeed;
}
