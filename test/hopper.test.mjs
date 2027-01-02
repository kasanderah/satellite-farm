import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyCompost, chargeCompost, validCompost, reserveCompost, unreserveCompost,
  releaseCompost, setRush, compostBoard} from '../src/compost.js';
import {resetGame,stores,economy,exportSnapshot,applySnapshot,loadCompost,holdCompost,dropCompost,
  rushCompost,setWorldDay,cultureFeedPlan,sellStraw} from '../src/_shared.js';
const source=['peel','straw'];
const prep=(a='peel',b='straw',start=0)=>{
  const s=emptyCompost(),stock={peel:8,straw:2,fertilizer:0},w={revenue:240};
  assert.ok(chargeCompost(s,start,stock,w,a));
  assert.ok(reserveCompost(s,start+1,stock,w,b));
  assert.equal(w.revenue,0);
  return {s,stock,w};
};
test('一仓一斗只锁一批，撤回原料与预款，重复点击、缺钱或缺料不能套取',()=>{
  for(const a of source)for(const b of source){
    const {s,stock,w}=prep(a,b);
    assert.ok(!reserveCompost(s,1,stock,{revenue:500},b));
    assert.ok(setRush(s,2,true));
    assert.equal(unreserveCompost(s,.5,stock,w),false);
    assert.ok(unreserveCompost(s,2,stock,w));
    assert.deepEqual(stock,{peel:a==='peel'?4:8,straw:a==='straw'?1:2,fertilizer:0});
    assert.ok(!unreserveCompost(s,2,stock,w));
    assert.equal(w.revenue,120);assert.ok(!s.rush);
    assert.equal(reserveCompost(s,2,stock,{revenue:119},b),false);
    assert.equal(reserveCompost(s,2,{peel:3,straw:.5},w,b),false);
    assert.ok(!reserveCompost(s,2,stock,w,'seed'));
    assert.ok(!reserveCompost(s,18,stock,w,a));
    assert.equal(w.revenue,120);
  }
});
test('跨船期、跨两批或分步推进的时间与产量一致，不重复扣款',()=>{
  for(const a of source)for(const b of source)for(const start of [0,5.125,56.6333333333,64,71.99,72,144,800.01]){
    for(const rush of [false,true])for(const split of [false,true]){
      const {s,stock,w}=prep(a,b,start);
      if(rush)assert.ok(setRush(s,start+2,true));
      const span=rush?8:18,qty=rush ? .5 : 1;
      const m=compostBoard(s,start+2,stock,w);
      assert.ok(Math.abs(m.finish-(start+2*span))<1e-8);
      if(split){
        assert.equal(releaseCompost(s,start+span-1e-4,stock),null);
        assert.equal(releaseCompost(s,start+span,stock).qty,qty);
        assert.equal(stock.fertilizer,qty);assert.ok(!s.hopper);
        assert.ok(validCompost(s,start+span));
        assert.equal(s.source??'peel',b);assert.equal(s.start,start+span);
        assert.ok(!unreserveCompost(s,start+span,stock,w));
        if(rush)assert.ok(!reserveCompost(s,start+span,stock,{revenue:999},a));
      }
      const last=releaseCompost(s,start+1000,stock);
      assert.ok(Math.abs(last.at-(start+2*span))<1e-8);
      assert.equal(last.source??'peel',b);
      assert.equal(releaseCompost(s,start+1001,stock),null);
      assert.equal(stock.fertilizer,qty*2);
      assert.ok(validCompost(s));assert.equal(w.revenue,0);
      assert.ok(!s.rush&&!s.hopper);assert.equal(s.start,null);
    }
  }
});
test('早取立即接班，迟到的预约不能回填定时，第二批可改等整份',()=>{
  for(const manual of [true,false]){
    const {s,stock,w}=prep();
    assert.ok(!setRush(s,8,true));
    if(!manual)assert.ok(setRush(s,7.99,true));
    releaseCompost(s,9,stock,manual);assert.equal(s.start,manual?9:8);
    assert.equal(!!s.rush,!manual);
    if(!manual)assert.ok(setRush(s,12,false));
    assert.ok(!setRush(s,12,true));assert.equal(stock.fertilizer,.5);
    assert.ok(!unreserveCompost(s,12,stock,w));
    assert.equal(releaseCompost(s,24,stock),null);
    releaseCompost(s,27,stock);assert.equal(stock.fertilizer,1.5);
  }
});
test('在仓、在斗与可售库存互斥，旧档可用，续读不会多领半份',()=>{
  resetGame();Object.assign(stores,{peel:4,straw:1,fertilizer:0});
  const original=economy.revenue;assert.ok(loadCompost('straw'));
  const old=exportSnapshot();assert.ok(applySnapshot(old));
  assert.ok(holdCompost('peel'));assert.equal(cultureFeedPlan('grub').peel,0);
  assert.ok(dropCompost());assert.equal(cultureFeedPlan('grub').peel,4);
  assert.ok(holdCompost('peel'));assert.ok(rushCompost(true));
  for(const day of [2,8,13,16,40]){
    setWorldDay(day);
    assert.ok(applySnapshot(JSON.parse(JSON.stringify(exportSnapshot()))));
    assert.equal(stores.fertilizer,day<8?0:day<16 ? .5 : 1);
    assert.equal(stores.peel,0);assert.equal(stores.straw,0);
    assert.ok(!sellStraw());assert.equal(economy.revenue,original-240);
  }
  assert.ok(applySnapshot(old));assert.equal(stores.peel,4);
  assert.equal(stores.fertilizer,0);assert.equal(economy.revenue,original-120);
});
test('拒绝无主料斗、越期收据、伪造来源、未来预装与脱离接班的加急状态',()=>{
  const {s}=prep();
  for(const patch of [{start:null},{rush:1},{hopper:null},{hopper:{at:0,source:'steel'}},
    {hopper:{at:3,source:'straw'}},{hopper:undefined,rush:true},{hopper:{at:18,source:'peel'}}]){
    assert.ok(!validCompost({...s,...patch},2));
  }
  assert.ok(!validCompost({start:null,last:{at:12,start:0,qty:.5,rush:true}}));
  assert.ok(validCompost({start:0,last:null}));assert.ok(validCompost({start:null,last:null}));
});
