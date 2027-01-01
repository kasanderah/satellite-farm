// 同一份开局逐项比较 5 种场景 × 6 个间隔 × 4 种帧长。只在内存中运行。
import assert from 'node:assert/strict';
import { fields, rigs, focus, L, toWorld, resetGame, warehouse } from '../src/_shared.js';
import { bootSlice, adoptBought, trialSource, fieldKey, submitPlot, tickSlice, scheduleSeason } from '../src/b-bind.js';
import { buyTruss, slotKey } from '../src/truss.js';
import { bootFieldStageSource } from '../src/field-stage-live.js';
import { forecast, uniformDays, INTERVALS } from '../src/forecast.js';
import { DAY_SECONDS } from '../src/world-clock.js';

bootFieldStageSource(null, 'repo');
function open(mode) {
  resetGame();
  const line = fields.filter(f => f.owned && f.j === focus.j).sort((a,b) => a.i - b.i);
  const other = fields.find(f => f.owned && f.j !== focus.j && !f.equip);
  const farm = bootSlice({
    fields: mode === 'busy' ? [...line,other] : line, rigs, focus, length:L.FIELD, width:L.FIELD,
    originI:L.HUBX*4+2, originJ:L.HUBZ*4+2, toWorld, timeScale:()=>480, paused:()=>false,
  });
  if (mode === 'rail') assert.ok(buyTruss(slotKey(line[0].i,line[0].j,L.PER),()=>true).ok);
  if (mode === 'busy') {
    assert.ok(scheduleSeason(other).ok);
    tickSlice(137);
  }
  if (mode === 'extra') {
    const rig = { ...rigs.find(r=>r.kind==='omni'), id:987, bought:true, kind:'omni' };
    rigs.push(rig);
    assert.ok(adoptBought(rig));
  }
  if (mode === 'prepared') for (const m of line) farm.fields.get(fieldKey(m)).ground = 'general';
  return { farm, line };
}

let n = 0;
for (const mode of ['default','prepared','extra','rail','busy']) {
  for (const gap of INTERVALS) {
    const offsets = uniformDays(4,gap);
    const {line} = open(mode);
    const it = forecast(trialSource(),line.map(fieldKey),offsets);
    let next;
    do { next = it.next(); } while (!next.done);
    const plan = next.value;
    assert.equal(plan.incomplete,0);
    for (const stride of [30,8,2.25,19.33]) {
      const live = open(mode);
      assert.ok(submitPlot(live.line,offsets));
      for (let t=0; t<(plan.days+1)*DAY_SECONDS; t+=stride) tickSlice(stride);
      for (const row of plan.rows) {
        const unit = live.farm.fields.get(row.id);
        const lots = warehouse.filter(lot=>lot.fieldId===row.id);
        const tag = [mode,gap,stride,row.id].join('/');
        assert.equal(unit.plant,null,tag);
        assert.equal(lots.length,row.result==='stored' ? 1 : 0,tag);
        assert.equal(lots[0]?.liters ?? 0,row.liters,tag);
        assert.equal(lots[0]?.quality,row.quality,tag);
      }
      n++;
    }
  }
  console.log(mode, 'PASS');
}
console.log('PASS',n);
