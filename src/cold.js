// 一趟一台冷罩。卸到仓库后转交冷藏，采收时刻不变，按原始批次计期。
import { HAUL, haulBoard } from './haul.js';
import { FRESH, COLD, freshUntil, freshBoard, emptyFresh } from './fresh.js';

const eps=1e-9;
export function validCooling(data){
  const {haul,fresh,warehouse=[]}=data;
  const bins=haul?.bins??[];
  const day=data.worldDay??data.simTime;
  function check(l,t,until){
    if(l?.coldAt===undefined)return true;
    return l.crop==='cabbage' && Number.isFinite(t) && Number.isFinite(until) &&
      Number.isFinite(l.coldAt) && l.coldAt+eps>=t+HAUL.side && l.coldAt<t+FRESH.window-eps &&
      l.coldAt<=until+eps && l.coldAt<=day+eps;
  }
  if(!Array.isArray(warehouse)||!Array.isArray(bins))return false;
  const chilled=bins.filter(l=>l?.coldAt!==undefined);
  const depart=haul?.trip?.via?.depart??haul?.trip?.start??day;
  return chilled.length<=1 && chilled.every(l=>check(l,l.t,depart)) &&
    warehouse.every(l=>check(l,l?.t,l?.receivedAt-HAUL.store)) &&
    [fresh?.run,fresh?.last].every(l=>check(l,l?.harvest,l?.start));
}
export function chillBin(state,day,cash,id){
  const b=haulBoard(state,day);
  const l=b.bins.find(l=>l.id===id);
  if(!b.ready || !Number.isFinite(day) || !Number.isFinite(cash.revenue) || cash.revenue<COLD.fee ||
      l?.crop!=='cabbage' || day+eps>=freshUntil(l) || day+eps<l.t+HAUL.side ||
      b.bins.some(l=>l.coldAt!==undefined))return false;
  state.bins=b.bins.map(lot=>lot===l?{...lot,coldAt:day}:lot);
  cash.revenue-=COLD.fee;
  return true;
}

// 以现在整车回仓、之后只上甘蓝为前提。借用实际鲜菜柜的截止排序和溢价，预演不动库存。
export function coldQuote(b,day,warehouse,cabinet,cash){
  if(!b.ready || !b.bins.some(l=>l.crop==='cabbage'))return null;
  const active=b.bins.findIndex(l=>l.coldAt!==undefined);
  const eta=day+HAUL.store;
  const start=Math.max(eta,cabinet.due??0);
  const lots=warehouse.concat(b.bins).filter(l=>l.crop==='cabbage');
  function forecast(id){
    const queue=lots.map(l=>l.id===id?{...l,coldAt:day}:l);
    const orders=[];
    let at=start,extra=0;
    const empty=emptyFresh();
    while(queue.length && at<day+COLD.window-eps){
      const offer=freshBoard(empty,queue,at).options[0];
      if(!offer)break;
      orders.push({id:offer.id,at,closes:offer.closes});
      extra+=offer.pay-Math.round(offer.base);
      const i=queue.findIndex(l=>l.id===offer.id);
      const prev=queue[i];
      if(prev.liters>offer.qty)queue[i]={...prev,liters:prev.liters-offer.qty,listPrice:prev.listPrice-offer.base};
      else queue.splice(i,1);
      at+=FRESH.days;
    }
    return {orders,extra};
  }
  const current=forecast();
  const rows=b.bins.map((l,i)=>{
    if(l.crop!=='cabbage')return null;
    const reason=active>=0?'已占用':day+eps>=freshUntil(l)?'超期':cash<COLD.fee?'余额不足':'';
    const plan=reason?current:forecast(l.id);
    const when=plan.orders.find(o=>o.id===l.id);
    return {id:l.id,i,reason,until:freshUntil(l),when,plan,delta:plan.extra-current.extra-COLD.fee};
  }).filter(Boolean);
  return {eta,start,active,current,rows};
}
