import test from 'node:test';
import assert from 'node:assert/strict';
import { PRACTICE_KEY, practiceStep } from '../src/pilot.js';
import { SAVE_KEY, PREVIOUS_SAVE } from '../src/season.js';

const read=({fields=[],fresh={},stock={},day=7,haul={}}={})=>{
  const state={day,stock,fields,fresh,haul};
  const before=structuredClone(state);
  const [n,tip,target]=practiceStep(state);
  assert.deepEqual(state,before);
  assert.ok(n && tip && !tip.includes('undefined'));
  return target;
};
test('独立演练不共用正式键，跳过近景仍能走到结款',()=>{
  assert.ok(![SAVE_KEY,PREVIOUS_SAVE].includes(PRACTICE_KEY));
  assert.equal(read(),'fields');
  assert.equal(read({fields:[{active:true}]}),'skip');
  assert.equal(read({fields:[{active:true,heading:'transplant'}]}),'fields');
  assert.equal(read({fresh:{ready:true,closes:8},stock:{cabbage:120}}),'warehouse');
  const fresh={run:{pay:18000},left:12};
  assert.equal(read({fresh,stock:{cabbage:24}}),'warehouse');
  assert.equal(read({fresh}),'skip');
  assert.equal(read({fresh:{last:{pay:18000}}}),'done');
});
test('偏离演练时根据库存、收款、挂车和预冷等候状态更新提示',()=>{
  assert.equal(read({stock:{soy:48}}),'warehouse');
  assert.equal(read({fields:[{last:{crop:'cabbage'}}]}),'done');
  assert.equal(read({haul:{ready:true}}),'truck');
  assert.equal(read({stock:{cabbage:24},fresh:{waiting:1,run:{pay:18000},left:12}}),'skip');
});
