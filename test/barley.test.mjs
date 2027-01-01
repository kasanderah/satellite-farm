import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteInputs } from '../src/inputs.js';
import { validSeason } from '../src/season.js';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { submitPlot, cancelPlotUnit, plantCrop, fieldKey, trialSource,
  bootSlice, snapshotSlice, tickSlice } from '../src/b-bind.js';
import { project } from '../src/forecast.js';
import { grainBalance, validMillJob } from '../src/mill.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { resetGame, economy, stores, fields, rigs, focus, L, toWorld, warehouse,
  startMill, step, orderProcess, sellSpareGrain, sellStack, millWatch, exportSnapshot, applySnapshot, removeMill } from '../src/_shared.js';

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


const crop = 'feed_barley';
const days = n => step(n * DAY_SECONDS, 0, 1);
const lot = (id,liters,price=liters*60) => ({id,liters,listPrice:price,crop,unit:'L',name:'饲料大麦'});
function mill() {
  resetGame();
  assert.ok(startMill({bi:L.HUBX+1,bj:L.HUBZ,fi:0,fj:0,x:400,z:10}).ok);
  days(4);
}
test('麦种、种薯不可混用，旧式收据不得冒充麦种。跨档退款归还正确的种子',()=>{
  const {line,ctx}=open();
  stores.frass=1;
  stores.seed_barley=1;
  const before=ledger();
  const bill=quoteInputs(2,stores,true,crop);
  assert.equal(bill.buySeed,1);
  assert.equal(bill.paid,1150);
  assert.ok(submitPlot(line.slice(0,2),[1,3],null,crop));
  assert.equal(stores.seed,1);
  assert.equal(stores.seed_barley,0);
  const saved=snapshot();
  assert.ok(validSeason(saved));
  const bad=structuredClone(saved);
  delete bad.fields.find(f=>f.defer).inputs.seedId;
  assert.ok(!validSeason(bad));
  assert.ok(bootSlice(ctx,saved));
  assert.ok(cancelPlotUnit(line[1]));
  assert.ok(cancelPlotUnit(line[0]));
  assert.deepEqual(ledger(),before);
  assert.equal(stores.seed_barley,1);
});

test('四格大麦按第 43–51 日窗口收割，推演与实收相同，读档不重扣，第二季手动种麦仍扣对料',async()=>{
  const {line,ctx}=open();
  const start=ledger();
  const plan=await project(trialSource(),line.map(fieldKey),[0,0,0,0],()=>false,crop);
  assert.equal(plan.liters,480);
  assert.deepEqual(ledger(),start);
  assert.ok(plan.rows.every(r=>Math.abs(r.open-r.green-43)<1e-6 && r.close-r.open===8 && r.cut>=r.open-.04 && r.cut<r.close));
  assert.ok(submitPlot(line,false,plan.rows.map(r=>r.liters),crop));
  assert.equal(economy.revenue,start[0]-5500);
  run(32);
  const saved=snapshot();
  assert.ok(validSeason(saved));
  assert.ok(saved.fields.every(f=>f.plant.stageId==='fill'));
  assert.ok(bootSlice(ctx,saved));
  run(46);
  const actual=snapshot();
  assert.ok(validSeason(actual));
  assert.deepEqual(actual.fields.map(f=>f.lastSeason.liters),plan.rows.map(r=>r.liters));
  assert.equal(economy.revenue,start[0]-5500);
  assert.equal(warehouse.length,4);
  assert.equal(sellStack(crop).listPrice,28800);
  assert.equal(warehouse.length,0);
  const balance=economy.revenue;
  assert.ok(plantCrop(line[0],crop).ok);
  assert.equal(economy.revenue,balance-1600);
  assert.equal(stores.seed,1);
});

test('跨批留料只卖多出的麦粒，保留最后 40 L，不动薯类，不重复出售',()=>{
  mill();
  const potato={...lot(77,10),crop:'lastika'};
  warehouse.push(lot(78,20.5,1230),potato,lot(79,26.5,1590),lot(80,15,900));
  const cash=economy.revenue;
  const result=sellSpareGrain();
  assert.equal(result.liters,22);
  assert.equal(economy.revenue,cash+1320);
  assert.equal(sellSpareGrain(),null);
  assert.equal(grainBalance(warehouse).total,40);
  assert.equal(grainBalance(warehouse).gain,600);
  assert.ok(orderProcess('barley-feed').ok);
  assert.deepEqual(warehouse,[potato]);
  assert.equal(orderProcess('lastika-mill').reason,'busy');
  assert.equal(removeMill().reason,'busy');
  assert.equal(economy.revenue,cash+1120);
});

test('制料和薯类共用工位。缺粮、缺钱、忙碌不扣料，跨档仅补一次饲料',()=>{
  mill();
  warehouse.push(lot(31,39));
  const balance=economy.revenue;
  assert.equal(orderProcess('barley-feed').reason,crop);
  assert.equal(economy.revenue,balance);
  warehouse.push(lot(32,1));
  economy.revenue=199;
  assert.equal(orderProcess('barley-feed').ok,false);
  assert.equal(grainBalance(warehouse).total,40);
  economy.revenue=200;
  assert.ok(orderProcess('barley-feed').ok);
  assert.equal(economy.revenue,0);
  assert.equal(warehouse.length,0);
  assert.equal(orderProcess('barley-feed').reason,'busy');
  const job=millWatch().mill.job;
  assert.ok(validMillJob(job));
  assert.ok(!validMillJob({...job,doneAt:job.startedAt}));
  days(1);
  const reload=()=>assert.ok(applySnapshot(JSON.parse(JSON.stringify(exportSnapshot()))));
  reload();
  assert.equal(stores.feed,2);
  days(1);reload();days(2);
  assert.equal(stores.feed,6);
  assert.equal(stores.seed_barley,0);
  assert.equal(warehouse.length,0);
  assert.equal(millWatch().state,'ready');
});
