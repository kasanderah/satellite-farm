import test from 'node:test';
import assert from 'node:assert/strict';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { submitPlot, cancelPlotUnit, trialSource, fieldKey, bootSlice, snapshotSlice, tickSlice } from '../src/b-bind.js';
import { validSeason } from '../src/season.js';
import { project } from '../src/forecast.js';
import { DAY_SECONDS } from '../src/world-clock.js';
import { resetGame, fields, focus, rigs, L, toWorld, warehouse, stores, economy, loadCompost,
  compostWatch, sellStraw, setWorldDay, takeCompost, exportSnapshot, applySnapshot } from '../src/_shared.js';
import { validCompost, chargeCompost, emptyCompost, releaseCompost } from '../src/compost.js';
import { canBale, supplyPacking } from '../src/straw.js';

bootFieldStageSource(null,'repo');
const crop='feed_barley';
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
const sow=(line,hire=false,days=false)=>submitPlot(line,days,null,crop,hire,true,true);

test('普通清田、后挂打捆共用机队，整田完成才交秸秆，推演不送实物',async()=>{
  for(const hire of [false,true])for(const count of [1,2,4]){
    const {line}=open();
    const batch=line.slice(0,count),ids=batch.map(fieldKey),days=batch.map(()=>0);
    const predict=bale=>project(trialSource(hire,true,bale),ids,days,()=>false,crop);
    const plain=await predict(false),baled=await predict(true);
    assert.equal(plain.liters,baled.liters);
    assert.ok(baled.days>plain.days+2*count);
    assert.ok(baled.rows.every(r=>r.baled && r.done>r.stored));
    assert.equal(stores.straw,0);
    assert.ok(sow(batch,hire));
    run(baled.days-.2);
    assert.equal(stores.straw,count-1);
    run(1);
    assert.equal(stores.straw,count);
    assert.equal(warehouse.reduce((a,l)=>a+l.liters,0),count*120);
    assert.ok(validSeason(snap()));
  }
});

test('半程重载只兑一捆，下季普通清田不沿用后挂',()=>{
  const {line,ctx}=open(); const batch=[line[0]];
  assert.ok(sow(batch));
  run(53.5);
  const saved=snap();
  assert.ok(validSeason(saved));
  assert.equal(saved.orders[0].jobId,'bale');
  const unit=saved.fields.find(f=>f.bale);
  assert.ok(canBale(unit));
  assert.equal(stores.straw,0);assert.equal(warehouse.length,1);
  const bad=structuredClone(saved);
  bad.fields.find(f=>f.bale).lastSeason.baled=true;
  assert.ok(!validSeason(bad));
  assert.ok(bootSlice(ctx,saved));
  run(6,7);
  assert.equal(stores.straw,1);assert.equal(warehouse.length,1);
  assert.ok(bootSlice(ctx,snap()));
  assert.ok(submitPlot(batch,false,null,crop));run(60);
  assert.equal(stores.straw,1);assert.equal(warehouse.length,2);
});

test('收获失窗、非麦田与撤单不发麦捆',()=>{
  const {line,ctx}=open();
  const before=economy.revenue;
  assert.equal(submitPlot([line[0]],false,null,'soy',false,true,true),false);
  assert.equal(economy.revenue,before);
  assert.ok(sow([line[0]],false,[5]));
  assert.ok(bootSlice(ctx,snap()));
  assert.ok(cancelPlotUnit(line[0]));
  assert.equal(economy.revenue,before);
  assert.ok(!snap().fields.some(f=>f.bale));
  const reload=bootSlice(ctx,snap());
  assert.ok(sow([line[0]]));run(36);
  for(const m of reload.machines)m.hold=true;
  run(26);
  assert.equal(reload.fields.get(fieldKey(line[0])).lastSeason.outcome,'rot');
  for(const m of reload.machines)m.hold=false;
  run(10);
  assert.equal(stores.straw,0);
  assert.equal(warehouse.length,0);
  assert.ok(!snap().fields.some(f=>f.bale));
  assert.ok(validSeason(snap()));
});

test('同捆不能既卖又回肥，薯皮与秸秆占同一仓但独立领料',()=>{
  resetGame();
  stores.peel=4;stores.straw=2;stores.fertilizer=0;
  const funds=economy.revenue;
  assert.ok(loadCompost('straw'));
  assert.ok(!loadCompost());
  assert.equal(stores.peel,4);assert.equal(stores.straw,1);
  const saved=structuredClone(exportSnapshot());
  assert.ok(sellStraw());assert.ok(!sellStraw());
  assert.equal(economy.revenue,funds+320);
  assert.ok(applySnapshot(saved));
  assert.equal(compostWatch().source,'straw');
  assert.equal(economy.revenue,funds-120);
  setWorldDay(8);assert.ok(takeCompost());
  assert.ok(loadCompost());
  assert.equal(compostWatch().source,undefined);
  assert.equal(stores.straw,1);assert.equal(stores.peel,0);
  setWorldDay(26);
  assert.equal(stores.fertilizer,1.5);
  assert.ok(sellStraw());assert.equal(economy.revenue,funds+200);
});

test('旧存档无秸秆库存可读，非法来源或余额不改变原账',()=>{
  resetGame();const old=structuredClone(exportSnapshot());
  delete old.stores.straw;
  stores.straw=3;assert.ok(applySnapshot(old));assert.equal(stores.straw,0);
  const wallet={revenue:270};
  for(const straw of [-1,1.1,NaN,'1',null]){
    const stock={straw,peel:4};
    assert.ok(!applySnapshot({...old,stores:stock}));
    assert.ok(!chargeCompost(emptyCompost(),0,stock,wallet,'straw'));
    assert.ok(!supplyPacking(stock,wallet));
    assert.equal(wallet.revenue,270);
  }
  assert.ok(!chargeCompost(emptyCompost(),0,{straw:1,peel:4},wallet,'unknown'));
  assert.ok(!validCompost({start:null,last:null,source:'straw'}));
  assert.ok(!validCompost({start:4,last:null,source:'soy'}));
});

test('不同日期与领取时刻，包装款和肥料结算不重叠',()=>{
  for(let i=0;i<20;i++)for(const span of [0,7.99,8,17.999,18,50]){
    const stock={straw:1,fertilizer:0},wallet={revenue:120},s=emptyCompost(),t=i*.265;
    assert.ok(chargeCompost(s,t,stock,wallet,'straw'));
    assert.ok(!supplyPacking(stock,wallet));
    releaseCompost(s,t+span,stock,true);
    releaseCompost(s,t+90,stock,true);
    assert.equal(stock.fertilizer,span>=8&&span<18 ? .5 : 1);
    assert.equal(s.last.source,'straw');assert.ok(validCompost(s));
    assert.equal(wallet.revenue,0);
  }
});
