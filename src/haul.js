// 一辆双厢挂车。每厢接一个完整田块批次，签收前批次只有车上这一份。
import { supplyOffer } from './supply.js';

export const HAUL=Object.freeze({side:.25,wait:8,store:.5,hub:2,fee:2400,rate:.20});
export const haulCrops=['tuber','lastika','feed_barley','cabbage','soy'];
const eps=1e-9;
const filters=['all',...haulCrops];
const routes=['store','hub'];
const price=base=>Math.max(0,base+Math.round(base*HAUL.rate)-HAUL.fee);
export const emptyHaul=()=>({filter:null,bins:[],trip:null,last:null});

export function haulBoard(state,day){
  const {filter,bins,trip,last}=state;
  const base=bins.reduce((v,l)=>v+l.listPrice,0);
  const liters=bins.reduce((v,l)=>v+l.liters,0);
  const close=bins.length?bins[0].t+HAUL.wait:null;
  const dock=bins.length?bins.at(-1).t+HAUL.side:null;
  const loading=dock!=null && day+eps<dock;
  const ready=!!bins.length && !loading && !trip && day+eps<close;
  const due=trip?trip.start+HAUL[trip.to]:loading?dock:close;
  const phase=trip?trip.to:loading?'load':bins.length?'choose':filter?'wait':'idle';
  return {filter,bins,trip,last,base,pay:price(base),liters,phase,due,close,ready};
}

// 仅在车上的薯能补齐一单时展示这笔机会。不许诺期间库存、船期或价格不变。
export function returnSupply(b,day,stock,filled){
  if(!b.bins.some(l=>l.crop==='tuber') || b.phase==='hub')return null;
  const eta=b.trip?b.due:(b.ready?day:b.due)+HAUL.store;
  const before=supplyOffer(stock,eta,filled);
  if(before.filled || before.ready)return null;
  const offer=supplyOffer([...stock,...b.bins],eta,filled);
  return offer.ready?offer:null;
}

export function assignHaul(state,filter){
  if(state.trip || state.bins.length || filter!==null && !filters.includes(filter))return false;
  state.filter=filter;
  return true;
}

export function catchHarvest(state,lot){
  if(!state.filter || state.trip || state.bins.length>=2 || !haulCrops.includes(lot.crop) ||
      state.filter!=='all' && state.filter!==lot.crop)return false;
  const first=state.bins[0];
  // 正在侧卸或来不及卸完的第二批，仍由普通收运接手。
  if(first && (lot.t+eps<first.t+HAUL.side || lot.t+HAUL.side>=first.t+HAUL.wait-eps))return false;
  state.bins=[...state.bins,lot];
  return true;
}

export function sendHaul(state,to,day){
  if(!routes.includes(to) || !haulBoard(state,day).ready)return false;
  state.trip={to,start:day,auto:false};
  return true;
}

// 超时只送仓，永不替玩家卖货。抵达时一次性交割，保留采收日、品质和批号。
export function settleHaul(state,day){
  if(!state.bins.length)return null;
  const close=state.bins[0].t+HAUL.wait;
  if(!state.trip && day+eps>=close)state.trip={to:'store',start:close,auto:true};
  const trip=state.trip;
  if(!trip || day+eps<trip.start+HAUL[trip.to])return null;
  const {bins,base,liters,pay,due}=haulBoard(state,day);
  const sale=trip.to==='hub';
  const last={...trip,at:due,base,liters,count:bins.length,pay:sale?pay:0};
  Object.assign(state,emptyHaul(),{last});
  return {receipt:last,unload:sale?[]:bins};
}

export function validHaul(state,data){
  const day=data.worldDay??data.simTime;
  if(!state || !Number.isFinite(day) || !Array.isArray(state.bins) || state.bins.length>2)return false;
  const {bins,filter,trip,last}=state;
  if(filter!==null && !filters.includes(filter) || bins.length && !filter)return false;
  const nat=n=>Number.isSafeInteger(n)&&n>0;
  const travel=r=>r && routes.includes(r.to) && typeof r.auto==='boolean' &&
    (!r.auto || r.to==='store') && Number.isFinite(r.start) && r.start<=day+eps;
  if(last!==null && (!travel(last) || ![1,2].includes(last.count) || !nat(last.base) || !nat(last.liters) ||
      last.at!==last.start+HAUL[last.to] || last.at>day+eps ||
      last.pay!==(last.to==='hub'?price(last.base):0)))return false;
  const ids=new Set([...(data.warehouse||[]),...(data.freight?.order?.cargo||[]),data.fresh?.run,data.fresh?.last].map(l=>l?.id));
  for(const l of bins){
    if(!l || !nat(l.id) || ids.has(l.id) || !haulCrops.includes(l.crop) || filter!=='all' && filter!==l.crop ||
        !nat(l.liters) || !nat(l.listPrice) || l.unit!=='L' || !Number.isFinite(l.quality) ||
        typeof l.name!=='string' || !Number.isFinite(l.t) || l.t>day+eps || last && l.t<last.at-eps ||
        !Number.isInteger(l.i) || !Number.isInteger(l.j) || l.fieldId!==l.i+':'+l.j)return false;
    ids.add(l.id);
  }
  if(!bins.length)return trip===null;
  const close=bins[0].t+HAUL.wait;
  const dock=bins.at(-1).t+HAUL.side;
  if(bins.length===2 && (bins[1].t+eps<bins[0].t+HAUL.side || dock>=close-eps))return false;
  if(trip===null)return day+eps<close;
  return travel(trip) && trip.start+eps>=dock && (trip.auto?trip.start===close:trip.start+eps<close) &&
    day+eps<trip.start+HAUL[trip.to];
}
