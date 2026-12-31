import test from 'node:test';
import assert from 'node:assert/strict';
import { fields, rigs, focus, L, toWorld, resetGame, economy, stores, warehouse, exportSnapshot } from '../src/_shared.js';
import { bootSlice, trialSource, fieldKey, submitPlot, tickSlice, snapshotSlice, scheduleSeason } from '../src/b-bind.js';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { buyTruss, slotKey, listRigs } from '../src/truss.js';
import { forecast, project, uniformDays } from '../src/forecast.js';
bootFieldStageSource(null, 'repo');
const ctx = { fields, rigs, focus, toWorld, length:L.FIELD, width:L.FIELD,
  originI:L.HUBX*4+2, originJ:L.HUBZ*4+2, paused:()=>false, timeScale:()=>480 };
function open() {
  resetGame();
  bootSlice(ctx);
  return fields.filter(f => f.owned && f.j === focus.j).sort((a,b)=>a.i-b.i);
}
function state() {
  return JSON.stringify({ core:exportSnapshot(), farm:snapshotSlice(), rails:listRigs(), stores, economy });
}
function preview(source,line,delays) {
  const it=forecast(source,line.map(fieldKey),delays);
  let next;
  do { next=it.next(); } while (!next.done);
  return next.value;
}
function actual(line,delays,days=80) {
  assert.ok(submitPlot(line,delays));
  for (let i=0;i<days*720;i+=24) tickSlice(24);
  return warehouse.filter(lot => line.some(m=>fieldKey(m)===lot.fieldId)).reduce((s,l)=>s+l.liters,0);
}
test('同一份快照反复比较六组间隔，不改变田、库存、机具、资金和事件',()=>{
  const line=open();
  const before=state();
  const source=trialSource();
  const runs=[0,2,5,10,12,15].map(g=>preview(source,line,uniformDays(4,g)));
  assert.equal(state(),before);
  assert.deepEqual(runs[0],preview(source,line,[0,0,0,0]));
  assert.equal(runs[0].liters,436);
  assert.equal(runs[5].liters,545);
  assert.ok(runs[5].days>runs[0].days);
  assert.ok(runs[5].rows.every(r=>r.green<r.open && r.open<=r.cut+.04 && r.cut<=r.close && r.stored<=r.done));
  assert.equal(actual(line,[0,15,30,45]),runs[5].liters);
});
test('有桁架的推演只结算副本，实收与估计一致',()=>{
  const line=open().slice(0,2);
  buyTruss(slotKey(line[0].i,line[0].j,L.PER),()=>true);
  const before=state();
  const plan=preview(trialSource(),line,[0,12]);
  assert.equal(state(),before);
  assert.equal(actual(line,[0,12],50),plan.liters);
});
test('考虑已有订单的占机时间，并严格执行手调日期',()=>{
  const [first,...line]=open();
  scheduleSeason(first);
  tickSlice(100);
  const before=state();
  const days=[8,0,17];
  const result=preview(trialSource(),line,days);
  assert.equal(state(),before);
  assert.deepEqual(result.rows.map(r=>r.start),days);
  assert.ok(result.rows.every(row=>row.sow>=row.start-.04));
  assert.equal(actual(line,days),result.liters);
});
test('取消、越界或重复单元不派单，缺机时显示未完',async()=>{
  const line=open();
  const before=state();
  const ids=line.map(fieldKey);
  const source=trialSource();
  assert.equal(await project(source,ids,[0,1,2,3],()=>true),null);
  for(const days of [[0,-1,0,0],[0,1],[0,1,2,361],[0,2,3,NaN]]) assert.equal(submitPlot(line,days),false);
  assert.equal(submitPlot([line[0],line[0]],[0,0]),false);
  const blocked=()=>{const sim=source();sim.farm.machines=[];return sim;};
  assert.equal(preview(blocked,line.slice(0,1),[0]).incomplete,1);
  assert.equal(state(),before);
});
