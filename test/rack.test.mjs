import test from 'node:test';
import assert from 'node:assert/strict';
import { resetGame, exportSnapshot, applySnapshot, rackWatch, rackSite, installRack, powerRack, sowRack, setWorldDay, step,
  warehouse, freshWatch, sendFresh, sellStack, economy, requestCulture, startCulture, startMill, L } from '../src/_shared.js';
import { blankRack, rackPlan, clearTrays, routePower, plantTray, shelfPlan, fee } from '../src/rack.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { freshBoard, emptyFresh, consignFresh, validFresh } from '../src/fresh.js';
function pair(){
  resetGame();
  const cash=economy.revenue;
  assert.ok(installRack());
  assert.ok(sowRack(0));assert.ok(sowRack(1));
  assert.equal(economy.revenue,cash-9800);
  return cash;
}
test('空架不能上苗，缺款不扣，已装架或已有苗不重复扣',()=>{
  resetGame();
  assert.equal(sowRack(0),false);
  economy.revenue=6400;
  assert.equal(installRack(),false);
  economy.revenue=6500;
  assert.ok(installRack());
  assert.equal(sowRack(1),false);
  economy.revenue=8000;
  assert.equal(installRack(),false);
  assert.ok(sowRack(1));
  assert.equal(sowRack(1),false);
  assert.equal(sowRack(2),false);
  assert.equal(powerRack('bad'),false);
  assert.equal(economy.revenue,8000-fee);
});
test('两盘同时入库，只有一柜。一批上柜，另一批超期直售',()=>{
  const cash=pair();
  assert.equal(shelfPlan(rackWatch().rows,0).extra,3600);
  step(18*DAY_SECONDS,0,1);
  assert.deepEqual(warehouse.map(l=>[l.tray,l.t,l.liters]),[[0,18,48],[1,18,48]]);
  assert.equal(sendFresh(warehouse[1].id),false);
  assert.ok(sendFresh(warehouse[0].id));
  setWorldDay(22);assert.equal(freshWatch().old,1);
  setWorldDay(30);assert.equal(freshWatch().ready,false);
  sellStack('greens');
  assert.equal(economy.revenue,cash-800);
});
test('优先照明、第9日自动换层、第18日收齐，第21、33日收到两笔，回拨不重发',()=>{
  const cash=pair();
  assert.ok(powerRack('lower'));
  assert.equal(shelfPlan(rackWatch().rows,0).extra,7200);
  setWorldDay(9);assert.equal(warehouse[0].tray,1);
  assert.ok(sendFresh(warehouse[0].id));
  assert.equal(rackWatch().rows[0].power,1);
  const save=structuredClone(exportSnapshot());
  resetGame();assert.ok(applySnapshot(save));assert.equal(freshWatch().run.crop,'greens');
  setWorldDay(18);assert.equal(freshWatch().waiting,1);
  assert.equal(sendFresh(warehouse[0].id),false);
  setWorldDay(21);assert.ok(sendFresh(warehouse[0].id));
  setWorldDay(40);setWorldDay(0);setWorldDay(40);
  assert.equal(economy.revenue,cash+2800);assert.equal(warehouse.length,0);
});
test('分灯三次，中途加苗。拆小步与一次跨越均按完成时刻入仓，功率不凭空增加',()=>{
  const run=small=>{
    const r={...blankRack(),site:{}},cash={revenue:1e4};
    const lots=[];
    plantTray(r,0,cash,0);plantTray(r,3,cash,1);
    routePower(r,4,'lower');routePower(r,5,'upper');
    routePower(r,6,'split');
    const rows=rackPlan(r,6);
    assert.deepEqual(rows.map(t=>t.left),[4.5,7.5]);
    if(small)for(let d=6;d<24;d+=.5)lots.push(...clearTrays(r,d));
    lots.push(...clearTrays(r,30));
    return lots.map(t=>[t.i,t.due]);
  };
  assert.deepEqual(run(false),[[0,15],[1,18]]);assert.deepEqual(run(true),run(false));
});
test('装架避开中枢、设备、等料槽，余下分区不能再占用叶菜架',()=>{
  resetGame();installRack();const first=rackSite();
  assert.notDeepEqual(first,{bi:L.HUBX,bj:L.HUBZ});
  assert.equal(requestCulture(0,'grub','feed',first),false);
  assert.equal(startCulture(0,'grub',first).ok,false);
  assert.equal(startMill(first).ok,false);
  resetGame();assert.ok(requestCulture(0,'grub','meal',first));assert.ok(installRack());
  assert.notDeepEqual(rackSite(),first);
  resetGame();assert.ok(startMill(first).ok);assert.ok(installRack());assert.notDeepEqual(rackSite(),first);
});
test('读档前拒绝损坏的排期、重叠的场地，老档空架可用',()=>{
  pair();
  const s=structuredClone(exportSnapshot());
  for(const diff of [{need:[10,0]},{mode:'other'},{site:null},{site:{bi:L.HUBX,bj:L.HUBZ}},{since:Infinity}]){
    assert.equal(applySnapshot({...s,rack:{...s.rack,...diff}}),false);
  }
  delete s.rack;assert.ok(applySnapshot(s));assert.equal(rackSite(),null);
});
test('同柜可改选另一种鲜菜，同品类不跳过早批，不重复结算，不重置时限',()=>{
  const lots=['greens','cabbage','greens'].map((crop,i)=>({id:i+1,t:i,crop,liters:48,listPrice:2700}));
  const fresh=emptyFresh();
  assert.equal(freshBoard(fresh,lots,2).options.length,2);
  assert.equal(consignFresh(fresh,lots,2,3),false);
  assert.ok(consignFresh(fresh,lots,2,2));
  assert.ok(validFresh(fresh));assert.equal(fresh.run.crop,'cabbage');
  assert.equal(consignFresh(fresh,lots,2,1),false);
  assert.equal(lots.length,2);
  fresh.run.crop='bad';assert.equal(validFresh(fresh),false);
});
