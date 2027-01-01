import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteInputs } from '../src/inputs.js';
import { validSeason } from '../src/season.js';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { submitPlot, cancelPlotUnit, scheduleSeason, plantCrop, fieldKey, trialSource,
  bootSlice, snapshotSlice, tickSlice } from '../src/b-bind.js';
import { project } from '../src/forecast.js';
import { vacantNeighbor, returnRoute } from '../src/return-panel.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { resetGame, economy, stores, fields, rigs, focus, L, toWorld, warehouse,
  startMill, step, orderProcess, startCulture, harvestCulture, millWatch } from '../src/_shared.js';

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

test('按选格顺序分配，仓库半份肥可用，同一份回料只冲抵一次',()=>{
  const stock={seed:1,fertilizer:.5,frass:1};
  const bill=quoteInputs(3,stock);
  assert.equal(bill.cover,.5);
  assert.equal(bill.buySeed,2);
  assert.equal(bill.buyFert,2);
  assert.deepEqual(bill.tickets.map(t=>t.paid),[0,2700,2700]);
  assert.equal(quoteInputs(3,stock,false).paid-bill.paid,450);
  assert.equal(quoteInputs(1,{seed:1,fertilizer:2,frass:4}).paid,0);
  assert.equal(quoteInputs(1,{seed:1,fertilizer:2,frass:4}).fertilizer,.5);
  assert.deepEqual(stock,{seed:1,fertilizer:.5,frass:1});
});

test('现金和库存要一起够。差一元、坏日期、重复选格都不占库存或代收机',()=>{
  const {line}=open();
  stores.frass=1;
  economy.revenue=5449;
  const before=ledger(), state=snapshot();
  assert.equal(submitPlot(line.slice(0,2),[2,1],null,'tuber',true),false);
  assert.equal(submitPlot([line[0]],[400]),false);
  assert.equal(submitPlot([line[0],line[0]],[0,1]),false);
  assert.deepEqual(ledger(),before);
  assert.deepEqual(snapshot(),state);
  economy.revenue++;
  assert.ok(submitPlot(line.slice(0,2),[2,1],null,'tuber',true));
  assert.deepEqual(ledger(),[0,0,0,0]);
  assert.ok(!scheduleSeason(line[2]).ok);
});

test('跨档撤单按原物原价退，不能拿旧预约或损坏收据重复领钱',()=>{
  const {line,ctx}=open();
  const cash=economy.revenue;
  stores.frass=1;
  assert.ok(submitPlot(line.slice(0,2),[10,1],null,'lastika',true));
  const state=snapshot();
  assert.ok(validSeason(state));
  for(const [key,value] of [['seed',2],['paid',100000],['frass',-1],['fertilizer',1]]) {
    const bad=structuredClone(state);
    bad.fields.find(f=>f.id===fieldKey(line[0])).inputs[key]=value;
    assert.equal(validSeason(bad),false);
  }
  assert.ok(bootSlice(ctx,state));
  assert.ok(cancelPlotUnit(line[1]));
  assert.deepEqual(ledger(),[cash-1600,0,.5,0]);
  assert.ok(!cancelPlotUnit(line[1]));
  assert.ok(cancelPlotUnit(line[0]));
  assert.deepEqual(ledger(),[cash,1,1,1]);
  assert.ok(submitPlot([line[0]],[1]));
  const legacy=snapshot();
  for(const field of legacy.fields) delete field.inputs;
  assert.ok(validSeason(legacy));
  assert.ok(bootSlice(ctx,legacy));
  const before=ledger();
  assert.ok(cancelPlotUnit(line[0]));
  assert.deepEqual(ledger(),before);
});

test('保留回料的推演不改真账。手动播种和试种沿用同一套扣料规则',async()=>{
  const {line,farm}=open();
  const cash=economy.revenue;
  stores.frass=1;
  const plan=await project(trialSource(false,false),[fieldKey(line[0])],[1],()=>false,'tuber');
  assert.deepEqual(ledger(),[cash,1,1,1]);
  assert.ok(submitPlot([line[0]],[1],null,'tuber',false,false));
  assert.deepEqual(ledger(),[cash,0,0,1]);
  run(35);
  const last=farm.fields.get(fieldKey(line[0])).lastSeason;
  assert.equal(last.liters,plan.liters);
  assert.equal(last.inputs.frass,0);
  assert.ok(!plantCrop(line[1]).ok);
  assert.deepEqual(ledger(),[cash,0,0,1]);
  assert.ok(plantCrop(line[0]).ok);
  assert.deepEqual(ledger(),[cash-2250,0,0,0]);
  assert.ok(!plantCrop(line[0]).ok);
  assert.ok(scheduleSeason(line[1]).ok);
  assert.deepEqual(ledger(),[cash-4950,0,0,0]);
});

test('收获、制粉、邻区转送和下一季备料，全程只用游戏产出',()=>{
  const {line,farm}=open();
  assert.ok(scheduleSeason(line[0]).ok);
  run(35);
  assert.ok(startMill({bi:L.HUBX-1,bj:L.HUBZ,fi:0,fj:0,x:-400,z:10}).ok);
  const advance=days=>step(days*DAY_SECONDS,0,1);
  advance(4);
  assert.ok(orderProcess('lastika-mill').ok);
  advance(4);
  const mill=millWatch().mill;
  const route=returnRoute(mill);
  assert.equal(route.site.bi,L.HUBX-2);
  assert.equal(route.reason,'');
  assert.equal(route.feed.fromShop,.6);
  assert.ok(startCulture(route.free.id,'grub',route.site).ok);
  assert.notDeepEqual(vacantNeighbor(mill),route.site);
  assert.equal(stores.peel,0);
  assert.ok(!returnRoute(mill).ready);
  advance(66);
  assert.ok(returnRoute(mill).ready);
  assert.ok(harvestCulture(route.free.id).ok);
  assert.ok(!harvestCulture(route.free.id).ok);
  assert.ok(warehouse.some(l=>l.crop==='grub'));
  assert.equal(stores.frass,1);
  const cash=economy.revenue;
  assert.ok(submitPlot([line[1]],[0]));
  assert.deepEqual(ledger(),[cash-2250,0,0,0]);
  run(35);
  const field=farm.fields.get(fieldKey(line[1]));
  assert.ok(!field.inputs);
  assert.equal(field.lastSeason.inputs.frass,1);
  assert.equal(field.lastSeason.inputs.paid,2250);
  assert.ok(validSeason(snapshot()));
});
