import test from 'node:test';
import assert from 'node:assert/strict';
import { resetGame, warehouse, economy, fields, focus, L, rigs, toWorld, garageBoard } from '../src/_shared.js';
import { bootSlice, submitPlot, cancelPlotUnit, tickSlice, trialSource, fieldKey, snapshotSlice,
  activeContract, dispatchBoard } from '../src/b-bind.js';
import { chooseMachine } from '../src/framework-b.js';
import { validSeason } from '../src/season.js';
import { CONTRACT, contractDelta } from '../src/contract.js';
import { project } from '../src/forecast.js';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { DAY_SECONDS } from '../src/world-clock.js';

bootFieldStageSource(null, 'repo');
function open() {
  resetGame();
  const line = fields.filter(f => f.owned && f.j === focus.j).sort((a,b) => a.i-b.i);
  const ctx = { fields:line, rigs, focus, toWorld, length:L.FIELD, width:L.FIELD,
    originI:L.HUBX*4+2, originJ:L.HUBZ*4+2, paused:()=>false, timeScale:()=>480 };
  return { farm:bootSlice(ctx), line, ctx };
}
const snapshot = () => JSON.parse(JSON.stringify(snapshotSlice()));
const preview = (line, days, hire, crop = 'tuber') =>
  project(trialSource(hire), line.map(fieldKey), days, () => false, crop);
function advance(days) {
  for (let i=0; i<Math.round(days*DAY_SECONDS/24); i++) tickSlice(24);
}

test('同期开工的两种机队分开试算，快 13.5 日但没有增产，实收吻合', async () => {
  const { line } = open();
  const cash = economy.revenue, board = garageBoard(), live = snapshot();
  const days = [0,0,0,0];
  const a = await preview(line,days,false);
  const b = await preview(line,days,true);
  assert.equal(b.liters,320);
  assert.ok(b.rows.every(r=>r.lifter));
  const diff = contractDelta(a,b);
  assert.equal(diff.days.toFixed(1),'-13.5');
  assert.equal(diff.money,-6400);
  assert.equal(diff.liters,0);
  assert.deepEqual(snapshot(),live);
  assert.equal(economy.revenue,cash);
  assert.ok(submitPlot(line,days,null,'tuber',true));
  assert.deepEqual(garageBoard(),board);
  assert.equal(economy.revenue,cash-6400-8100);
  advance(27);
  assert.equal(activeContract(),null);
  assert.equal(warehouse.reduce((s,l)=>s+l.liters,0),b.liters);
  assert.equal(snapshot().machines.length,live.machines.length);
});

test('专机不接外批，不可重复签约，逐格撤回只返未开工的费用', () => {
  const { farm, line } = open();
  const cash = economy.revenue;
  assert.ok(submitPlot(line.slice(0,2),[4,8],null,'lastika',true));
  const hired = farm.fields.get(fieldKey(line[0])), outside = farm.fields.get(fieldKey(line[2]));
  assert.equal(chooseMachine(farm,['收割'],null,hired).id,CONTRACT.id);
  assert.equal(chooseMachine(farm,['收割'],null,outside).id,'omni');
  assert.notEqual(chooseMachine(farm,['播种'],null,hired).id,CONTRACT.id);
  assert.equal(submitPlot(line.slice(2),[1,1],null,'tuber',true),false);
  assert.equal(economy.revenue,cash-3200-2700);
  assert.ok(cancelPlotUnit(line[0]));
  assert.equal(cancelPlotUnit(line[0]),false);
  assert.equal(activeContract().remaining,1);
  assert.equal(economy.revenue,cash-1600-2700);
  assert.ok(cancelPlotUnit(line[1]));
  assert.equal(activeContract(),null);
  assert.equal(economy.revenue,cash);
});

test('资金不足、单元重复或开工日期越界不扣钱也不排种', () => {
  const { line } = open();
  const live = snapshot();
  economy.revenue = CONTRACT.fee;
  assert.equal(submitPlot(line,true,null,'tuber',true),false);
  assert.equal(submitPlot([line[0]],[361],null,'tuber',true),false);
  economy.revenue *= 2;
  assert.equal(submitPlot([line[0],line[0]],[1,3],null,'tuber',true),false);
  assert.equal(economy.revenue,3200);
  assert.deepEqual(snapshot(),live);
});

test('混种抢收从 0 到 80 L，途中读档不重复扣费或入仓，拒绝缺失或错配的专机', async () => {
  const { line, ctx } = open();
  const cash = economy.revenue;
  assert.ok(submitPlot([line[0]],[1]));
  const a = await preview([line[1]],[12],false);
  const b = await preview([line[1]],[12],true);
  assert.equal(a.losses,1);
  assert.equal(b.losses,0);
  assert.ok(b.rows[0].stored < 24);
  assert.equal(contractDelta(a,b).money,6400);
  assert.ok(submitPlot([line[1]],[12],[80],'tuber',true));
  advance(19.8);
  assert.equal(cancelPlotUnit(line[1]),false);
  assert.ok(dispatchBoard().machines.some(m=>m.name==='代收机' && m.tone==='run'));
  const saved = snapshot();
  assert.ok(saved.contract);
  assert.ok(validSeason(saved));
  assert.equal(validSeason({...saved,contract:null}),false);
  const bad = structuredClone(saved);
  bad.orders.find(o=>o.machineId===CONTRACT.id).fieldId = fieldKey(line[0]);
  assert.equal(validSeason(bad),false);
  assert.ok(bootSlice(ctx,saved));
  advance(20);
  assert.equal(economy.revenue,cash-1600-2700);
  assert.deepEqual(warehouse.map(l=>l.crop).sort(),['lastika','tuber']);
  assert.equal(activeContract(),null);
  assert.equal(snapshot().fields.find(f=>f.id===fieldKey(line[1])).lastSeason.serviceFee,1600);
});

test('上批专机还在田里时另一批可以继续自收，推演不改变在途作业', async () => {
  const { line } = open();
  assert.ok(submitPlot([line[0]],[1],null,'lastika',true));
  advance(17.7);
  const live = snapshot();
  assert.ok(live.orders.some(o=>o.machineId===CONTRACT.id));
  const plan = await preview([line[1]],[0],false);
  assert.equal(plan.liters,80);
  assert.ok(!plan.rows[0].lifter);
  assert.deepEqual(snapshot(),live);
  assert.ok(submitPlot([line[1]],[0],null,'tuber'));
  advance(29);
  assert.equal(warehouse.length,2);
  assert.ok(!activeContract());
});

test('割台下田展开三格，收拢后小于两格，所有部件坐标有效', async () => {
  const {surfaceKits} = await import('../src/surface-kits.js');
  const {CELL} = await import('../src/modulus.js');
  function span(name) {
    const parts = Object.values(surfaceKits[name]).filter(Boolean);
    for (const part of parts) {
      assert.ok(part.attributes.position.array.every(Number.isFinite));
      part.computeBoundingBox();
    }
    return Math.max(...parts.map(p=>p.boundingBox.max.z))-Math.min(...parts.map(p=>p.boundingBox.min.z));
  }
  assert.ok(Math.abs(span('contract_open')-CELL*CONTRACT.cells)<1e-5);
  assert.ok(span('contract_fold') < CELL*2);
});
