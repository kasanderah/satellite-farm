import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteInputs } from '../src/inputs.js';
import { validSeason } from '../src/season.js';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { submitPlot, cancelPlotUnit, fieldKey, trialSource,
  bootSlice, snapshotSlice, tickSlice } from '../src/b-bind.js';
import { project } from '../src/forecast.js';
import { pressLine, pressBatches, pressQuote, selectStock, mealStock } from '../src/mill.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { resetGame, economy, stores, fields, rigs, focus, L, toWorld, warehouse,
  step, sellStack, exportSnapshot, applySnapshot, startMill, millWatch, bookProcess, claimMeal, orderProcess, dropProcess } from '../src/_shared.js';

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

const crop='soy', press=pressLine.id;
const lot=(id,liters)=>({id,t:0,liters,crop,name:'大豆',unit:'L',listPrice:liters*100});
const save=()=>JSON.parse(JSON.stringify(exportSnapshot()));
const days=n=>step(n*DAY_SECONDS,0,1);
function build(){
  resetGame();
  assert.ok(startMill({bi:L.HUBX+1,bj:L.HUBZ,fi:0,fj:0,x:400,z:10}).ok);
  return millWatch().mill;
}
test('大豆独立领种，跨季留肥和补款随排期存档，撤单不扣种薯',()=>{
  const {line,ctx}=open();
  assert.equal(quoteInputs(2,stores,true,crop).paid,2700);
  stores.seed_soy=1;stores.frass=1;
  const before=ledger();
  assert.ok(submitPlot(line.slice(0,2),[1,5],null,crop));
  assert.equal(economy.revenue,before[0]-1350);
  assert.equal(stores.seed_soy,0);
  const saved=snapshot();
  assert.ok(validSeason(saved));
  const bad=structuredClone(saved);
  bad.fields.find(f=>f.defer).inputs.seedId='seed_barley';
  assert.ok(!validSeason(bad));
  assert.ok(bootSlice(ctx,saved));
  assert.ok(cancelPlotUnit(line[1]));
  assert.ok(cancelPlotUnit(line[0]));
  assert.equal(stores.seed_soy,1);
  assert.deepEqual(ledger(),before);
});
test('大豆排种推演、结荚中途重载与实际收成一致',async()=>{
  const {line,ctx}=open();
  const batch=line.slice(0,2);
  const p=await project(trialSource(),batch.map(fieldKey),[0,5],()=>false,crop);
  assert.equal(p.liters,240);
  assert.equal(pressBatches(p.liters),4);
  assert.ok(p.rows.every(r=>Math.abs(r.open-r.green-65)<1e-6 && Math.abs(r.close-r.open-12)<1e-6));
  assert.ok(submitPlot(batch,[0,5],null,crop));
  run(60);
  const saved=snapshot();
  assert.ok(validSeason(saved));
  assert.ok(bootSlice(ctx,saved));
  run(36);
  assert.equal(warehouse.length,2);
  assert.ok(warehouse.every(l=>l.crop===crop && l.liters===120 && l.listPrice===12000));
});
test('跨批榨油，两批接力，存档不会重复扣水电或多结一份粕',()=>{
  build();
  warehouse.push(lot(100,31),lot(101,99));
  const before=economy.revenue;
  assert.ok(bookProcess(press));
  assert.ok(!bookProcess('lastika-dry'));
  days(4);
  assert.equal(warehouse[0].liters,70);
  assert.equal(warehouse[0].listPrice,7000);
  assert.ok(bookProcess(press));
  const good=save(),bad=structuredClone(good);
  bad.devices[0].job.doneAt+=1;
  assert.ok(!applySnapshot(bad));
  assert.ok(applySnapshot(good));
  days(2);
  assert.equal(mealStock(warehouse).total,2);
  assert.equal(millWatch().mill.job.recipe,press);
  assert.ok(applySnapshot(save()));
  days(10);
  assert.equal(economy.revenue,before-1000);
  assert.deepEqual(warehouse.map(l=>[l.crop,l.liters,l.listPrice]),[
    [crop,10,1000],['soy-oil',10,5400],['soy-meal',2,1000],['soy-oil',10,5400],['soy-meal',2,1000]]);
  assert.equal(new Set(warehouse.map(l=>l.id)).size,5);
  assert.equal(mealStock(warehouse).total,4);
});
test('油粕全卖与替代外购的差价，按原豆实际牌价核算',()=>{
  const q=lots=>pressQuote(selectStock(lots,crop,60));
  assert.deepEqual(q([]),{estimated:true,sale:-100,feed:500});
  assert.deepEqual(q([lot(1,60)]),{estimated:false,sale:-100,feed:500});
  assert.deepEqual(q([{...lot(1,60),listPrice:5700}]),{estimated:false,sale:200,feed:800});
  build();warehouse.push(lot(101,60));
  const before=economy.revenue;
  assert.ok(bookProcess(press));days(9);
  sellStack('soy-oil');sellStack('soy-meal');
  assert.equal(economy.revenue-before,5900);
  assert.equal(claimMeal(),0);
});
test('按比例出售两批豆粕，跨批领用、尾数、旧余款与读档守恒',()=>{
  build();warehouse.push(lot(101,120));
  const before=stores.feed, cash=economy.revenue;
  assert.ok(bookProcess(press));days(4);
  assert.ok(bookProcess(press));days(6);
  assert.equal(sellStack('soy-meal',.625).listPrice,1250);
  assert.equal(claimMeal(),1);
  assert.ok(applySnapshot(save()));
  assert.equal(mealStock(warehouse).total,.5);
  assert.equal(mealStock(warehouse).input.value,250);
  assert.equal(claimMeal(),.5);
  assert.equal(claimMeal(),0);
  assert.equal(sellStack('soy-meal'),null);
  assert.equal(stores.feed,before+1.5);
  assert.equal(economy.revenue,cash+250);
  assert.equal(warehouse.length,2);
});
test('油料短缺和水电不足均不吞料，预约可撤，不能拿豆粕或邻仓异单位货补原豆',()=>{
  build();days(4);warehouse.push(lot(99,59),{...lot(100,50),unit:'份'});
  assert.equal(orderProcess(press).missing,1);
  warehouse.push(lot(101,1));
  economy.revenue=499;
  assert.ok(!orderProcess(press).ok);
  assert.ok(bookProcess(press));
  assert.ok(dropProcess());
  assert.equal(economy.revenue,499);
  assert.equal(warehouse.length,3);
  assert.equal(warehouse[0].liters,59);
});
