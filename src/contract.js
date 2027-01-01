// 跨区收获机属于邻区。它有真实的路程、转弯和收割时间，只接本批田。
import { addMachine, PLANT_CROPS } from './framework-b.js';
import { CELL, cellsFromLegacyMps } from './modulus.js';
import { productById } from './products.js';

export const CONTRACT = Object.freeze({
  id: 'contract-lifter', name: '代收机', fee: 1600, cells: 3, pace: 24,
});

export function hireLifter(farm, ids, wallet, pad, cost) {
  wallet.revenue -= cost;
  for (const id of ids) farm.fields.get(id).serviceFee = CONTRACT.fee;
  const machine = addMachine(farm, {
    id: CONTRACT.id, classId: 'self', className: '自走机', integral: true,
    name: CONTRACT.name, caps: ['收割'], origin: 3.2, width: CELL * CONTRACT.cells,
    workCells: CONTRACT.pace / 60, cruiseCells: cellsFromLegacyMps(24),
    energy: 'electric', energyKwh: 260, powerOutKw: 120,
  });
  machine.contracted = true;
  farm.contract = makeContractRig(pad);
}

export function makeContractRig({x, z}) {
  return { id: -1, kind: CONTRACT.id, machineId: CONTRACT.id, bDrive: true, label: CONTRACT.name,
    bWidth: CELL * CONTRACT.cells, parkX: x, parkZ: z, x, z, ang: -Math.PI / 2, ri: 0, busy: false };
}

// 末单结束后沿路返回接驳位。返程路阻不再锁住下一批委托。
export function releaseContract(farm) {
  const rig = farm.contract;
  if (!rig || farm.orders.some(o => o.machineId === rig.machineId)) return;
  for (const f of farm.fields.values()) if (f.serviceFee) return;
  if (!rig.navFail && Math.hypot(rig.x - rig.parkX, rig.z - rig.parkZ) > 1.2) return;
  farm.machines = farm.machines.filter(m => m.id !== rig.machineId);
  delete farm.contract;
}

// 只比较本批相同开工日的原料牌价差，不假定每批都能赶上补给，也不计算加工。
export function contractDelta(normal, hired) {
  if (normal.incomplete || hired.incomplete) return null;
  const price = productById(hired.cropId).sellPrice;
  const base = PLANT_CROPS[hired.cropId].yieldBase;
  const value = batch => batch.rows.reduce((sum, r) => sum + Math.round(price * r.liters / base), 0);
  return { liters: hired.liters - normal.liters, days: hired.days - normal.days,
    money: value(hired) - value(normal) - CONTRACT.fee * hired.rows.length };
}
