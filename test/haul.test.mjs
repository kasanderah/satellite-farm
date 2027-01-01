import test from 'node:test';
import assert from 'node:assert/strict';
import {HAUL,returnSupply,emptyHaul,haulBoard,assignHaul,catchHarvest,sendHaul,settleHaul,validHaul} from '../src/haul.js';
import {freshBoard,emptyFresh} from '../src/fresh.js';
import {shiftEvents,shiftSeconds} from '../src/shift.js';
import {DAY_SECONDS} from '../src/world-clock.js';
import {fields,rigs,focus,L,toWorld,resetGame,economy,warehouse,exportSnapshot,applySnapshot,
  haulWatch,requestHaul,dispatchHaul,step,setPaused,worldDay} from '../src/_shared.js';
import {bootSlice,tickSlice,scheduleSeason} from '../src/b-bind.js';
import {bootFieldStageSource} from '../src/field-stage-live.js';

const lot=(id=1,t=5,crop='tuber')=>({id,t,crop,liters:80,listPrice:8000,unit:'L',quality:1.3,
  i:id,j:2,fieldId:id+':2',name:crop});
const start=(first=lot())=>{
  const s=emptyHaul();
  assert.ok(assignHaul(s,'all'));
  assert.ok(catchHarvest(s,first));
  return s;
};

test('空车可以撤回，只拦截指定作物，装货后不能撤回或改派',()=>{
  const s=emptyHaul();
  assert.ok(!catchHarvest(s,lot()));
  assert.ok(!assignHaul(s,'toString'));
  assert.ok(assignHaul(s,'soy'));
  assert.ok(assignHaul(s,null));
  assert.ok(assignHaul(s,'tuber'));
  assert.ok(!catchHarvest(s,lot(1,5,'soy')));
  assert.ok(catchHarvest(s,lot()));
  assert.ok(!assignHaul(s,null));
  assert.ok(!assignHaul(s,'soy'));
  assert.equal(haulBoard(s,5).phase,'load');
  assert.ok(!sendHaul(s,'hub',5.249));
  assert.ok(!sendHaul(s,'unknown',5.25));
  assert.ok(sendHaul(s,'store',5.25));
  assert.ok(!sendHaul(s,'hub',5.25));
  assert.ok(!catchHarvest(s,lot(2,5.5)));
});

test('厢位互斥，第二批要在最晚出发前完成侧卸',()=>{
  const s=start();
  assert.ok(!catchHarvest(s,lot(2,5.249)));
  assert.ok(!catchHarvest(s,lot(2,12.75)));
  assert.ok(catchHarvest(s,lot(2,12.74,'cabbage')));
  assert.ok(!catchHarvest(s,lot(3,12.99)));
  assert.ok(!sendHaul(s,'hub',13));
  assert.equal(settleHaul(s,13),null);
  assert.ok(s.trip.auto);
  assert.deepEqual(settleHaul(s,13.5).unload.map(l=>l.id),[1,2]);
  assert.equal(settleHaul(s,20),null);
});

test('两批分摊一次运费，签收前不结款，签收后不会进仓或重付',()=>{
  const s=start();
  assert.equal(haulBoard(s,5.25).pay,7200);
  assert.ok(catchHarvest(s,lot(2,6)));
  assert.equal(haulBoard(s,6.25).pay,16800);
  assert.ok(sendHaul(s,'hub',6.25));
  assert.equal(settleHaul(s,8.249),null);
  const x=settleHaul(s,8.25);
  assert.deepEqual(x.unload,[]);
  assert.equal(x.receipt.pay,16800);
  assert.equal(s.filter,null);
  assert.equal(settleHaul(s,8.25),null);
  assert.ok(!catchHarvest(s,lot(3,9)));
});

test('跨过等待与路途两个边界仍然只退回原批，甘蓝保鲜期从采收起算',()=>{
  const l=lot(1,5,'cabbage');
  const s=start(l);
  const {receipt,unload}=settleHaul(s,50);
  assert.equal(receipt.at,13.5);
  assert.equal(receipt.pay,0);
  assert.deepEqual(unload,[l]);
  assert.equal(freshBoard(emptyFresh(),unload,receipt.at).old,1);
  assert.equal(settleHaul(s,51),null);
  assert.ok(validHaul(s,{worldDay:50}));
});

test('拒绝重复批号、仓中和车上重叠、非法行程和伪造回款',()=>{
  const s=start();
  assert.ok(validHaul(s,{worldDay:5}));
  for(const slot of [{warehouse:[lot()]},{freight:{order:{cargo:[lot()]}}},{fresh:{run:lot()}}])
    assert.ok(!validHaul(s,{worldDay:5,...slot}));
  assert.ok(!validHaul({...s,bins:[lot(),lot(1,6)]},{worldDay:6}));
  assert.ok(!validHaul({...s,bins:[lot(),lot(2,8),lot(3,9)]},{worldDay:10}));
  assert.ok(sendHaul(s,'hub',6));
  assert.ok(!validHaul(s,{worldDay:8}));
  assert.ok(validHaul(s,{worldDay:7}));
  const x=structuredClone(s);
  x.trip.start=5;
  assert.ok(!validHaul(x,{worldDay:5}));
  settleHaul(s,8);
  s.last.pay++;
  assert.ok(!validHaul(s,{worldDay:8}));
});

test('快进在卸完和到站停，等候到期自动发车只记账',()=>{
  const s=start();
  const state=day=>({day,haul:haulBoard(s,day),fields:[],mill:{},slots:[],offer:{},ship:{due:72},stock:{}});
  const a=state(5.245),b=state(5.25);
  assert.ok(Math.abs(shiftSeconds(a,72)-.005*DAY_SECONDS)<1e-7);
  assert.ok(shiftEvents(a,b)[0].stop);
  settleHaul(s,13);
  const c=state(13);
  assert.equal(shiftEvents(b,c)[0].stop,false);
  settleHaul(s,13.5);
  assert.ok(shiftEvents(c,state(13.5))[0].stop);
});

test('真实田块交接、在途存读档、挂车到仓，旧存档不自动开车',()=>{
  bootFieldStageSource(null,'repo');
  resetGame();
  bootSlice({fields,rigs,focus,toWorld,length:L.FIELD,width:L.FIELD,originI:L.HUBX*L.PER+2,
    originJ:L.HUBZ*L.PER+2,paused:()=>false,timeScale:()=>120});
  const old=exportSnapshot();
  delete old.haul;
  const f=fields.find(f=>f.i===focus.i && f.j===focus.j);
  assert.ok(requestHaul('tuber'));
  assert.ok(scheduleSeason(f,'tuber').ok);
  for(let i=0;i<2200&&!haulWatch().bins.length;i++)tickSlice(10);
  assert.equal(warehouse.length,0);
  assert.equal(haulWatch().bins.length,1);
  const bin=haulWatch().bins[0],cash=economy.revenue;
  const reload=()=>assert.ok(applySnapshot(JSON.parse(JSON.stringify(exportSnapshot()))));
  reload();
  setPaused(false);
  step(HAUL.side*DAY_SECONDS,0);
  assert.ok(dispatchHaul('store'));
  reload();
  step(.6*DAY_SECONDS,0);
  assert.equal(haulWatch().last.at,bin.t+.75);
  assert.equal(warehouse.length,1);
  assert.equal(warehouse[0].id,bin.id);
  assert.equal(warehouse[0].t,bin.t);
  assert.equal(economy.revenue,cash);
  assert.ok(worldDay>bin.t);
  assert.ok(applySnapshot(old));
  assert.equal(haulWatch().phase,'idle');
  assert.equal(haulWatch().last,null);
});

test('回仓补给估算计入品质，已交付、已有足额库存或已发中枢不再提示',()=>{
  const s=start();
  const b=haulBoard(s,5.25);
  const alt=returnSupply(b,5.25,[],-1);
  assert.equal(alt.price,12900);
  assert.equal(alt.gain,4900);
  assert.equal(returnSupply(b,5.25,[],0),null);
  assert.equal(returnSupply(b,5.25,[lot(8)],-1),null);
  sendHaul(s,'hub',5.25);
  assert.equal(returnSupply(haulBoard(s,5.25),5.25,[],-1),null);
});
