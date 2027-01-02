// 回肥仓是独立的批次工位。投料时领走薯皮或一捆麦秸，完成后直接汇入现有肥料库存。
// 首次可取和自动出仓分别是交接点。提前领取即清仓，不会在原到期日补另一半。
import { productById, recipeById, LOOP_OFFSETS } from './products.js';
const peel = recipeById('lastika-mill').outputs.find(o=>o.id==='peel');
export const COMPOST = Object.freeze({peel:peel.qty, fee:120, first:8, full:18, half:.5, yield:1});
const eps=1e-9;
const finite=t=>Number.isFinite(t) && t>=0;
export const emptyCompost=()=>({start:null,last:null});

// 预装时实扣一批原料和水电。只存料斗来源与时间，退料和交接沿用同一份配方。
const sourceOK=id=>id==='straw'||id==='peel';
const portion=id=>id==='straw'?1:COMPOST.peel;
const enough=(stock,id)=>sourceOK(id) && finite(stock[id]) && stock[id]>=portion(id) &&
  (id!=='straw'||Number.isSafeInteger(stock[id]));
const eligible=(s,day)=>finite(day)&&s.start!==null && day+eps>=s.start &&
  day+eps<s.start+(s.rush?COMPOST.first:COMPOST.full);

export function validCompost(s,day=Infinity){
  if(!s || s.start!==null && (!finite(s.start)||s.start>day+eps))return false;
  if(s.source!==undefined && (s.source!=='straw'||s.start===null))return false;
  if(s.hopper!==undefined){
    const h=s.hopper;
    if(!h || s.start===null || !sourceOK(h.source)||!finite(h.at)||h.at+eps<s.start||
      h.at>day+eps||h.at+eps>=s.start+(s.rush?COMPOST.first:COMPOST.full))return false;
  }
  const l=s.last;
  if(s.rush!==undefined && (s.rush!==true || s.start===null ||
    (!s.hopper && (!l?.rush || s.start!==l.at))))return false;
  if(l===null)return true;
  if(!l || (l.source!==undefined && l.source!=='straw') || !finite(l.start) || !finite(l.at) ||
    l.at>day+eps || s.start!==null && s.start+eps<l.at)return false;
  const elapsed=l.at-l.start;
  if(l.rush!==undefined && (l.rush!==true || l.qty!==COMPOST.half ||
    Math.abs(elapsed-COMPOST.first)>eps))return false;
  if(l.qty===COMPOST.half)return elapsed>=COMPOST.first-eps && elapsed<COMPOST.full-eps;
  return l.qty===COMPOST.yield && Math.abs(elapsed-COMPOST.full)<=eps;
}

export function compostBoard(s,day,stock,wallet){
  const c=COMPOST, busy=s.start!==null;
  const first=busy?s.start+c.first:null, full=busy?s.start+c.full:null;
  const due=s.rush?first:full;
  const early=busy && !s.rush && day+eps>=first && day+eps<due;
  const straw=stock.straw ?? 0;
  const paid=finite(wallet.revenue)&&wallet.revenue>=c.fee;
  const canPay=paid && !busy && (!s.last || s.last.at<=day+eps);
  const reserve=eligible(s,day)&&!s.hopper&&!s.rush&&paid;
  const feed=LOOP_OFFSETS.peelToFeed;
  return {...s,busy,early,due,first,full,canStart:canPay && enough(stock,'peel'),
    straw,canStraw:canPay && enough(stock,'straw'),
    queuePeel:reserve&&enough(stock,'peel'),queueStraw:reserve&&enough(stock,'straw'),
    canRush:!!s.hopper && day+eps<first,
    finish:s.hopper?due+(s.rush?c.first:c.full):due,
    stock:stock.peel,fert:stock.fertilizer,funds:wallet.revenue,
    progress:busy?Math.min(1,Math.max(0,(day-s.start)/c.full)):0,
    price:productById('fertilizer').buyPrice,
    offset:Math.min(1,c.peel/feed.peelPerFullOffset)*feed.maxFraction};
}
function debit(stock,wallet,source){
  stock[source]-=portion(source);
  wallet.revenue-=COMPOST.fee;
}
function load(s,day,source){
  if(source==='straw')s.source=source;
  else delete s.source;
  s.start=day;
}
export function chargeCompost(s,day,stock,wallet,source='peel'){
  if(!finite(day))return false;
  const board=compostBoard(s,day,stock,wallet);
  if(!(source==='straw'?board.canStraw:source==='peel'&&board.canStart))return false;
  debit(stock,wallet,source);
  load(s,day,source);
  return true;
}
export function reserveCompost(s,day,stock,wallet,source){
  const b=compostBoard(s,day,stock,wallet);
  if(!(source==='straw'?b.queueStraw:source==='peel'&&b.queuePeel))return false;
  debit(stock,wallet,source);
  s.hopper={source,at:day};
  return true;
}
export function unreserveCompost(s,day,stock,wallet){
  if(!s.hopper || !eligible(s,day) || day+eps<s.hopper.at)return false;
  const id=s.hopper.source;
  if(!sourceOK(id)||!finite(stock[id])||!Number.isFinite(wallet.revenue)||
    (id==='straw'&&!Number.isSafeInteger(stock[id]+1)))return false;
  stock[id]+=portion(id);
  wallet.revenue+=COMPOST.fee;
  delete s.hopper;
  delete s.rush;
  return true;
}
// 双早取需首批未满八日。在第二批运行时可取消定时，改为等满，不返还已投入的材料。
export function setRush(s,day,on){
  if(!eligible(s,day)||typeof on!=='boolean'||on===!!s.rush)return false;
  if(on){
    if(!s.hopper || day+eps<s.hopper.at || day+eps>=s.start+COMPOST.first)return false;
    s.rush=true;
  }else delete s.rush;
  return true;
}
export function releaseCompost(s,day,stock,takeEarly=false){
  if(s.start===null || !finite(day))return null;
  let receipt=null;
  // 时间可能一次跨过两次出仓。用真实到期日交接，不能按当前帧起算下一批。
  while(s.start!==null){
    const start=s.start,end=start+(s.rush?COMPOST.first:COMPOST.full);
    const ready=day+eps>=end;
    if(!ready && (!takeEarly || day+eps<start+COMPOST.first))break;
    s.last=receipt={start,at:ready?end:day,qty:ready&&!s.rush?COMPOST.yield:COMPOST.half};
    if(s.rush)receipt.rush=true;
    if(s.source)receipt.source=s.source;
    stock.fertilizer+=receipt.qty;
    takeEarly=false;
    if(s.hopper){
      load(s,receipt.at,s.hopper.source);
      delete s.hopper;
    }else{
      delete s.source;
      delete s.rush;
      s.start=null;
    }
  }
  return receipt;
}
