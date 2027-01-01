import test from 'node:test';
import assert from 'node:assert/strict';
import { resetGame, economy, warehouse, stores, startMill, millWatch, orderProcess, removeMill,
  sellStack, step, setPaused, exportSnapshot, applySnapshot, cultureFeedPlan, startCulture, L } from '../src/_shared.js';
import { lines, millInput, millQuote } from '../src/mill.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { readFarmSave, SAVE_KEY, PREVIOUS_SAVE } from '../src/season.js';

const days = n => step(n * DAY_SECONDS, 0, 1);
const load = () => assert.ok(applySnapshot(JSON.parse(JSON.stringify(exportSnapshot()))));
function opening() {
  resetGame();
  const site = { bi:L.HUBX-1, bj:L.HUBZ, fi:0, fj:0, x:-400, z:10 };
  assert.ok(startMill(site).ok);
  assert.equal(orderProcess('lastika-dry').reason,'building');
  days(3);
  assert.equal(millWatch().state,'ready');
}
const raw = (liters,quality,id=99) => ({ id, crop:'lastika', name:'拉斯提卡', liters, quality, grade:true, listPrice:liters*120, unit:'L' });

test('制粉扣料一次，暂停和读档后不重收，薯皮能在另一地块抵四成饲料',()=>{
  opening();
  warehouse.push(raw(136,1.73));
  const cash = economy.revenue;
  assert.ok(orderProcess('lastika-mill').ok);
  assert.equal(warehouse[0].liters,36);
  assert.equal(warehouse[0].listPrice,4320);
  assert.equal(economy.revenue,cash-400);
  assert.equal(orderProcess('lastika-dry').reason,'busy');
  assert.equal(removeMill().reason,'busy');
  days(1); load();
  setPaused(true); days(5); setPaused(false);
  assert.equal(millWatch().state,'job');
  days(1); load(); days(10);
  assert.equal(warehouse.length,2);
  assert.equal(stores.peel,4);
  assert.equal(sellStack('lastika-flour',1).listPrice,14200);
  assert.equal(economy.revenue,cash+13800);
  assert.equal(cultureFeedPlan('grub').fromShop,.6);
  stores.feed=.6;
  assert.ok(startCulture(0,'grub',{bi:L.HUBX+1,bj:L.HUBZ}).ok);
  assert.equal(stores.peel,0);
  assert.equal(stores.feed,0);
});

test('冻干先用早入仓的原料，跨批按升数加权，部分出售后仍守恒',()=>{
  opening();
  warehouse.push(raw(50,2),raw(100,1,100));
  sellStack('lastika',.2);
  const input=millInput(warehouse);
  assert.equal(input.quality,1.4);
  const quote = millQuote(lines.find(r=>r.id==='lastika-dry'),input);
  assert.equal(quote.gain,2200);
  const cash=economy.revenue;
  assert.ok(orderProcess('lastika-dry').ok);
  assert.equal(warehouse[0].liters,20);
  assert.equal(warehouse[0].listPrice,2400);
  days(2); load(); days(3);
  assert.equal(stores.peel,0);
  assert.equal(warehouse[1].liters,20);
  assert.equal(warehouse[1].unit,'盒');
  assert.equal(sellStack('ration',1).listPrice,14800);
  assert.equal(economy.revenue,cash+14200);
});

test('缺钱、缺料、无效工艺均不收费，拒绝未知的在制品',()=>{
  opening();
  const cash = economy.revenue;
  warehouse.push(raw(99,2));
  assert.equal(orderProcess('lastika-mill').reason,'lastika');
  assert.equal(orderProcess('anything').reason,'recipe');
  assert.equal(economy.revenue,cash);
  warehouse.push(raw(1,2,100));
  economy.revenue=599;
  assert.equal(orderProcess('lastika-dry').reason,'money');
  assert.equal(warehouse[0].liters,99);
  assert.equal(economy.revenue,599);
  assert.ok(orderProcess('lastika-mill').ok);
  const data=exportSnapshot();
  data.devices[0].job.recipe='missing';
  assert.equal(applySnapshot(data),false);
  assert.equal(millWatch().mill.job.recipe,'lastika-mill');
});

test('旧版淀粉配方和没有工艺编号的在制品继续有效',()=>{
  opening();
  warehouse.push({id:99,crop:'potato',liters:18000,listPrice:3000});
  assert.ok(orderProcess().ok);
  load(); days(2);
  assert.equal(warehouse[0].crop,'starch');
  assert.equal(stores.peel,4);
});

test('新存档先读取平行版 v2，保留旧版和原版，已有 v3 时不再迁入',()=>{
  const data = new Map([['ringsheaf.gpt.parallel.farm.v1','old'],['ringsheaf.nongshen8.v1','orig']]);
  const storage = { getItem:key=>data.get(key) };
  assert.equal(readFarmSave(storage),'old');
  data.set(PREVIOUS_SAVE,'recent');
  assert.equal(readFarmSave(storage),'recent');
  data.set(SAVE_KEY,'new');
  assert.equal(readFarmSave(storage),'new');
  assert.equal(data.get(PREVIOUS_SAVE),'recent');
});
