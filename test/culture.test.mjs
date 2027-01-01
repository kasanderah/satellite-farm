import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../src/_shared.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { deckGrid, suggestCell, harvestWindow } from '../src/culture.js';
const a={bi:g.L.HUBX+1,bj:g.L.HUBZ},b={bi:g.L.HUBX+2,bj:g.L.HUBZ};
const hub={bi:g.L.HUBX,bj:g.L.HUBZ};
const snapshot=()=>JSON.parse(JSON.stringify(g.exportSnapshot()));
const days=n=>g.step(n*DAY_SECONDS,0,1);

test('分区图与真实占位一致，不允许在中枢、加工厂或已有批次的位置开槽',()=>{
  g.resetGame();
  const grid=deckGrid(g.PLOT,hub,a,[{site:b,id:0}]);
  assert.equal(grid.length,49);
  assert.equal(grid.filter(c=>c.use==='free').length,46);
  assert.equal(suggestCell(grid,b).use,'free');
  assert.equal(suggestCell(grid,a).distance,1);
  assert.equal(suggestCell(grid,hub).use,'free');
  assert.equal(suggestCell(grid.filter(c=>c.use!=='free')),undefined);
  assert.ok(g.startMill({...a,x:10,z:0}).ok);
  assert.equal(g.startCulture(0,'grub',hub).reason,'hub');
  assert.equal(g.startCulture(0,'grub',a).reason,'mill');
  assert.ok(g.startCulture(0,'bsf',b).ok);
  assert.equal(g.startCulture(1,'grub',b).reason,'busy');
  assert.equal(g.stores.feed,1);
});
test('机械臂仅值守一槽，改派保留前槽，未值守的批次仍须手动收获',()=>{
  g.resetGame();
  assert.ok(!g.assignDuty(0));
  g.startCulture(0,'bsf',a);
  g.startCulture(1,'grub',b);
  assert.ok(g.assignDuty(0));
  assert.ok(g.assignDuty(1));
  assert.ok(!g.assignDuty('0'));
  assert.ok(!g.assignDuty(4));
  g.setWorldDay(13);
  assert.equal(g.cultureDuty().slot,1);
  assert.ok(!g.assignDuty(0));
  assert.equal(g.warehouse.length,0);
  assert.ok(g.harvestCulture(0).ok);
  assert.equal(g.warehouse[0].liters,420);
  assert.equal(g.cultureDuty().slot,1);
  assert.equal(g.stores.frass,0);
  g.setWorldDay(64.999);
  assert.equal(g.warehouse.length,1);
  g.setWorldDay(65);
  assert.deepEqual(g.cultureDuty(),{slot:null,last:{slot:1,species:'grub',day:65}});
  assert.ok(!g.harvestCulture(1).ok);
  assert.equal(g.warehouse.length,2);
  assert.equal(g.stores.frass,1);
});
test('解约后不暗中收取，手动收获后空槽可以复用，值守不会延续到下一批',()=>{
  g.resetGame();
  g.startCulture(0,'grub',a);
  g.assignDuty(0);g.assignDuty(null);
  g.setWorldDay(67);
  assert.equal(g.warehouse.length,0);
  assert.ok(g.harvestCulture(0).ok);
  assert.ok(g.startCulture(0,'bsf',a).ok);
  g.setWorldDay(89);
  assert.equal(g.warehouse.length,1);
  assert.ok(g.cultureWatch(g.tanks[0]).ready);
});
test('一次大步跨过到期、工厂接力和开航，结果与小步一致',()=>{
  function run(big){
    g.resetGame();
    g.startMill({...a,x:200,z:20});
    g.reserveFreight('voyage');
    g.startCulture(0,'grub',b);
    g.assignDuty(0);
    g.setWorldDay(63);
    g.warehouse.push({id:98,crop:'lastika',unit:'L',liters:200,quality:1.5,listPrice:24000,t:63});
    assert.ok(g.orderProcess('lastika-mill').ok);
    assert.ok(g.bookProcess('lastika-dry'));
    if (big)days(12);
    else for(let n=0;n<48;n++)days(.25);
    return [g.freightWatch().last,g.cultureDuty(),g.stores.frass,g.stores.peel,g.economy.revenue,g.warehouse];
  }
  const result=run(true);
  assert.equal(result[0].sent,true);
  assert.equal(result[1].last.day,65);
  assert.deepEqual(result,run(false));
});
test('交期严格早于开航才算，晚到货物与退回的口粮同在仓库',()=>{
  for(const begin of [6.99,7,7.01]){
    g.resetGame();
    g.setWorldDay(begin);
    g.warehouse.push({id:80,crop:'ration',unit:'盒',liters:20,listPrice:13200,t:begin});
    g.reserveFreight('voyage');
    g.startCulture(0,'grub',a);
    g.assignDuty(0);
    const prediction=harvestWindow(begin,65,begin,72);
    assert.equal(prediction.early,begin<7);
    g.setWorldDay(78);
    assert.equal(g.freightWatch().last.sent,prediction.early);
    assert.equal(g.warehouse.length,begin<7?0:2);
    assert.equal(g.stores.frass,1);
    assert.equal(g.cultureDuty().last.day,begin+65);
  }
});
test('跨档保持值守、原料、交期，回拨不会重收或重发虫粪沙',()=>{
  g.resetGame();g.stores.peel=4;
  g.startCulture(0,'grub',a);g.assignDuty(0);
  assert.equal(g.stores.feed,1.4);
  const s=snapshot();
  g.resetGame();assert.ok(g.applySnapshot(s));
  assert.equal(g.cultureDuty().slot,0);
  g.setWorldDay(65);
  assert.ok(g.applySnapshot(snapshot()));
  g.setWorldDay(4);g.setWorldDay(70);
  assert.equal(g.stores.frass,1);
  assert.equal(g.warehouse.length,1);
  assert.equal(g.stores.peel,0);
  assert.equal(g.warehouse[0].t,65);
});
test('旧档默认手动，非法槽号或回执在读档前拒绝，不能凭空添加新批次',()=>{
  g.resetGame();
  g.startCulture(2,'bsf',a);
  g.assignDuty(2);
  const s=snapshot();
  for(const slot of [-1,4,0,'2',1.5]){
    const bad=structuredClone(s);
    bad.duty.slot=slot;
    assert.equal(g.applySnapshot(bad),false);
    assert.equal(g.cultureDuty().slot,2);
  }
  const bad=structuredClone(s);
  bad.duty.last={slot:0,species:'invalid',day:7};
  assert.equal(g.applySnapshot(bad),false);
  delete s.duty;
  assert.ok(g.applySnapshot(s));
  assert.deepEqual(g.cultureDuty(),{slot:null,last:null});
  g.setWorldDay(19);
  assert.equal(g.warehouse.length,0);
  assert.ok(g.cultureWatch(g.tanks[2]).ready);
});
