// 回肥仓是独立的批次工位。投料时领走薯皮或一捆麦秸，完成后直接汇入现有肥料库存。
// 首次可取和自动出仓分别是交接点。提前领取即清仓，不会在原到期日补另一半。
import { productById, recipeById, LOOP_OFFSETS } from './products.js';
const peel = recipeById('lastika-mill').outputs.find(o=>o.id==='peel');
export const COMPOST = Object.freeze({peel:peel.qty, fee:120, first:8, full:18, half:.5, yield:1});
const eps=1e-9;
const finite=t=>Number.isFinite(t) && t>=0;
export const emptyCompost=()=>({start:null,last:null});

export function validCompost(s){
  if(!s || s.start!==null && !finite(s.start))return false;
  if (s.source !== undefined && (s.source !== 'straw' || s.start===null)) return false;
  const l=s.last;
  if(l===null)return true;
  if(!l || (l.source!==undefined && l.source!=='straw') || !finite(l.start) || !finite(l.at) || s.start!==null && s.start+eps<l.at)return false;
  const elapsed=l.at-l.start;
  if(l.qty===COMPOST.half)return elapsed>=COMPOST.first-eps && elapsed<COMPOST.full-eps;
  return l.qty===COMPOST.yield && Math.abs(elapsed-COMPOST.full)<=eps;
}

export function compostBoard(s,day,stock,wallet){
  const c=COMPOST, busy=s.start!==null;
  const first=busy?s.start+c.first:null, due=busy?s.start+c.full:null;
  const early=busy && day+eps>=first && day+eps<due;
  const straw=stock.straw ?? 0;
  const canPay=!busy && wallet.revenue>=c.fee && (!s.last || s.last.at<=day+eps);
  const feed=LOOP_OFFSETS.peelToFeed;
  return {...s,busy,early,due,first,canStart:canPay && stock.peel>=c.peel,
    straw, canStraw:canPay && Number.isSafeInteger(straw) && straw>0,
    stock:stock.peel,fert:stock.fertilizer,funds:wallet.revenue,
    progress:busy?Math.min(1,Math.max(0,(day-s.start)/c.full)):0,
    price:productById('fertilizer').buyPrice,
    offset:Math.min(1,c.peel/feed.peelPerFullOffset)*feed.maxFraction};
}
export function chargeCompost(s,day,stock,wallet,source='peel'){
  if(!finite(day))return false;
  const board=compostBoard(s,day,stock,wallet);
  if(source==='straw' && board.canStraw){
    stock.straw--;
    s.source=source;
  }else if(source==='peel' && board.canStart){
    stock.peel-=COMPOST.peel;
  }else return false;
  wallet.revenue-=COMPOST.fee;
  s.start=day;
  return true;
}
export function releaseCompost(s,day,stock,takeEarly=false){
  if(s.start===null || !finite(day))return null;
  const start=s.start,end=start+COMPOST.full;
  const ready=day+eps>=end;
  if(!ready && (!takeEarly || day+eps<start+COMPOST.first))return null;
  s.last={start,at:ready?end:day,qty:ready?COMPOST.yield:COMPOST.half};
  if (s.source) s.last.source=s.source;
  delete s.source;
  s.start=null;
  stock.fertilizer+=s.last.qty;
  return s.last;
}
