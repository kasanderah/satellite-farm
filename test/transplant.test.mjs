import test from 'node:test';
import assert from 'node:assert/strict';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { submitPlot, cancelPlotUnit, trialSource, fieldKey, bootSlice, snapshotSlice, tickSlice } from '../src/b-bind.js';
import { validSeason } from '../src/season.js';
import { project } from '../src/forecast.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { resetGame, fields, focus, rigs, L, toWorld, warehouse, stores, economy } from '../src/_shared.js';
import { validReceipt, quoteInputs } from '../src/inputs.js';
import { workPace, TRANSPLANT } from '../src/field-tools.js';
import { describeField } from '../src/framework-b.js';
import { shiftEvents } from '../src/shift.js';
import { emptyFreight, freightBoard } from '../src/freight.js';
import { supplyOffer } from '../src/supply.js';
import { freshPlan, freshBoard, emptyFresh, consignFresh, settleFresh, validFresh } from '../src/fresh.js';

bootFieldStageSource(null,'repo');
const crop='cabbage';
const snap=()=>structuredClone(snapshotSlice());
function open(){
  resetGame();
  const line=fields.filter(f=>f.owned && f.j===focus.j).sort((a,b)=>a.i-b.i);
  const ctx={fields:line,rigs,focus,toWorld,length:L.FIELD,width:L.FIELD,originI:L.HUBX*4+2,
    originJ:L.HUBZ*4+2,paused:()=>false,timeScale:()=>480};
  const farm=bootSlice(ctx);
  return {line,ctx,farm};
}
const run=(days,dt=24)=>{for(let t=0;t<days*DAY_SECONDS;t+=dt)tickSlice(Math.min(dt,days*DAY_SECONDS-t));};
const denseSow=(line,offsets=false,hire=false)=>submitPlot(line,offsets,null,crop,hire,true,false,true);

test('密植增加用苗，钱不够整单不动，错峰撤单退库存与补购款',()=>{
  const {line,ctx}=open(), starting=economy.revenue;
  const before=structuredClone(stores);
  assert.equal(quoteInputs(1,stores,true,crop,true).paid,1750);
  assert.equal(quoteInputs(1,stores,true,crop).paid,1400);
  economy.revenue=1749;
  assert.equal(denseSow([line[0]]),false);
  assert.deepEqual(stores,before);
  economy.revenue=starting;
  assert.equal(submitPlot([line[0]],false,null,'soy',false,true,false,true),false);
  stores.seedling_cabbage=2;
  assert.ok(denseSow(line.slice(0,2),[10,15]));
  assert.equal(stores.seedling_cabbage,0);
  assert.equal(starting-economy.revenue,1600);
  const save=snap();
  assert.ok(validSeason(save));
  const f=save.fields.find(f=>f.defer);
  assert.equal(f.inputs.seed,1.25);
  assert.equal(validReceipt({...f.inputs,dense:1},crop),false);
  assert.equal(validReceipt({...quoteInputs(1,stores,true,'soy').tickets[0],dense:true},'soy'),false);
  assert.ok(bootSlice(ctx,save));
  for (const m of line.slice(0,2).reverse()) assert.ok(cancelPlotUnit(m));
  assert.deepEqual(stores,{...before,seedling_cabbage:2});
  assert.equal(economy.revenue,starting);
});

test('按实走距离减速，产量推演、田面株距、读档和下季一致',async()=>{
  for(const hire of [false,true]){
    const {line,ctx}=open(), batch=[line[0]], id=fieldKey(line[0]);
    const predict=dense=>project(trialSource(hire,true,false,dense),[id],[0],()=>false,crop);
    const a=await predict(false), b=await predict(true);
    assert.equal(a.liters,96);
    assert.equal(b.liters,120);
    assert.ok(b.rows[0].stored>a.rows[0].stored+2);
    assert.equal(freshPlan(b.rows).liters,96);
    assert.equal(warehouse.length,0);
    assert.ok(denseSow(batch,false,hire));
    run(5);
    const saved=snap(), field=saved.fields.find(f=>f.inputs);
    assert.equal(saved.orders[0].jobId,'sow');
    assert.equal(saved.orders[0].origin,TRANSPLANT.origin);
    assert.ok(validSeason(saved));
    const bad=structuredClone(saved);
    delete bad.fields.find(f=>f.inputs).inputs.dense;
    assert.equal(validSeason(bad),false);
    const tractor={workSpeed:8};
    assert.equal(workPace(tractor,'sow',field),4);
    assert.equal(workPace(tractor,'harvest',field),8);
    const farm=bootSlice(ctx,saved);
    const live=describeField(farm,id);
    assert.equal(live.along,.44);
    assert.equal(line[0].bUnit.along,.44);
    run(b.rows[0].stored-5+.15,7);
    assert.equal(warehouse[0].liters,120);
    assert.equal(warehouse[0].listPrice,13500);
    assert.equal(farm.fields.get(id).lastSeason.inputs.dense,true);
    assert.ok(validSeason(snap()));
    run(5);
    assert.ok(submitPlot(batch,false,null,crop));
    run(9);
    assert.equal(describeField(farm,id).along,.55);
    run(65);
    assert.deepEqual(warehouse.map(l=>l.liters),[120,96]);
  }
});

test('首柜限量且余货不刷新采收时刻，冷链余货赶得上第二柜',()=>{
  for(const cold of [false,true]){
    const lot={id:1,t:0,liters:120,crop,listPrice:13500,...(cold?{coldAt:.5}:{})};
    const lots=[lot], cabinet=emptyFresh();
    assert.equal(freshBoard(cabinet,lots,1).options[0].remaining,24);
    assert.ok(consignFresh(cabinet,lots,1,1));
    assert.deepEqual([lot.liters,lot.listPrice,lot.t],[24,2700,0]);
    assert.equal(settleFresh(cabinet,13).pay,18000);
    assert.equal(consignFresh(cabinet,lots,13,1),cold);
    if (cold) assert.equal(settleFresh(cabinet,25).pay,4500);
    assert.equal(lots.length,cold?0:1);
    assert.ok(validFresh(cabinet));
  }
});

test('加密移栽快进只在跨过观察点时停一次',()=>{
  const state=p=>({day:5,fields:[{id:1,plot:'05',heading:'transplant',planting:p}],stock:{},slots:[],duty:null,
    mill:{state:'none'},ship:freightBoard(emptyFreight(),[],5),offer:supplyOffer([],5,-1)});
  const stops=(a,b)=>shiftEvents(state(a),state(b)).filter(e=>e.stop);
  assert.equal(stops(.2,.39).length,0);
  assert.equal(stops(.39,.41).length,1);
  assert.equal(stops(.41,.5).length,0);
});
