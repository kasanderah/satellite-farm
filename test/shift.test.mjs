import test from 'node:test';
import assert from 'node:assert/strict';
import { shiftSeconds, runShift, shiftEvents, restoreLedger } from '../src/shift.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { emptyFreight, freightBoard, bookFreight, advanceFreight } from '../src/freight.js';
import { supplyOffer } from '../src/supply.js';

const state=(day,opts={})=>({
  day,stock:{},fields:[],slots:[],duty:null,mill:{state:'none'},
  ship:freightBoard(emptyFreight(),[],day),offer:supplyOffer([],day,-1),...opts
});
const tank=(slot,ready=false)=>({slot,name:'蛴螬',start:0,end:65,ready});
const voyage=()=>{const f=emptyFreight();bookFreight(f,[],0,'voyage');return f;};

test('一批拉斯提卡分给车间后有余量才需要手动处理，不按原始收成判断',()=>{
  const a=state(4),last={crop:'lastika',liters:136,outcome:'stored'};
  const b=state(5,{fields:[{id:'p',plot:'B',last}]});
  assert.equal(shiftEvents(a,b)[0].stop,false);
  b.stock.lastika=36;
  assert.equal(shiftEvents(a,b)[0].stop,true);
  assert.equal(shiftEvents(b,{...b,day:6}).length,0);
  const c=state(7,{fields:[{id:'p',plot:'B',last:{...last,outcome:'rot',liters:0}}]});
  assert.equal(shiftEvents(b,c)[0].stop,true);
});
test('全批口粮直接进舱，另一项蛋白没到也不用重复停机',()=>{
  const f=voyage();
  const a=state(24,{mill:{job:{recipe:'lastika-dry',doneAt:25}},ship:freightBoard(f,[],24)});
  const cargo=[{id:1,t:25,crop:'ration',liters:20,unit:'盒',listPrice:25000}];
  advanceFreight(f,cargo,25);
  const b=state(25,{ship:freightBoard(f,cargo,25)});
  assert.equal(b.ship.ready,false);
  assert.equal(shiftEvents(a,b)[0].stop,false);
  assert.equal(shiftEvents(a,state(25))[0].stop,true);
});
test('同熟时保留代收与手动两张凭据，交接只停一次',()=>{
  const a=state(64.99,{duty:0,slots:[tank(0),tank(1)]});
  const b=state(65,{slots:[tank(1,true)]});
  const run=runShift(a,true);
  const {events,end}=run.advance(()=>b);
  assert.deepEqual(events.map(e=>[e.slot,e.stop]),[[0,false],[1,true]]);
  assert.match(end,/02 号槽/);
  assert.deepEqual(shiftEvents(b,{...b,day:65.1}),[]);
});
test('交接时停略过已预约的建成，逐项停照常报告',()=>{
  const m={state:'build',readyAt:3,next:'lastika-dry'};
  const a=state(2.99,{mill:m}),b=state(3,{mill:{...m,state:'ready'}});
  assert.equal(runShift(a,true).advance(()=>b).end,'');
  assert.match(runShift(a,false).advance(()=>b).end,/建成/);
});
test('手动槽、补给换单和开航前最后一天分别截短正常步长',()=>{
  for(const s of [state(64.99,{slots:[tank(0)]}),state(23.99),state(70.99,{ship:freightBoard(voyage(),[],70.99)})]){
    assert.ok(Math.abs(shiftSeconds(s,99)-DAY_SECONDS/100)<1e-7);
  }
  assert.equal(shiftSeconds(state(0),72),24);
});
test('缺货在开航前最后一日预警，再推进才退仓。未接单也会在换班时停',()=>{
  const f=voyage();
  const a=state(70.99,{ship:freightBoard(f,[],70.99)});
  const b=state(71,{ship:freightBoard(f,[],71)});
  assert.match(runShift(a,true).advance(()=>b).end,/缺货/);
  assert.equal(runShift(b,true).advance(()=>({...b,day:71.02})).end,'');
  advanceFreight(f,[],72);
  assert.match(runShift(b,true).advance(()=>state(72,{ship:freightBoard(f,[],72)})).end,/退仓/);
  assert.match(runShift(state(71.99),true).advance(()=>state(72)).end,/新船期/);
});
test('恰在船期同刻成熟，摘要先报退仓，台账保留待收提示',()=>{
  const f=voyage();
  const a=state(71.99,{ship:freightBoard(f,[],71.99),slots:[{...tank(1),start:7,end:72}]});
  advanceFreight(f,[],72);
  const b=state(72,{ship:freightBoard(f,[],72),slots:[{...tank(1,true),start:7,end:72}]});
  const result=runShift(a,true).advance(()=>b);
  assert.match(result.end,/退仓/);
  assert.ok(result.events.some(e=>e.label.includes('待收')));
});
test('补给每期可交时提醒一次，若还有余货则新一期再提醒',()=>{
  const offer=day=>supplyOffer([{crop:'tuber',liters:160,listPrice:16000}],day,-1);
  const s=day=>state(day,{offer:offer(day)});
  assert.match(runShift(state(12),true).advance(()=>s(13)).end,/可交付/);
  assert.equal(shiftEvents(s(13),s(14)).length,0);
  assert.match(runShift(s(23.99),true).advance(()=>s(24)).end,/可交付/);
});
test('台账只读末十六条，异常记录丢弃，不会随读档触发经济操作',()=>{
  const rows=Array.from({length:20},(_,day)=>({station:'warehouse',label:'鲜薯补给',day,stop:false,slot:null}));
  assert.deepEqual(restoreLedger(rows),rows.slice(-16));
  assert.deepEqual(restoreLedger([null,{...rows[0],slot:5},{}]),[]);
  assert.deepEqual(restoreLedger(undefined),[]);
});
