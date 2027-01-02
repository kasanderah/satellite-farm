import test from 'node:test';
import assert from 'node:assert/strict';
import {chillBin,coldQuote,validCooling} from '../src/cold.js';
import {emptyHaul,assignHaul,catchHarvest,haulBoard,sendHaul,sendSplit,settleHaul} from '../src/haul.js';
import {COLD,emptyFresh,freshBoard,freshUntil,consignFresh,settleFresh,validFresh} from '../src/fresh.js';
import {pickPlan} from '../src/picking.js';
import {resetGame,applySnapshot,exportSnapshot,chillHaul,dispatchHaul,step,warehouse,economy,sendFresh} from '../src/_shared.js';
import {DAY_SECONDS} from '../src/world-clock.js';

const lot=(id,t,crop='cabbage')=>({id,t,crop,quality:1,unit:'L',liters:96,listPrice:10800,i:id,j:2,fieldId:id+':2',name:'甘蓝'});
function truck(...lots){
  const h=emptyHaul();
  assignHaul(h,'all');
  for(const l of lots)assert.ok(catchHarvest(h,l));
  return h;
}
const pair=()=>truck(lot(1,0),lot(2,2.75));
const quote=(h,t,free=0,stock=[])=>coldQuote(haulBoard(h,t),t,stock,{due:free},2000);
test('接车、等下一厢、装货中与发车后拒绝重复扣费，鲜期截止不复活',()=>{
  const cash={revenue:1799};
  const a=truck(lot(1,0));
  assert.ok(!chillBin(a,.25,cash,1));cash.revenue++;
  for(const d of [0,.2499,4,8,NaN])assert.ok(!chillBin(a,d,cash,1));
  assert.ok(!catchHarvest(emptyHaul(),lot(1,0,'greens')));
  assert.ok(!chillBin(truck(lot(1,0,'soy')),1,cash,1));
  assert.ok(!chillBin(a,.25,cash,2));
  assert.equal(cash.revenue,1800);
  assert.ok(chillBin(a,.25,cash,1));assert.equal(cash.revenue,0);
  assert.ok(catchHarvest(a,lot(2,1)));
  cash.revenue=4000;
  assert.ok(!chillBin(a,1.25,cash,2));assert.ok(!chillBin(a,1.25,cash,1));
  const b=pair();
  assert.ok(!chillBin(b,2.8,cash,1));
  assert.ok(sendHaul(b,'store',3));assert.ok(!chillBin(b,3,cash,2));
  assert.equal(cash.revenue,4000);
});
test('报价按同一鲜菜柜估算，早批盖错少收、晚批付费可多上一次，现有占柜影响报价',()=>{
  const h=pair(),before=structuredClone(h);
  const b=quote(h,3);
  assert.deepEqual(b.rows.map(r=>r.delta),[-1800,5400]);
  assert.deepEqual(b.rows[1].plan.orders.map(o=>[o.id,o.at]),[[1,3.5],[2,15.5]]);
  assert.equal(quote(h,3,4).rows[1].delta,-1800);
  assert.equal(quote(h,3,8).rows[1].delta,5400);
  assert.equal(quote(h,3,8).current.orders.length,0);
  assert.equal(quote(h,3.5).rows[1].delta,-1800);
  assert.equal(quote(h,4).rows[0].reason,'超期');
  assert.deepEqual(h,before);
});
test('同品种按真截止先后，早收的冷链菜让常温菜先上，满十四日只能直售，叶菜不变',()=>{
  const a={...lot(1,0),coldAt:3.99},b=lot(2,3),c=lot(3,3,'greens');
  const stock=[a,b,c],f=emptyFresh();
  assert.equal(freshUntil(a),14);assert.equal(freshUntil(c),7);
  assert.deepEqual(freshBoard(f,stock,4).options.map(o=>o.id),[2,3]);
  assert.equal(consignFresh(f,stock,4,1),false);
  assert.equal(freshBoard(f,stock,13.9999).first,1);
  assert.equal(freshBoard(f,stock,14).old,3);
  const summary=day=>pickPlan(stock,day,-1,{key:'cabbage|L',mode:'fifo'}).rows.map(r=>r.stale);
  assert.deepEqual(summary(7),[false,true]);assert.deepEqual(summary(14),[true,true]);
});
test('转仓不刷新冷链时钟，自动回仓仍保留原批，直售没有冷链加价',()=>{
  for(const direct of [true,false]){
    const h=truck(lot(1,1)),cash={revenue:2000};chillBin(h,4.5,cash,1);
    if(direct)assert.ok(sendHaul(h,'hub',5));
    const done=settleHaul(h,15);
    assert.equal(cash.revenue,200);
    if(direct){assert.equal(done.receipt.pay,10560);assert.equal(done.unload.length,0);}
    else {assert.equal(done.receipt.at,9.5);assert.equal(freshUntil(done.unload[0]),15);}
  }
});
test('分送部分量沿用冷藏，首站取货与末站卖出守恒，旧签与异常签区分',()=>{
  const h=pair();chillBin(h,3,{revenue:1800},2);
  assert.ok(sendSplit(h,[96,48],3));
  const {unload}=settleHaul(h,3.5);
  assert.equal(unload[1].sourceId,2);
  assert.equal(unload[1].coldAt,3);assert.equal(unload[1].liters,48);
  assert.equal(freshUntil(unload[1]),16.75);
  assert.equal(h.bins[0].liters,48);
  const snapshot={warehouse:unload.map(l=>({...l,receivedAt:3.5})),haul:h,worldDay:3.5};
  assert.ok(validCooling(snapshot));snapshot.warehouse[1].receivedAt=3.4;
  assert.ok(!validCooling(snapshot));assert.equal(settleHaul(h,8).receipt.pay,4080);
});
test('实单先收常温再收冷链，存档只记一次，污染冷藏时间的存档不进入现场',()=>{
  resetGame();
  const start=exportSnapshot();start.worldDay=3;start.haul=pair();
  assert.ok(applySnapshot(start));assert.ok(chillHaul(2));
  const paid=exportSnapshot();
  assert.equal(paid.revenue,start.revenue-COLD.fee);
  for(const change of [l=>l[1].coldAt=4,l=>l[1].coldAt=null,l=>l[1].coldAt=2.9,l=>l[0].coldAt=2,l=>l[1].crop='soy']){
    const broken=structuredClone(paid);change(broken.haul.bins);
    assert.ok(!applySnapshot(broken));
  }
  assert.ok(applySnapshot(paid));assert.ok(!chillHaul(1));
  assert.ok(dispatchHaul('store'));step(.5*DAY_SECONDS,0);
  assert.ok(applySnapshot(exportSnapshot()));assert.ok(sendFresh(1));
  step(12*DAY_SECONDS,0);assert.equal(warehouse.length,1);
  assert.ok(sendFresh(2));
  const record=exportSnapshot();
  assert.ok(applySnapshot(record));assert.equal(warehouse.length,0);
  const invalid=structuredClone(record);delete invalid.fresh.run.coldAt;
  assert.ok(!applySnapshot(invalid));step(12*DAY_SECONDS,0);
  assert.equal(economy.revenue,start.revenue+34200);
  assert.ok(applySnapshot(exportSnapshot()));assert.equal(economy.revenue,start.revenue+34200);
});
test('连续选择首厢、次厢或常温，420 组不同采收间隔、到仓时刻和空柜日的试排与实收一致',()=>{
  let n=0;
  for(let gap=.25;gap<=3.5;gap+=.25)for(const delay of [0,.25,.5,1,2])
    for(const free of [0,3,5,7,12,15]){
      const day=gap+.25+delay;
      const a=truck(lot(1,0),lot(2,gap));
      const stock=delay===.25?[lot(3,gap)]:[];
      const q=quote(a,day,free,stock);
      function deliver(id){
        const h=structuredClone(a),cash={revenue:2000},f=emptyFresh();
        if(id)assert.ok(chillBin(h,day,cash,id));
        assert.ok(sendHaul(h,'store',day));
        const {unload}=settleHaul(h,day+.5);
        const items=stock.concat(unload);
        let t=Math.max(free,day+.5);
        while(items.length){
          const b=freshBoard(f,items,t);
          if(!b.ready)break;
          assert.ok(consignFresh(f,items,t,b.first));assert.ok(validFresh(f));
          t+=12;cash.revenue+=settleFresh(f,t).pay;
        }
        return cash.revenue+items.reduce((s,l)=>s+l.listPrice,0);
      }
      const base=deliver();
      for(const r of q.rows)if(!r.reason)assert.equal(deliver(r.id)-base,r.delta);
      n++;
    }
  assert.equal(n,420);
});
