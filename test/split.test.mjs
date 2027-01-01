import test from 'node:test';
import assert from 'node:assert/strict';
import { HAUL,assignHaul,catchHarvest,emptyHaul,haulBoard,haulSlots,sendHaul,sendSplit,settleHaul,splitQuote,validHaul } from '../src/haul.js';
import { splitNeeds,shortfalls } from '../src/split-needs.js';
import { advanceFreight,bookFreight,emptyFreight,freightBoard } from '../src/freight.js';
import { emptyFresh,freshBoard } from '../src/fresh.js';
import { shiftEvents } from '../src/shift.js';

const lot=(id,crop='soy',liters=120,t=id+3)=>({id,crop,liters,t,name:crop,unit:'L',quality:1.25,
  listPrice:liters*100,i:id,j:2,fieldId:id+':2'});
function ready(...bins){
  const h=emptyHaul();
  assert.ok(assignHaul(h,'all'));
  for(const l of bins)assert.ok(catchHarvest(h,l));
  return h;
}
const copy=x=>JSON.parse(JSON.stringify(x));
const valid=(h,worldDay,extra={})=>validHaul(copy(h),{worldDay,...extra});

test('分送必须有两种去向，拒绝坏数量和不足以付运费的尾货',()=>{
  const h=ready(lot(1));
  for(const qty of [null,{},[],[0],[120],[121],[-1],[NaN],[Infinity],[.5],[60,10],[119]])
    assert.equal(sendSplit(h,qty,6),false);
  assert.equal(sendSplit(h,[60],4.2),false);
  const qty=[60];
  assert.ok(sendSplit(h,qty,6));
  qty[0]=1;
  assert.deepEqual(h.trip.split,[60]);
  assert.ok(!sendHaul(h,'hub',6));
  assert.ok(!assignHaul(h,null));
  assert.ok(!sendSplit(h,[65],6));
});

test('两厢分批入仓，保留采收时刻、批号来源和品质，末站只扣一次运费',()=>{
  const a=lot(1),b=lot(2);
  const h=ready(a,b);
  const q=splitQuote(h.bins,[60,0]);
  assert.deepEqual([q.value,q.base,q.sell,q.keep,q.pay],[18000,6000,180,60,19200]);
  assert.ok(sendSplit(h,[60,0],6));
  assert.ok(valid(h,6.1));
  assert.equal(settleHaul(h,6.499),null);
  const first=settleHaul(h,6.5);
  assert.deepEqual(first.unload,[{...a,id:null,sourceId:1,liters:60,listPrice:6000}]);
  assert.equal(first.receipt.pay,0);
  assert.equal(h.trip.via.at,6.5);
  assert.deepEqual(h.trip.via.loaded,[120,120]);
  assert.ok(valid(h,6.5));
  assert.equal(haulBoard(h,6.5).due,8.5);
  assert.equal(settleHaul(h,8.499),null);
  const next=copy(h);
  const end=settleHaul(next,8.5);
  assert.equal(end.receipt.pay,19200);
  assert.equal(end.receipt.liters,180);
  assert.deepEqual(end.unload,[]);
  assert.ok(valid(next,8.5));
  assert.equal(settleHaul(next,999),null);
});

test('跨两站大步、分站小步的货量、余值、回款一致',()=>{
  const a=lot(1),b={...lot(2,'feed_barley'),listPrice:7201};
  for(const qty of [[0,120],[120,0],[21,77],[60,42]]){
    const h=ready(a,b);
    assert.ok(sendSplit(h,qty,6));
    const other=copy(h);
    const once=settleHaul(h,20);
    const first=settleHaul(other,6.5);
    const final=settleHaul(other,8.5);
    assert.deepEqual(once.unload,first.unload);
    assert.deepEqual(once.receipt,final.receipt);
    assert.equal(first.unload.reduce((s,l)=>s+l.liters,0)+final.receipt.liters,240);
    assert.equal(first.unload.reduce((s,l)=>s+l.listPrice,0)+final.receipt.base,19201);
    assert.deepEqual(h,other);
  }
});

test('首厢全卸后次厢位置保持，跨过首批八日上限仍能保存第二程',()=>{
  const h=ready(lot(1),lot(2));
  assert.ok(sendSplit(h,[120,0],11.99));
  const first=settleHaul(h,12.5);
  assert.equal(first.unload[0].id,1);
  assert.deepEqual(haulSlots(haulBoard(h,12.5)),[null,lot(2)]);
  assert.ok(valid(h,12.5,{warehouse:first.unload}));
  assert.ok(!valid(h,12.5,{warehouse:[lot(2)]}));
  const x=copy(h);
  x.trip.via.slots=[0,1];
  assert.ok(!valid(x,12.5));
  const y=copy(h);
  y.trip.via.at++;
  assert.ok(!valid(y,12.5));
});

test('损坏分送单不能在读档时混入普通回仓或自动回仓',()=>{
  const h=ready(lot(1));
  assert.ok(sendSplit(h,[60],6));
  for(const patch of [{split:[0]},{split:[121]},{to:'hub'},{auto:true},{split:null},{via:{}}]){
    const x=copy(h);
    Object.assign(x.trip,patch);
    assert.ok(!valid(x,6.2));
  }
});

test('按空缺分配时，同一升大麦不能同时用于联供和预约制料',()=>{
  const stock=[],ship=emptyFreight();
  bookFreight(ship,stock,30,'galley');
  const f=freightBoard(ship,stock,30);
  const bins=[lot(1,'feed_barley',120,31),lot(2,'feed_barley',120,32)];
  const {qty,needs}=splitNeeds(bins,34,stock,f,'barley-feed',-1);
  assert.deepEqual(qty,[120,0]);
  assert.deepEqual(shortfalls(bins,[80,0],needs),['饲料大麦还缺 40 L']);
  const late=splitNeeds(bins,71.5,stock,f,'barley-feed',-1);
  assert.deepEqual(late.qty,[40,0]);
  assert.ok(late.notes[0].includes('赶不上'));
  const h=ready(...bins);
  assert.ok(sendSplit(h,qty,34));
  const {unload}=settleHaul(h,34.5);
  advanceFreight(ship,unload,34.5);
  assert.equal(ship.order.cargo[0].liters,80);
  assert.equal(unload[0].liters,40);
  assert.equal(h.bins[0].liters,120);
});

test('建议分量先抵扣已有库存，补给换单取预计到仓日，零头向上取整',()=>{
  const bins=[lot(1),lot(2,'tuber',80)];
  const stock=[lot(3,'soy',21.5)];
  assert.deepEqual(splitNeeds(bins,23,stock,{},'soy-press',0).qty,[39,0]);
  assert.deepEqual(splitNeeds(bins,23.5,stock,{},'soy-press',0).qty,[39,80]);
  assert.deepEqual(splitNeeds(bins,23,[lot(3)],{},'soy-press',0).qty,[0,0]);
});

test('联供采用签收日，开航同刻到仓的大麦不能补票，早一刻可赶上',()=>{
  for(const arrival of [71.999,72,72.01]){
    const ship=emptyFreight();
    const flour={...lot(8,'lastika-flour',24,60),unit:'kg'};
    const stock=[flour];
    assert.ok(bookFreight(ship,stock,61,'galley'));
    const grain={...lot(1,'feed_barley',80,70),receivedAt:arrival};
    stock.push(grain);
    const result=advanceFreight(ship,stock,73);
    assert.equal(result.sent,arrival<72);
    assert.equal(stock.length,arrival<72?0:2);
    if(!result.sent)assert.equal(stock.filter(l=>l.crop==='feed_barley')[0].liters,80);
  }
});

test('分送保留甘蓝采收日，按期上柜的时限不会因为仓库签收推迟',()=>{
  const h=ready(lot(1,'cabbage',96,4),lot(2));
  assert.ok(sendSplit(h,[60,0],7.75));
  const {unload}=settleHaul(h,8.25);
  assert.equal(unload[0].t,4);
  assert.equal(freshBoard(emptyFresh(),unload,8.25).old,1);
});

test('值班台在仓库、中枢各停一次，继续推进不会重复交割',()=>{
  const h=ready(lot(1),lot(2));
  const state=day=>({day,haul:haulBoard(h,day),fields:[],mill:{},slots:[],offer:{},ship:{due:72},stock:{}});
  const a=state(6);
  sendSplit(h,[60,0],6);
  const b=state(6);
  assert.equal(shiftEvents(a,b)[0].stop,false);
  settleHaul(h,6+HAUL.store);
  const c=state(6.5);
  assert.equal(shiftEvents(b,c)[0].stop,true);
  assert.equal(shiftEvents(c,state(7)).length,0);
  settleHaul(h,8.5);
  const d=state(8.5);
  const event=shiftEvents(c,d);
  assert.equal(event.length,1);
  assert.match(event[0].label,/19,200/);
  assert.equal(event[0].stop,true);
  assert.equal(shiftEvents(d,state(9)).length,0);
});
