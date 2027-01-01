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
  if(b.trip?.split || !b.bins.some(l=>l.crop==='tuber') || b.phase==='hub')return null;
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

// 按厢指定送仓升数。首站只卸这部分，原批的余量在第二站按一车计价。
export function splitQuote(bins,qty){
  if(!Array.isArray(qty) || qty.length!==bins.length)return null;
  let keep=0,base=0,sell=0,value=0;
  const parts=[];
  for(const [i,l] of bins.entries()){
    const q=qty[i];
    if(!Number.isSafeInteger(q) || q<0 || q>l.liters)return null;
    const cost=Math.round(l.listPrice*q/l.liters);
    parts.push({q,cost});
    keep+=q;
    base+=cost;
    sell+=l.liters-q;
    value+=l.listPrice-cost;
  }
  const pay=price(value);
  return {keep,base,sell,value,parts,pay,valid:keep>0 && sell>0 && pay>0};
}

export function sendSplit(state,qty,day){
  if(!haulBoard(state,day).ready || !splitQuote(state.bins,qty)?.valid)return false;
  state.trip={to:'store',start:day,auto:false,split:[...qty]};
  return true;
}

// 分出的一部分沿用采收批次作为来源，在入仓时领取自己的库存编号。
function firstStop(state){
  const {bins,trip}=state;
  const {parts,keep,base}=splitQuote(bins,trip.split);
  const unload=[],continueToHub=[],slots=[];
  for(const [i,l] of bins.entries()){
    const {q,cost}=parts[i];
    if(q>0)unload.push(q===l.liters?l:{...l,id:null,sourceId:l.id,liters:q,listPrice:cost});
    if(q<l.liters){
      slots.push(i);
      continueToHub.push({...l,liters:l.liters-q,listPrice:l.listPrice-cost});
    }
  }
  const at=trip.start+HAUL.store;
  const via={at,depart:trip.start,liters:keep,base,slots,loaded:bins.map(l=>l.liters),first:bins[0].t};
  state.trip={to:'hub',start:at,auto:false,via};
  state.bins=continueToHub;
  return {unload,receipt:{to:'store',at,liters:keep,pay:0,base,count:unload.length}};
}

export function haulSlots(b){
  const slots=b.trip?.via?.slots;
  if(!slots)return b.bins;
  return [0,1].map(i=>b.bins[slots.indexOf(i)]??null);
}

function validVia(r){
  const v=r.via;
  if(v===undefined)return true;
  return !!v && r.to==='hub' && !r.auto && Number.isFinite(v.depart) && Number.isFinite(v.first) &&
    v.depart+HAUL.store===v.at && v.at===r.start &&
    v.depart+eps>=v.first+HAUL.side && v.depart+eps<v.first+HAUL.wait &&
    Number.isSafeInteger(v.liters) && v.liters>0 && Number.isSafeInteger(v.base) && v.base>0 &&
    Array.isArray(v.loaded) && [1,2].includes(v.loaded.length) && v.loaded.every(q=>Number.isSafeInteger(q)&&q>0) &&
    Array.isArray(v.slots) && v.slots.every(i=>i<v.loaded.length) && (v.slots.length===1 && [0,1].includes(v.slots[0]) ||
      v.slots.length===2 && v.slots[0]===0 && v.slots[1]===1);
}

// 超时只送仓。首站先卸货，末站只结算继续运送的部分。
export function settleHaul(state,day){
  if(!state.bins.length)return null;
  const close=state.bins[0].t+HAUL.wait;
  if(!state.trip && day+eps>=close)state.trip={to:'store',start:close,auto:true};
  let trip=state.trip;
  if(!trip || day+eps<trip.start+HAUL[trip.to])return null;
  let first=null;
  if(trip.split){
    first=firstStop(state);
    trip=state.trip;
    if(day+eps<trip.start+HAUL.hub)return first;
  }
  const {bins,base,liters,pay,due}=haulBoard(state,day);
  const sale=trip.to==='hub';
  const last={...trip,at:due,base,liters,count:bins.length,pay:sale?pay:0};
  Object.assign(state,emptyHaul(),{last});
  return {receipt:last,unload:first?.unload??(sale?[]:bins)};
}

export function validHaul(state,data){
  const day=data.worldDay??data.simTime;
  if(!state || !Number.isFinite(day) || !Array.isArray(state.bins) || state.bins.length>2)return false;
  const {bins,filter,trip,last}=state;
  if(filter!==null && !filters.includes(filter) || bins.length && !filter)return false;
  const nat=n=>Number.isSafeInteger(n)&&n>0;
  const travel=r=>r && validVia(r) && routes.includes(r.to) && typeof r.auto==='boolean' &&
    (!r.auto || r.to==='store') && Number.isFinite(r.start) && r.start<=day+eps;
  // 两站的历史回执与仍在路上的货都要能还原出发时的装载总量。
  const balanced=(v,count,liters)=>v.slots.length===count &&
    v.loaded.reduce((s,n)=>s+n,0)===v.liters+liters;
  if(last!==null && (!travel(last) || last.split!==undefined ||
      last.via && !balanced(last.via,last.count,last.liters) ||
      ![1,2].includes(last.count) || !nat(last.base) || !nat(last.liters) ||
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
  if(!travel(trip) || day+eps>=trip.start+HAUL[trip.to])return false;
  if(trip.split!==undefined && (trip.to!=='store' || trip.auto || !splitQuote(bins,trip.split)?.valid))return false;
  if(trip.via){
    const v=trip.via;
    return balanced(v,bins.length,bins.reduce((s,l)=>s+l.liters,0)) &&
      bins.every((l,i)=>l.liters<=v.loaded[v.slots[i]]) &&
      v.first<=bins[0].t && v.depart+eps>=dock &&
      (v.slots[0]===0?v.first===bins[0].t:bins[0].t+eps>=v.first+HAUL.side) &&
      (!last || v.first+eps>=last.at) && price(bins.reduce((sum,l)=>sum+l.listPrice,0))>0;
  }
  return trip.start+eps>=dock && (trip.auto?trip.start===close:trip.start+eps<close);
}
