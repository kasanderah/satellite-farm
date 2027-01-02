import assert from 'node:assert/strict';
import test from 'node:test';
import { kitchenWatch, emptyKitchen,validKitchen,bookKitchen,dropKitchen,runKitchen,kitchenPlan } from '../src/kitchen.js';
import { cutLot } from '../src/rack.js';
import { resetGame, setWorldDay, applySnapshot, exportSnapshot, warehouse, economy, step, sowRack, installRack, powerRack,
  mealWatch, mealQuote, orderMeal, cancelMeal, sendFresh, freshWatch } from '../src/_shared.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { shiftSeconds } from '../src/shift.js';
const greens=(t=0,i=0,id=i+1)=>cutLot({due:t,i},id);
const oil=(qty=10,t=0,id=3)=>({id,crop:'soy-oil',liters:qty,listPrice:qty*540,t,unit:'kg'});
const pair=()=>[greens(),greens(0,1)];
const advance=d=>step(d*DAY_SECONDS,0);
function start(){
  resetGame();
  const before=economy.revenue;
  assert.ok(installRack());assert.ok(sowRack(0));assert.ok(sowRack(1));
  return before;
}
test('等料仍可试排，装箱不跳班，签收后才允许等下一班',()=>{
  const k=emptyKitchen(),cash={revenue:800};
  assert.equal(kitchenWatch(k,0).phase,'open');
  bookKitchen(k,0,'plain');
  const plan=kitchenPlan(k,0,[],[{due:18},{due:18}],null,800,'plain');
  assert.equal(plan.phase,'waiting');assert.equal(plan.eta,18);
  runKitchen(k,pair(),cash,0);assert.equal(kitchenWatch(k,0).phase,'packing');
  runKitchen(k,[],cash,2);assert.equal(kitchenWatch(k,2).phase,'closed');
  assert.equal(kitchenWatch(k,24).phase,'open');
});
test('清装计划按两盘最迟收获日开工，跨整班只扣款和签收一次',()=>{
  const cash=start();
  assert.equal(mealQuote('plain').eta,18);
  assert.ok(orderMeal('plain'));assert.equal(orderMeal('dressed'),false);
  assert.equal(economy.revenue,cash-9800);
  advance(26);
  assert.equal(mealWatch().last.start,18);
  assert.equal(mealWatch().last.at,20);
  assert.equal(economy.revenue,cash+1400);
  assert.equal(warehouse.length,0);
  setWorldDay(18);assert.equal(orderMeal('plain'),false);
  setWorldDay(24);assert.ok(orderMeal('plain'));assert.ok(cancelMeal());
  assert.equal(economy.revenue,cash+1400);
});
test('先照一层的早批超期，预约未锁料，截止未成单不扣款，余菜可售',()=>{
  const cash=start();powerRack('upper');
  assert.equal(mealQuote('plain').eta,null);
  assert.ok(orderMeal('plain'));advance(18);
  assert.equal(mealQuote('plain').greens,48);assert.equal(mealQuote('plain').stale,48);
  assert.equal(warehouse.length,2);
  advance(4);assert.equal(mealWatch().last.expired,true);
  assert.equal(economy.revenue,cash-9800);
  assert.equal(warehouse.length,2);
  assert.equal(cancelMeal(),false);assert.equal(orderMeal('plain'),false);
});
test('未齐料可以撤销，缺豆油也不占柜，寄售货不得同时配餐',()=>{
  start();assert.ok(orderMeal('dressed'));assert.ok(cancelMeal());advance(18);
  assert.equal(warehouse.length,2);assert.ok(orderMeal('dressed'));
  assert.ok(sendFresh(warehouse[0].id));assert.ok(freshWatch().run);
  const bill=economy.revenue;
  warehouse.push(oil());advance(5);
  assert.equal(mealWatch().last.expired,true);assert.equal(warehouse.length,2);
  assert.equal(warehouse[1].liters,10);assert.equal(economy.revenue,bill);
});
test('多批拼料先取最早到期批，油量和金额同时扣除，余货与无关批保留',()=>{
  const s=emptyKitchen(),ledger={revenue:600};
  const lots=[greens(3,0,4),greens(0,1,9),greens(1,1,2),{...greens(1,0,3),liters:30,listPrice:1687.5},oil(.5,0,5),oil(3,0,6)];
  assert.ok(bookKitchen(s,4,'dressed'));
  assert.equal(runKitchen(s,lots,ledger,4).type,'batch');
  assert.deepEqual(s.job.picks.map(x=>x.id),[2,3,4,5,6]);
  assert.deepEqual(lots.map(x=>[x.id,x.liters,x.listPrice]),[[4,30,1687.5],[9,48,2700],[6,1.5,810]]);
  assert.equal(ledger.revenue,0);
  assert.ok(validKitchen(s));assert.equal(dropKitchen(s),false);
  assert.equal(runKitchen(s,lots,ledger,5.99),null);
  assert.equal(runKitchen(s,lots,ledger,6).pay,15000);
  assert.equal(runKitchen(s,lots,ledger,6),null);
});
test('同一时刻刚满四日的菜、未到仓的油、差一点服务费都不能扣料开工',()=>{
  const k=emptyKitchen(),ledger={revenue:599},lots=[...pair(),oil(10,3)];
  assert.ok(bookKitchen(k,0,'dressed'));
  for(const d of [0,3,4]){if(d===4)ledger.revenue=600;assert.equal(runKitchen(k,lots,ledger,d),null);}
  assert.equal(lots.length,3);assert.ok(dropKitchen(k));
  assert.equal(bookKitchen(k,22,'plain'),false);
  assert.equal(bookKitchen(k,24,'bad'),false);
  assert.ok(bookKitchen(k,24,'plain'));
});
test('交班前 2 日严格截止，临界点不扣货，前一刻开工仍按时签收',()=>{
  for(const d of [22,21.999]){
    const k=emptyKitchen(),ledger={revenue:400},lots=[greens(19),greens(19,1)];
    bookKitchen(k,0,'plain');
    const hit=runKitchen(k,lots,ledger,d);
    assert.equal(hit.type,d===22?'return':'batch');
    assert.equal(lots.length,d===22?2:0);
    runKitchen(k,lots,ledger,24);assert.equal(ledger.revenue,d===22?400:11600);
    assert.equal(bookKitchen(k,23.9,'dressed'),false);
  }
});
test('旧档空单和等料、装箱、签收三阶段可恢复，坏凭据不得污染当前仓库',()=>{
  const cash=start();
  const old=structuredClone(exportSnapshot());delete old.kitchen;
  assert.ok(applySnapshot(old));assert.deepEqual(mealWatch().order,null);
  assert.ok(orderMeal('plain'));assert.ok(applySnapshot(structuredClone(exportSnapshot())));
  advance(19);
  const s=structuredClone(exportSnapshot());assert.equal(s.kitchen.job.start,18);
  for(const alter of [
    j=>j.at++,j=>j.id='dressed',j=>j.picks[0].qty--,j=>j.picks[0].t-=4,
    j=>j.picks[0].id=j.picks[1].id,j=>j.picks[0].tray=4,j=>j.picks[0].t=19]){
    const bad=structuredClone(s);alter(bad.kitchen.job);
    assert.equal(applySnapshot(bad),false);
  }
  assert.ok(applySnapshot(s));advance(1);
  assert.ok(applySnapshot(structuredClone(exportSnapshot())));advance(1);
  assert.equal(economy.revenue,cash+1400);
});
test('只试排已开机的榨油工位，交接在领料截止、提醒日和签收时刻截步',()=>{
  const k=emptyKitchen(),lots=[greens(12)],rows=[{due:14}];
  const check=press=>kitchenPlan(k,12,lots,rows,press,1200,'dressed');
  assert.equal(check().eta,null);
  assert.equal(check({recipe:'soy-press',doneAt:15}).eta,15);
  assert.equal(check({recipe:'soy-press',doneAt:16}).eta,null);
  const sec=(day,meal)=>shiftSeconds({day,meal,offer:{next:24},ship:{due:72},mill:{},slots:[]},72);
  for(const d of [21,22])assert.ok(Math.abs(sec(d-.01,{order:{},end:22})-.01*DAY_SECONDS)<1e-7);
  assert.ok(Math.abs(sec(19.99,{job:{at:20}})-.01*DAY_SECONDS)<1e-7);
});
