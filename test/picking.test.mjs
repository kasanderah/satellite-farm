import assert from 'node:assert/strict';
import test from 'node:test';
import { pickPlan, useCase } from '../src/picking.js';
import { resetGame, warehouse, economy, exportSnapshot, applySnapshot, previewPick, commitPick, deliverSupply, supplyWatch, setWorldDay } from '../src/_shared.js';
import { selectStock, millQuote, plannedLine } from '../src/mill.js';
const lot=(id,liters,quality,crop='tuber',unit='L')=>({id,liters,quality,crop,unit,listPrice:liters*100,t:id,name:'试收'});
const req={key:'tuber|L',mode:'high'};
const sample=()=>[lot(1,80,1),lot(2,80,1.46)];
const near=(n,m)=>assert.ok(Math.abs(n-m)<1e-7,n+' / '+m);
test('补给按品质拣货，优选比等比多 690，比入仓顺序多 1380，指定批次优先',()=>{
  const stock=sample(),before=structuredClone(stock);
  const p=pickPlan(stock,6,-1,req);
  assert.equal(p.offer.price,13380);
  assert.equal(p.gain,690);
  assert.equal(p.delta,1380);
  assert.equal(p.pay,8000);
  const other=pickPlan(stock,6,-1,{...req,lead:1});
  assert.equal(other.offer.price,12000);
  assert.deepEqual(stock,before);
});

test('成交前复核批次，删批、改价、换单、货量变化和重放旧报价都不能成交',()=>{
  resetGame();warehouse.push(...sample());
  const before=economy.revenue,p=previewPick(req);
  const fail=()=>assert.equal(commitPick(req,p.token,'sell').ok,false);
  const row=warehouse.pop();fail();warehouse.push(row);
  row.listPrice--;fail();row.listPrice++;
  row.liters--;fail();row.liters++;
  assert.equal(commitPick({...req,mode:'low'},p.token,'sell').ok,false);
  setWorldDay(24);fail();
  assert.equal(economy.revenue,before);
  const token=previewPick(req).token;
  assert.ok(commitPick(req,token,'sell').ok);
  assert.ok(!commitPick(req,token,'sell').ok);
  assert.equal(economy.revenue,before+8000);
});

test('只交补给，不售余货，按不同品质跨批加权并保留原始批号，重载不重复给钱',()=>{
  resetGame();warehouse.push(lot(1,60,1),lot(2,40,2),lot(3,60,1.5));
  const before=economy.revenue,p=previewPick(req);
  assert.ok(commitPick(req,p.token,'supply').ok);
  assert.equal(economy.revenue-before,14250);
  assert.deepEqual(warehouse.map(l=>[l.id,l.liters]),[[1,60],[3,20]]);
  assert.ok(applySnapshot(JSON.parse(JSON.stringify(exportSnapshot()))));
  assert.ok(!commitPick(req,previewPick(req).token,'supply').ok);
  assert.ok(!deliverSupply().ok);
  assert.ok(supplyWatch().filled);
  setWorldDay(24);assert.equal(deliverSupply().pay,12375);
  assert.equal(warehouse.length,0);
});

test('保留完整 100 L 冻干批次，部分出库保留采收日期、挂车来源与品质',()=>{
  resetGame();
  const a={...lot(1,91,1.5,'lastika'),sourceId:26,receivedAt:5.5};
  const b=lot(2,83,2,'lastika');
  const extra=lot(3,25,1,'soy');
  warehouse.push(a,b,extra);
  const r={...req,key:'lastika|L'},p=previewPick(r);
  assert.equal(p.target,100);
  assert.ok(commitPick(r,p.token,'sell').ok);
  assert.deepEqual(warehouse.map(l=>l.liters),[17,83,25]);
  assert.equal(a.sourceId,26);assert.equal(a.receivedAt,5.5);assert.equal(a.t,1);
  const m=millQuote(plannedLine('lastika-dry'),selectStock(warehouse,'lastika',100));
  assert.equal(m.bonus,p.selected.bonus);
  assert.equal(m.bonus,3660);
});

test('小数余料和同名异单位互不串批，留料与出售的数量、价值相加始终等于原库存',()=>{
  const s=[lot(1,.122,1,'soy-meal','份'),lot(2,1.25,1,'soy-meal','份'),lot(3,60,1,'soy-meal','kg')];
  for(const amount of [0,.022,.122,.197,1.372]){
    const p=pickPlan(s,4,-1,{key:'soy-meal|份',mode:'fifo',amount});
    assert.equal(p.rows.length,2);
    near(p.rows.reduce((n,r)=>n+r.keep,0),amount);
    near(p.sale.parts.reduce((n,r)=>n+r.liters,0)+amount,p.total);
    near(p.pay+p.rows.reduce((n,r)=>n+r.keep/r.lot.liters*r.lot.listPrice,0),p.value);
    assert.equal(p.canSell,amount<1.372);
  }
  assert.equal(useCase('soy','L').qty,60);
  assert.equal(useCase('feed_barley','L').qty,40);
  assert.equal(useCase('tuber','kg'),null);
});

test('预览拒绝坏订单，缺货不能交付，过期甘蓝仍可作为普通现货直售',()=>{
  for(const patch of [{mode:'x'},{lead:4},{amount:-1},{amount:NaN},{amount:161}]){
    assert.equal(pickPlan(sample(),5,-1,{...req,...patch}),null);
  }
  assert.equal(pickPlan([lot(1,79,1)],5,-1,req).offer,null);
  assert.equal(pickPlan([],5,-1,req),null);
  const cabbage=[lot(1,96,1,'cabbage'),lot(2,96,1,'cabbage')];
  const p=pickPlan(cabbage,5,-1,{key:'cabbage|L',mode:'fifo',lead:2,amount:96});
  assert.deepEqual(p.rows.map(r=>[r.stale,r.sell]),[[false,0],[true,96]]);
});
