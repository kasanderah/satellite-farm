import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../src/_shared.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { bookFreight, advanceFreight, emptyFreight, unloadFreight, validFreight, freightPlan } from '../src/freight.js';
const grain=(id=1,liters=120)=>({id,liters,crop:'feed_barley',listPrice:60*liters,unit:'L',quality:1.4,fieldId:'05',t:1});
const flour=(id,t)=>({id,liters:24,crop:'lastika-flour',listPrice:14200,unit:'kg',t});
const copy=()=>JSON.parse(JSON.stringify(g.exportSnapshot()));
const days=n=>g.step(n*DAY_SECONDS,0,1);
const build=()=>g.startMill({bi:g.L.HUBX+1,bj:g.L.HUBZ,fi:0,fj:0,x:400,z:10});

test('两种订单互斥，跨批装舱后不重复出售，退仓按原价归并',()=>{
  g.resetGame();
  g.warehouse.push(grain(1,30),grain(2,90));
  const original=copy().warehouse;
  assert.ok(!g.reserveFreight('invalid'));
  assert.ok(g.reserveFreight('galley'));
  assert.ok(!g.reserveFreight('voyage'));
  assert.equal(g.warehouse[0].liters,40);
  assert.equal(g.freightWatch().value,4800);
  assert.ok(g.cancelFreight());
  assert.deepEqual(g.warehouse,original);
  assert.ok(g.reserveFreight('galley'));
  assert.equal(g.sellStack('feed_barley').listPrice,2400);
  assert.equal(g.sellStack('feed_barley'),null);
  assert.ok(g.cancelFreight());
  assert.deepEqual(g.warehouse,[grain(1,30),grain(2,50)]);
  assert.equal(g.cancelFreight(),false);
});

test('满载跨档，开航前不付钱，跨班和回拨都不重付',()=>{
  g.resetGame();
  g.warehouse.push(grain(),flour(2,1));
  const start=g.economy.revenue;
  assert.ok(g.reserveFreight('galley'));
  g.setWorldDay(71.99);
  assert.equal(g.economy.revenue,start);
  assert.ok(g.freightWatch().ready);
  const s=copy();
  g.resetGame();
  assert.ok(g.applySnapshot(s));
  g.setWorldDay(72);
  assert.equal(g.economy.revenue,start+25600);
  assert.deepEqual(g.freightWatch().last,{cycle:0,id:'galley',value:19000,sent:true});
  assert.ok(g.applySnapshot(copy()));
  g.setWorldDay(0);
  assert.ok(!g.reserveFreight('galley'));
  g.setWorldDay(200);
  assert.equal(g.economy.revenue,start+25600);
  assert.equal(g.freightWatch().due,216);
});

test('开航日才入仓的加工品不补上一班，缺件原样退仓',()=>{
  for (const end of [71.99,72,72.01]) {
    const lots=[grain()];
    const f=emptyFreight();
    bookFreight(f,lots,1,'galley');
    lots.push(flour(2,end));
    const result=advanceFreight(f,lots,74);
    assert.equal(result.sent,end<72);
    assert.deepEqual(lots,end<72?[grain(1,40)]:[grain(),flour(2,end)]);
    assert.equal(advanceFreight(f,lots,80),null);
    assert.ok(!unloadFreight(f,lots));
  }
});

test('长步跨过完工与开航，按实际完工日计入，读档后不重用舱内批号',()=>{
  g.resetGame();
  assert.ok(build().ok);
  g.warehouse.push(grain(99,80),{crop:'lastika',id:1,liters:100,unit:'L',listPrice:12000});
  g.reserveFreight('galley');
  const saved=copy();
  g.resetGame();
  assert.ok(g.applySnapshot(saved));
  g.setWorldDay(69);
  assert.ok(g.orderProcess('lastika-mill').ok);
  const paid=g.economy.revenue;
  days(6);
  assert.equal(g.economy.revenue,paid+25600);
  assert.equal(g.stores.peel,4);
  assert.equal(g.warehouse.length,0);
  assert.ok(g.startCulture(0,'grub',{bi:g.L.HUBX-1,bj:g.L.HUBZ}).ok);
  g.setWorldDay(142);
  assert.ok(g.harvestCulture(0).lot.id>99);
});

test('远航口粮按实际品质估价，蛋白需手动收获，回田副产物独立保留',()=>{
  g.resetGame();
  assert.ok(build().ok);
  assert.ok(g.reserveFreight('voyage'));
  assert.ok(g.startCulture(0,'grub',{bi:g.L.HUBX-1,bj:g.L.HUBZ}).ok);
  g.setWorldDay(5);
  g.warehouse.push({crop:'lastika',id:100,liters:100,quality:2,unit:'L',listPrice:12000});
  assert.ok(g.orderProcess('lastika-dry').ok);
  const start=g.economy.revenue;
  days(6);
  assert.equal(g.freightWatch().value,17200);
  g.setWorldDay(66);
  assert.ok(!g.freightWatch().ready);
  assert.ok(g.harvestCulture(0).ok);
  assert.equal(g.stores.frass,1);
  assert.ok(g.freightWatch().ready);
  assert.equal(g.freightWatch().value,19800);
  g.setWorldDay(72);
  assert.equal(g.economy.revenue,start+30200);
});

test('旧档空舱，带错单位、重复批次、超量或伪造单号的存档在写入前拒绝',()=>{
  g.resetGame();
  const old=copy();
  delete old.freight;
  g.warehouse.push(grain());
  g.reserveFreight('galley');
  const good=copy();
  for (const change of [
    o=>o.id='bad', o=>o.cargo.push({...o.cargo[0]}), o=>o.cargo[0].unit='kg',
    o=>o.cargo[0].liters=81, o=>o.cargo[0].listPrice=-1, o=>o.cycle=-2,
  ]) {
    const bad=structuredClone(good);
    change(bad.freight.order);
    assert.equal(g.applySnapshot(bad),false);
    assert.deepEqual(copy().freight,good.freight);
  }
  assert.ok(!validFreight(good.freight,{}));
  assert.ok(g.applySnapshot(old));
  assert.deepEqual(copy().freight,emptyFreight());
});

test('推演分开估算每种货的交期，考虑在库、收成、同一工位与在制品',()=>{
  g.resetGame();
  g.reserveFreight('galley');
  g.setWorldDay(60);
  const plan=(crop,rows,mill=g.millWatch(),lots=[])=>freightPlan(g.freightWatch(),crop,rows,lots,mill);
  const row=(liters,stored)=>({result:'stored',liters,stored});
  assert.equal(plan('tuber',[]),null);
  assert.equal(plan('feed_barley',[row(20,14),row(100,11)]).late,false);
  assert.equal(plan('feed_barley',[row(50,8),row(50,12)]).late,true);
  assert.equal(plan('lastika',[row(35,4)]).missing,65);
  assert.equal(plan('lastika',[row(100,1)]).eta,5);
  assert.equal(plan('lastika',[row(100,2)],{state:'job',left:11}).late,true);
  assert.equal(plan('lastika',[],{state:'job',left:1,mill:{job:{recipe:'lastika-mill'}}}).eta,1);
  assert.equal(plan('lastika',[],{state:'ready'},[{crop:'lastika',liters:100}]).eta,2);
});
