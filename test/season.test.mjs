import test from 'node:test';
import assert from 'node:assert/strict';
import { fields, rigs, focus, L, toWorld, resetGame, economy, warehouse, sellLot, exportSnapshot, applySnapshot } from '../src/_shared.js';
import { bootSlice, tickSlice, snapshotSlice, scheduleSeason, requestIrrigate, dockOf, fieldKey } from '../src/b-bind.js';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { validSeason, SAVE_KEY } from '../src/season.js';
import { sessionClock } from '../src/session-clock.js';
import { buyTruss, slotKey, listRigs, TRUSS_POWER } from '../src/truss.js';
import { submitPlot, plotReports, cancelPlotUnit, prepField } from '../src/b-bind.js';
import { stepSoil, freshSoil } from '../src/soil.js';

bootFieldStageSource(null, 'repo');
const ctx = { fields, rigs, focus, toWorld, length: L.FIELD, width: L.FIELD,
  originI: L.HUBX * L.PER + 2, originJ: L.HUBZ * L.PER + 2, paused: () => false, timeScale: () => 120 };
const f = fields.find(field => field.i === focus.i && field.j === focus.j);
function opening() { resetGame(); return bootSlice(ctx); }
function reload() {
  const snap = JSON.parse(JSON.stringify({ ...exportSnapshot(), season: snapshotSlice() }));
  assert.equal(validSeason(snap.season), true);
  assert.equal(applySnapshot(snap), true);
  const farm = bootSlice(ctx, snap.season);
  assert.ok(farm);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshotSlice())), snap.season);
  return farm;
}
function run(seconds) {
  for (let t = 0; t < seconds; t += 10) tickSlice(Math.min(10, seconds - t));
}

test('试种只安排一季，分段读档后按实际进度结算，入仓和出售各一次', () => {
  opening();
  const cash = economy.revenue;
  assert.ok(scheduleSeason(f).ok);
  run(80);
  assert.equal(reload().orders[0].jobId, 'plow');
  run(2290);
  assert.equal(reload().orders[0].jobId, 'sow');
  run(5400);
  assert.equal(reload().orders[0].jobId, 'topdress');
  run(700);
  const field = reload().fields.get(fieldKey(f));
  assert.ok(field.plant.yieldMul > 1 && field.plant.yieldMul < 2);
  const expected = dockOf(f).yieldValue;
  run(5600);
  assert.equal(reload().orders[0].jobId, 'tidy');
  assert.equal(warehouse.length, 1);
  assert.equal(warehouse[0].liters, expected);
  run(4000);
  assert.equal(dockOf(f).canSchedule, true);
  const sold = sellLot(warehouse[0].id);
  reload();
  assert.equal(warehouse.length, 0);
  assert.equal(economy.revenue, cash + sold.listPrice);
  assert.equal(sellLot(sold.id), null);
  assert.ok(scheduleSeason(f).ok);
  assert.equal(snapshotSlice().orders[0].jobId, 'sow');
});

test('喷灌桁架途中恢复，电费仅收一次，含水率从零开始也只增加一次', () => {
  opening();
  const cash = economy.revenue;
  f.soil.moisture = 0;
  assert.ok(buyTruss(slotKey(f.i, f.j, L.PER), () => true).ok);
  assert.ok(requestIrrigate(f).ok);
  run(31);
  assert.equal(listRigs()[0].phase, 'sweep');
  const farm = reload();
  assert.equal(requestIrrigate(f).ok, false);
  run(80);
  assert.equal(economy.revenue, cash - TRUSS_POWER);
  assert.equal(f.soil.moisture, 8);
  assert.equal(farm.fields.get(fieldKey(f)).soil, f.soil);
  reload();
  run(100);
  assert.equal(f.soil.moisture, 8);
});

test('土性日变化与万能农机喷灌共用一个读数，刷新不复位', () => {
  opening();
  f.soil.moisture = 0;
  stepSoil(f.soil);
  assert.equal(f.soil.moisture, 0);
  f.soil.moisture = 20;
  requestIrrigate(f);
  run(700);
  reload();
  stepSoil(f.soil);
  const dry = f.soil.moisture;
  run(2200);
  assert.equal(f.soil.moisture, dry + 8);
  reload();
  assert.equal(f.soil.moisture, dry + 8);
  assert.notDeepEqual(f.soil, freshSoil());
});

test('平行版独立存储，拒绝未来版本和缺失农机的工单', () => {
  opening();
  assert.notEqual(SAVE_KEY, 'ringsheaf.nongshen8.v1');
  scheduleSeason(f);
  const data = snapshotSlice();
  assert.ok(validSeason(data));
  assert.equal(validSeason({ ...data, version: 2 }), false);
  assert.equal(validSeason({ ...data, vehicles: [] }), false);
  assert.equal(validSeason({ ...data, fields: [] }), false);
});

const row = () => fields.filter(m => m.owned && !m.equip && m.j === focus.j).sort((a, b) => a.i - b.i);

test('一台万能农机能为两块相邻单元先后抢收，清理和培土不能抢占收割窗口', () => {
  opening();
  const pair = row().slice(0, 2);
  assert.ok(submitPlot(pair, false));
  run(11600);
  reload();
  run(10000);
  assert.equal(warehouse.length, 2);
  assert.ok(plotReports(pair).every(r => r.ready && r.record.liters > 0));
  for (const lot of [...warehouse]) sellLot(lot.id);
  reload();
  assert.equal(warehouse.length, 0);
  assert.ok(plotReports(pair).every(r => r.record.outcome === 'stored'));
});

test('并行排种四个单元：四份独立收成，不丢单、不重收', () => {
  opening();
  const line = row();
  assert.equal(line.length, 4);
  assert.ok(submitPlot(line, false));
  run(32000);
  assert.equal(new Set(warehouse.map(lot => lot.fieldId)).size, 4);
  assert.equal(warehouse.length, 4);
  assert.ok(plotReports(line).every(r => r.ready && r.record?.liters > 0));
});

test('错峰排种按次序开工，等待时禁止重复安排，撤回单元保持原状', () => {
  opening();
  const line = row().reverse();
  assert.equal(submitPlot([line[0], line[0]], true), false);
  assert.ok(submitPlot(line, true));
  assert.ok(!submitPlot(line, false));
  run(1000);
  const farm = reload();
  assert.deepEqual(line.slice(1).map(m => farm.fields.get(fieldKey(m)).defer.seconds), [9800, 20600, 31400]);
  assert.equal(prepField(line[1]).ok, false);
  assert.equal(scheduleSeason(line[1]).ok, false);
  assert.equal(requestIrrigate(line[1]).ok, false);
  assert.equal(cancelPlotUnit(line[0]), false);
  assert.equal(cancelPlotUnit(line[3]), true);
  run(40000);
  const results = plotReports(line);
  assert.equal(warehouse.length, 3);
  assert.equal(results[3].record, undefined);
  assert.ok(results.every(r => r.ready));
});

test('后台间隔按实际时间补算，暂停期间和重开前的离线时间不计入', () => {
  let seconds = 0;
  const clock = sessionClock(s => { seconds += s; });
  clock.tick(1000, 120, false);
  clock.tick(11000, 120, false);
  assert.equal(seconds + clock.due, 1200);
  const resumed = sessionClock(s => { seconds += s; }, clock.due);
  resumed.tick(500000, 120, false);
  assert.equal(seconds, 1200);
  resumed.tick(510000, 120, true);
  resumed.tick(511000, 1, false);
  assert.equal(seconds, 1201);
});
