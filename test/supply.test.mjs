import test from 'node:test';
import assert from 'node:assert/strict';
import { resetGame, setWorldDay, warehouse, economy, exportSnapshot, applySnapshot, sellStack,
  supplyWatch, deliverSupply, fields, focus, L, rigs, toWorld, fieldVisual, CROPS } from '../src/_shared.js';
import { bootSlice, trialSource, submitPlot, tickSlice, fieldKey, snapshotSlice } from '../src/b-bind.js';
import { validSeason, readFarmSave, SAVE_KEY } from '../src/season.js';
import { forecast, uniformDays, bestPlan, avoidConflict, project } from '../src/forecast.js';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { supplyArrival } from '../src/supply.js';
import { DAY_SECONDS } from '../src/world-clock.js';

bootFieldStageSource(null,'repo');
function raw(id,liters,quality,crop='tuber') {
  return {id,crop,name:'test',liters,listPrice:liters*100,quality,unit:'L'};
}
function preview(line,gap) {
  const it=forecast(trialSource(),line.map(fieldKey),uniformDays(line.length,gap),'tuber');
  let result;
  do { result=it.next(); } while (!result.done);
  return result.value;
}
function open() {
  resetGame();
  const line=fields.filter(f=>f.owned && f.j===focus.j).sort((a,b)=>a.i-b.i);
  const ctx={fields:line,rigs,focus,toWorld,length:L.FIELD,width:L.FIELD,
    originI:L.HUBX*4+2,originJ:L.HUBZ*4+2,paused:()=>false,timeScale:()=>480};
  return {farm:bootSlice(ctx),line,ctx};
}
function advance(days) {
  for (let t=0;t<days*DAY_SECONDS;t+=30) tickSlice(30);
}

test('补给按入仓顺序取薯，跨批加权提价，不动拉斯提卡。刷新和回拨不能重复领款',()=>{
  resetGame();
  warehouse.push(raw(91,20,2),raw(92,128,2,'lastika'),raw(93,160,1));
  const cash=economy.revenue;
  assert.equal(supplyWatch().gain,4750);
  assert.equal(deliverSupply().pay,12750);
  assert.deepEqual(warehouse.map(l=>[l.crop,l.liters,l.listPrice]),[['lastika',128,12800],['tuber',100,10000]]);
  assert.equal(deliverSupply().reason,'filled');
  assert.ok(applySnapshot(JSON.parse(JSON.stringify(exportSnapshot()))));
  setWorldDay(23.99);
  assert.equal(deliverSupply().reason,'filled');
  setWorldDay(24);
  assert.equal(deliverSupply().pay,12000);
  setWorldDay(1);
  assert.equal(deliverSupply().reason,'filled');
  assert.equal(economy.revenue,cash+24750);
  assert.equal(sellStack('tuber',1).listPrice,2000);
});

test('缺料不动账，未交的货可留到下期，溢价封顶。旧存档没有交付标记也能恢复',()=>{
  resetGame();
  warehouse.push(raw(1,70,3));
  const state=exportSnapshot();
  assert.equal(deliverSupply().reason,'stock');
  assert.deepEqual(exportSnapshot(),state);
  delete state.suppliedCycle;
  assert.ok(applySnapshot(state));
  assert.equal(applySnapshot({...state,suppliedCycle:'bad'}),false);
  setWorldDay(49);
  warehouse.push(raw(2,10,3));
  assert.equal(deliverSupply().pay,15000);
  assert.equal(warehouse.length,0);
  assert.equal(supplyWatch().remaining,23);
});

test('短季薯有独立生长与收割窗口，预约刷新保留作物，按实际量和品质入仓',()=>{
  const {line,ctx}=open();
  const before=JSON.stringify(snapshotSlice());
  const plans=[0,15].map(gap=>({data:preview(line,gap)}));
  const plan=bestPlan(plans,'grade').data;
  assert.equal(plan,plans[1].data);
  assert.equal(plan.liters,320);
  assert.equal(supplyArrival(supplyWatch(),plan.rows),plan.rows[0].stored);
  assert.ok(plan.rows.every(r=>Math.abs(r.open-r.green-4)<1e-6 && Math.abs(r.close-r.green-5)<1e-6));
  assert.equal(JSON.stringify(snapshotSlice()),before);
  assert.equal(submitPlot(line,true,null,'unknown'),false);
  assert.ok(submitPlot(line,true,plan.rows.map(r=>r.liters),'tuber'));
  advance(8);
  const s=JSON.parse(JSON.stringify(snapshotSlice()));
  assert.equal(s.fields.filter(f=>f.defer?.cropId==='tuber').length,3);
  assert.equal(CROPS[fieldVisual(line[0]).crop].id,'tuber');
  assert.ok(bootSlice(ctx,s));
  advance(55);
  assert.equal(warehouse.length,4);
  for (const row of plan.rows) {
    const lot=warehouse.find(l=>l.fieldId===row.id);
    assert.equal(lot.crop,'tuber');
    assert.equal(lot.liters,row.liters);
    assert.equal(lot.quality,row.quality);
    assert.equal(lot.listPrice,8000);
  }
});

test('同一地块可分批排两种作物，旧预约默认拉斯提卡，拒绝未知作物',async ()=>{
  const {line,ctx}=open();
  assert.ok(submitPlot(line.slice(0,1),[1]));
  const source=trialSource(), ids=[fieldKey(line[1])];
  const get=offs=>project(source,ids,offs,()=>false,'tuber');
  const clash=await get([12]);
  assert.equal(clash.losses,1);
  const later=await avoidConflict([12],get,()=>false);
  assert.deepEqual(later.offsets,[13]);
  assert.ok(submitPlot(line.slice(1,2),later.offsets,null,'tuber'));
  const saved=JSON.parse(JSON.stringify(snapshotSlice()));
  const ticket=saved.fields.find(f=>f.id===fieldKey(line[0])).defer;
  ticket.cropId='phantom';
  assert.equal(validSeason(saved),false);
  delete ticket.cropId;
  assert.ok(bootSlice(ctx,saved));
  advance(50);
  assert.deepEqual(warehouse.map(l=>l.crop).sort(),['lastika','tuber']);
});

test('避让保留间隔，最多试五次，跳过其他田失收和未完成的方案，可取消',async ()=>{
  const days=[0,2];
  const seen=[];
  const get=async offsets=>{
    seen.push(offsets);
    return {otherLosses:offsets[0]<3,incomplete:offsets[0]>=3};
  };
  assert.equal(await avoidConflict(days,get,()=>false),null);
  assert.equal(seen.length,5);
  assert.deepEqual(seen.at(-1),[5,7]);
  assert.deepEqual(days,[0,2]);
  assert.equal(await avoidConflict(days,get,()=>true),null);
  assert.equal(await avoidConflict([360],get,()=>false),null);
  assert.equal(seen.length,5);
});

test('v10 独立保存，按 v9、v8、v7、v6、v5、v4、v3、v2、v1 顺序读取旧平行版',()=>{
  const docs=new Map();
  for(let i=1;i<=10;i++) {
    docs.set('ringsheaf.gpt.parallel.farm.v'+i,String(i));
    assert.equal(readFarmSave({getItem:k=>docs.get(k)}),String(i));
  }
  assert.equal(docs.get(SAVE_KEY),'10');
});
