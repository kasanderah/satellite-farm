import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyCompost,validCompost,compostBoard,chargeCompost,releaseCompost } from '../src/compost.js';
import { quoteInputs,refundInputs,takeInputs } from '../src/inputs.js';
import { shiftEvents,runShift } from '../src/shift.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { emptyFreight,freightBoard } from '../src/freight.js';
import { supplyOffer } from '../src/supply.js';
import { resetGame,stores,economy,exportSnapshot,applySnapshot,loadCompost,takeCompost,compostWatch,setWorldDay,cultureFeedPlan } from '../src/_shared.js';
const setup=()=>({s:emptyCompost(),stock:{peel:4,seed:0,fertilizer:0,frass:0},cash:{revenue:4000}});
test('单批回肥只在投料时扣料和水电，缺料、缺钱和忙碌都不扣款',()=>{
  const {s,stock,cash}=setup();
  for(const [peel,revenue] of [[4,119],[3,999],[0,120]]){
    const a={peel},b={revenue};
    assert.equal(chargeCompost(s,0,a,b),false);
    assert.deepEqual([a.peel,b.revenue,s.start],[peel,revenue,null]);
  }
  stock.peel=8;
  assert.ok(chargeCompost(s,0,stock,cash));
  assert.ok(!chargeCompost(s,5,stock,cash));
  assert.deepEqual([stock.peel,cash.revenue,s.start],[4,3880,0]);
  assert.equal(releaseCompost(s,7.99999,stock,true),null);
  assert.equal(releaseCompost(s,8,stock),null);
  assert.ok(compostBoard(s,8,stock,cash).early);
  assert.equal(releaseCompost(s,8,stock,true).qty,.5);
  assert.ok(chargeCompost(s,8,stock,cash));
  assert.equal(releaseCompost(s,18,stock),null);
  assert.equal(releaseCompost(s,35,stock).at,26);
  assert.equal(releaseCompost(s,36,stock),null);
  assert.equal(stock.fertilizer,1.5);
  assert.ok(validCompost(s));
});

test('同批早取和足期互斥，播种缺口按实际用肥计，撤销逐份归还',()=>{
  for(const [at,qty,paid] of [[8,.5,2250],[17.99,.5,2250],[18,1,1800],[100,1,1800]]){
    const {s,stock,cash}=setup();
    chargeCompost(s,0,stock,cash);
    releaseCompost(s,at,stock,true);
    assert.equal(releaseCompost(s,108,stock),null);
    assert.equal(stock.fertilizer,qty);
    const q=quoteInputs(1,stock,true,'tuber');
    assert.equal(q.paid,paid);
    const f={};
    takeInputs(f,q.tickets[0],stock,cash);
    assert.equal(stock.fertilizer,0);
    refundInputs(f,stock,cash);
    assert.equal(stock.fertilizer,qty);assert.equal(cash.revenue,3880);
  }
});

test('旧档没有回肥仓时可读，新档读回不重复给肥，投过的皮不能再抵饲料',()=>{
  resetGame();stores.peel=4;stores.fertilizer=0;
  const old=exportSnapshot();delete old.compost;
  assert.equal(cultureFeedPlan('grub').peel,4);
  const before=economy.revenue;
  assert.ok(loadCompost());assert.equal(cultureFeedPlan('grub').peel,0);
  const reload=()=>assert.ok(applySnapshot(JSON.parse(JSON.stringify(exportSnapshot()))));
  reload();
  assert.equal(economy.revenue,before-120);
  setWorldDay(8);assert.ok(compostWatch().early);
  reload();assert.ok(takeCompost());
  reload();setWorldDay(18);
  assert.equal(stores.fertilizer,.5);
  assert.equal(takeCompost(),null);
  assert.ok(applySnapshot(old));assert.equal(compostWatch().last,null);
  assert.equal(stores.peel,4);
  assert.ok(loadCompost());setWorldDay(20);reload();setWorldDay(30);
  assert.equal(stores.fertilizer,1);assert.equal(compostWatch().last.at,18);
  resetGame();assert.equal(compostWatch().last,null);
});

test('异常回肥单拒绝加载，收料时间与数量必须匹配',()=>{
  const last={at:10,start:1,qty:.5};
  for(const row of [null,{}, {start:-1,last:null},{start:9,last},{start:null,last:{...last,at:8}},
    {start:null,last:{...last,qty:1}},{start:null,last:{...last,at:19}},{start:null,last:{...last,qty:2}}]){
    assert.equal(validCompost(row),false);
  }
  assert.ok(validCompost({start:10,last}));
  resetGame();
  const snap=exportSnapshot();
  assert.equal(applySnapshot({...snap,compost:{start:9,last}}),false);
  assert.deepEqual(exportSnapshot().compost,snap.compost);
});

test('跨船期快进，在第 8 日、开航及第 18 日各停一次',()=>{
  const {s,stock,cash}=setup();
  let day=60.125;
  chargeCompost(s,day,stock,cash);
  const view=()=>({day,stock:{},fields:[],slots:[],duty:null,mill:{state:'none'},ship:freightBoard(emptyFreight(),[],day),
    offer:supplyOffer([],day,-1),compost:compostBoard(s,day,stock,cash)});
  function skip(){
    const run=runShift(view(),true);
    for(let i=0;i<2000;i++){
      const result=run.advance(dt=>{
        day+=dt/DAY_SECONDS;
        releaseCompost(s,day,stock);
        return view();
      });
      if(result.end)return result.end;
    }
    assert.fail('no stop');
  }
  assert.match(skip(),/早取/);assert.ok(Math.abs(day-68.125)<1e-8);
  assert.equal(shiftEvents(view(),view()).length,0);
  assert.match(skip(),/船期/);assert.ok(Math.abs(day-72)<1e-8);
  assert.match(skip(),/肥料已入库/);assert.ok(Math.abs(day-78.125)<1e-8);
  assert.equal(stock.fertilizer,1);
});
