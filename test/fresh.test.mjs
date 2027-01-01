import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteInputs } from '../src/inputs.js';
import { validSeason } from '../src/season.js';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { submitPlot, cancelPlotUnit, fieldKey, trialSource,
  bootSlice, snapshotSlice, tickSlice } from '../src/b-bind.js';
import { project } from '../src/forecast.js';
import { emptyFresh, validFresh, freshBoard, consignFresh, settleFresh, freshPlan } from '../src/fresh.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { resetGame, economy, stores, fields, rigs, focus, L, toWorld, warehouse,
  step, sellStack, exportSnapshot, applySnapshot, setWorldDay, freshWatch, sendFresh } from '../src/_shared.js';

bootFieldStageSource(null, 'repo');
function open() {
  resetGame();
  const line = fields.filter(f=>f.owned && f.j === focus.j).sort((a,b)=>a.i-b.i);
  const ctx = {fields:line, rigs, focus, toWorld, length:L.FIELD, width:L.FIELD,
    originI:L.HUBX*4+2, originJ:L.HUBZ*4+2, paused:()=>false, timeScale:()=>480};
  return {line, ctx, farm:bootSlice(ctx)};
}
const snapshot = () => JSON.parse(JSON.stringify(snapshotSlice()));
const ledger = () => [economy.revenue, stores.seed, stores.fertilizer, stores.frass];
function run(days) {
  for (let t=0;t<days*DAY_SECONDS;t+=24) tickSlice(24);
}



const crop='cabbage';
const lot=(id,t=0,liters=96)=>({id,t,liters,crop,name:'结球甘蓝',unit:'L',listPrice:liters*112.5});
test('购买甘蓝苗、共用底肥与虫粪沙，跨档退回正确的投入，不消耗种薯',()=>{
  const {line,ctx}=open();
  assert.equal(quoteInputs(2,stores,true,crop).paid,3700);
  stores.seedling_cabbage=1;stores.frass=1;
  const before=ledger();
  assert.ok(submitPlot(line.slice(0,2),[1,5],null,crop));
  assert.equal(economy.revenue,before[0]-1850);
  assert.equal(stores.seedling_cabbage,0);
  assert.equal(stores.seed,1);
  const saved=snapshot();
  assert.ok(validSeason(saved));
  const bad=structuredClone(saved);
  bad.fields.find(f=>f.defer).inputs.seedId='seed_barley';
  assert.ok(!validSeason(bad));
  assert.ok(bootSlice(ctx,saved));
  assert.ok(cancelPlotUnit(line[1]));
  assert.ok(cancelPlotUnit(line[0]));
  assert.equal(stores.seedling_cabbage,1);
  assert.deepEqual(ledger(),before);
});
test('两格并行与隔十日，预计总量相同，鲜柜周转批次不同，实际收获和报价吻合',async()=>{
  const {line,ctx}=open();
  const batch=line.slice(0,2);
  const predict=offsets=>project(trialSource(),batch.map(fieldKey),offsets,()=>false,crop);
  const a=await predict([0,0]),b=await predict([0,10]);
  assert.equal(a.liters,192);
  assert.equal(b.liters,a.liters);
  assert.equal(freshPlan(a.rows).count,1);
  assert.equal(freshPlan(b.rows).count,2);
  assert.equal(freshPlan(b.rows).extra,14400);
  assert.ok(b.rows.every(r=>Math.abs(r.open-r.green-56)<1e-6 && Math.abs(r.close-r.open-10)<1e-6));
  assert.equal(warehouse.length,0);
  assert.ok(submitPlot(batch,[0,10],null,crop));
  run(41);
  const saved=snapshot();
  assert.ok(validSeason(saved));
  assert.ok(bootSlice(ctx,saved));
  run(50);
  assert.equal(warehouse.length,2);
  assert.ok(warehouse.every(l=>l.crop===crop && l.liters===96 && l.listPrice===10800));
});
test('推演按入仓先后安排，不误计失收，恰满四日已错过窗口',()=>{
  const rows=[21,8,0].map(stored=>({stored,result:'stored',liters:96}));
  const p=freshPlan([...rows,{stored:2,result:'rot',liters:0}]);
  assert.equal(p.count,2);
  assert.equal(p.placements.has(rows[1]),false);
  assert.equal(freshPlan([rows[2]],4).extra,0);
  assert.equal(freshPlan([rows[2]],3.999).extra,7200);
  assert.equal(rows[0].stored,21);
});
test('货架不收过期批或未来批，时钟边界不换批误卖',()=>{
  const state=emptyFresh(), lots=[lot(1,2),lot(2),lot(3,8)];
  assert.equal(freshBoard(state,lots,3).first,2);
  assert.equal(consignFresh(state,lots,4,2),false);
  assert.deepEqual(freshBoard(state,lots,4).ordinary,[2]);
  assert.ok(consignFresh(state,lots,4,1));
  assert.equal(consignFresh(state,lots,9,3),false);
  assert.equal(settleFresh(state,15.999),null);
  assert.equal(settleFresh(state,16).pay,18000);
  assert.equal(settleFresh(state,24),null);
  assert.equal(consignFresh(state,lots,8,3),false);
});
test('只把尚存的半批入柜，旧份额与溢价按量计算',()=>{
  resetGame();
  warehouse.push(lot(6));
  const before=economy.revenue;
  assert.equal(sellStack(crop,.5).listPrice,5400);
  assert.ok(sendFresh(6));
  assert.equal(freshWatch().run.pay,9000);
  assert.equal(sellStack(crop),null);
  setWorldDay(12);
  assert.equal(economy.revenue,before+14400);
});
test('寄售跨档、跨大步和回拨不重复入账，已上柜批次不能再直售',()=>{
  resetGame();
  warehouse.push(lot(7));
  const before=economy.revenue;
  assert.ok(sendFresh(7));
  assert.equal(economy.revenue,before);
  assert.equal(sellStack(crop),null);
  const saved=structuredClone(exportSnapshot());
  assert.ok(applySnapshot(saved));
  step(DAY_SECONDS*13,0,1);
  assert.equal(economy.revenue,before+18000);
  setWorldDay(5);
  setWorldDay(25);
  assert.equal(economy.revenue,before+18000);
  assert.equal(saved.fresh.last,null);
});
test('超出单柜容量的余量保留批号和牌价，坏账拒绝恢复，旧版无柜数据也能继续',()=>{
  resetGame();
  warehouse.push(lot(8,0,120));
  assert.ok(sendFresh(8));
  assert.deepEqual(warehouse[0],lot(8,0,24));
  const s=exportSnapshot();
  assert.ok(validFresh(s.fresh));
  s.fresh.run.pay++;
  assert.equal(applySnapshot(s),false);
  delete s.fresh;
  assert.ok(applySnapshot(s));
  assert.equal(freshWatch().run,null);
});
test('超过四日后保留整批直售价，错过的菜不会挡住后面的新菜',()=>{
  resetGame();
  warehouse.push(lot(2),lot(3,3));
  setWorldDay(4);
  assert.equal(freshWatch().old,1);
  assert.equal(freshWatch().first,3);
  assert.ok(sendFresh(3));
  assert.equal(sellStack(crop).listPrice,10800);
});
