// 食堂的站内委托。只保存本班意向、正在装箱的领料凭据和上次回执，不保存推演。
import { selectStock, takeStock } from './mill.js';
import { FRESH } from './fresh.js';
import { SUPPLY } from './supply.js';
import { TRAY } from './rack.js';
import { recipeById } from './products.js';

export const KITCHEN=Object.freeze({period:SUPPLY.days,days:2,liters:TRAY.liters*2,boxes:24});
export const menus=[
  {id:'plain',name:'鲜切清装',oil:0,fee:400,pay:11600},
  {id:'dressed',name:'豆油拌装',oil:2,fee:600,pay:15000},
];
const eps=1e-9;
export const menu=id=>menus.find(r=>r.id===id);
export const emptyKitchen=()=>({order:null,job:null,last:null});
const cutoff=cycle=>(cycle+1)*KITCHEN.period-KITCHEN.days;
const usable=(l,day)=>l.crop==='greens' && (!l.unit||l.unit==='L') && l.liters>0 &&
  Number.isFinite(l.t)&&l.t<=day+eps&&l.t+FRESH.window>day+eps;
const freshLots=(lots,day)=>lots.filter(l=>usable(l,day)).sort((a,b)=>a.t-b.t||a.id-b.id);
const total=(lots,id,unit)=>lots.reduce((n,l)=>n+(l.crop===id&&(l.unit||'L')===unit?l.liters:0),0);
const amount=lots=>total(lots,'greens','L');
const oil=lots=>total(lots,'soy-oil','kg');
export function validKitchen(k){
  if(!k||typeof k!=='object'||Array.isArray(k))return false;
  const ticket=x=>x && !Array.isArray(x) && !!menu(x.id)&&Number.isSafeInteger(x.cycle)&&x.cycle>=0 &&
    Number.isFinite(x.booked)&&x.booked>=x.cycle*KITCHEN.period-eps&&x.booked<cutoff(x.cycle)-eps;
  const valid=x=>{
    if(!ticket(x))return false;
    if(x.expired===true)return x.at===cutoff(x.cycle)&&!x.picks;
    if(x.expired!==false || !Number.isFinite(x.start)||x.start<x.booked-eps||
      x.start>=cutoff(x.cycle)-eps||x.at!==x.start+KITCHEN.days||!Array.isArray(x.picks))return false;
    const ids=new Set();let greens=0,oil=0;
    for(const p of x.picks){
      if(!Number.isSafeInteger(p?.id)||p.id<=0||ids.has(p.id)||!Number.isFinite(p.qty)||p.qty<=0||
        !Number.isFinite(p.t)||p.t>x.start+eps)return false;
      ids.add(p.id);
      if(p.crop==='greens' && p.t+FRESH.window>x.start+eps && [0,1].includes(p.tray))greens+=p.qty;
      else if(p.crop==='soy-oil')oil+=p.qty;
      else return false;
    }
    return Math.abs(greens-KITCHEN.liters)<1e-8 && Math.abs(oil-menu(x.id).oil)<1e-8;
  };
  if(k.order&&k.job||k.order!==null&&!ticket(k.order)||
    k.job!==null&&(!valid(k.job)||k.job.expired)||k.last!==null&&!valid(k.last))return false;
  const active=k.order||k.job;
  return !active||!k.last||active.cycle>k.last.cycle;
}
function ingredients(lots,day,line){
  const greens=freshLots(lots,day);
  const veg=selectStock(greens,'greens',KITCHEN.liters);
  const dressing=selectStock(lots.filter(l=>l.t<=day+eps),'soy-oil',line.oil,'kg');
  return {veg,dressing};
}
export function kitchenWatch(k,day){
  const cycle=Math.floor((day+eps)/KITCHEN.period);
  const closed=(k.last?.cycle??-1)>=cycle;
  const end=cutoff(k.order?.cycle??k.job?.cycle??cycle);
  const phase=k.job?'packing':k.order?'waiting':closed||day>=end-eps?'closed':'open';
  const locked=phase!=='open';
  const next=(Math.max(cycle,k.last?.cycle??-1,k.job?.cycle??-1)+1)*KITCHEN.period;
  return {...k,cycle,phase,locked,next,end};
}
// 仅加入确知会入仓的叶菜和正在榨的油。预约未投料的车间不算现货。
export function kitchenPlan(k,day,lots,rows,press,cash,id){
  const b=kitchenWatch(k,day),line=menu(b.order?.id??b.job?.id??id);
  const {veg,dressing}=ingredients(lots,day,line);
  const future=lots.filter(l=>l.t<=day+eps);
  for(const r of rows)if(r.due!==null)future.push({crop:'greens',unit:'L',t:r.due,liters:TRAY.liters});
  if(press?.recipe==='soy-press')future.push({crop:'soy-oil',unit:'kg',t:press.doneAt,liters:recipeById(press.recipe).outputs[0].qty});
  const times=[...new Set([day,...future.filter(l=>l.crop==='greens'||l.crop==='soy-oil').map(l=>l.t).filter(t=>t>day)])].sort((a,b)=>a-b);
  const greens=amount(freshLots(lots,day)),oilKg=oil(lots.filter(l=>l.t<=day+eps));
  const steps=times.map(t=>({day:t,liters:amount(freshLots(future,t)),kg:oil(future.filter(l=>l.t<=t+eps))}));
  const enough=p=>p.liters>=KITCHEN.liters-1e-8;
  const joined=steps.find(enough);
  const ready=steps.find(p=>enough(p)&&p.kg>=line.oil-1e-8);
  const eta=ready && ready.day<b.end-eps && cash>=line.fee && (b.phase==='open'||b.phase==='waiting')?ready.day:null;
  return {...b,line,greens,oilKg,veg,dressing,eta,steps,joined:joined?.day,material:ready?.day,
    stale:Math.max(0,amount(lots)-greens),poor:cash<line.fee};
}
export function bookKitchen(k,day,id){
  const b=kitchenWatch(k,day);
  if(!menu(id)||b.locked||!Number.isFinite(day)||day<0||!Number.isSafeInteger(b.cycle))return false;
  k.order={id,cycle:b.cycle,booked:day};
  return true;
}
export function dropKitchen(k){
  if(!k.order)return false;
  k.order=null;
  return true;
}
export function runKitchen(k,lots,cash,day){
  if(k.job && day+eps>=k.job.at){
    const line=menu(k.job.id);
    cash.revenue+=line.pay;
    k.last=k.job;k.job=null;
    return {type:'sale',t:k.last.at,name:line.name+' · 食堂签收',pay:line.pay};
  }
  const req=k.order;
  if(!req || day+eps<req.booked)return null;
  if(day+eps>=cutoff(req.cycle)){
    k.last={...req,expired:true,at:cutoff(req.cycle)};k.order=null;
    return {type:'return',name:'食堂收单截止 · 未领料，未收费',t:k.last.at,pay:0};
  }
  const line=menu(req.id);
  const {veg,dressing}=ingredients(lots,day,line);
  if(veg.missing||dressing.missing||!(cash.revenue>=line.fee))return null;
  const picks=[...veg.parts,...dressing.parts].map(({lot,liters})=>({
    id:lot.id,t:lot.t,crop:lot.crop,qty:liters,...(lot.crop==='greens'?{tray:lot.tray}:{})
  }));
  const job={...req,expired:false,start:day,at:day+KITCHEN.days,picks};
  if(!validKitchen({order:null,job,last:k.last}))return null;
  takeStock(lots,veg);takeStock(lots,dressing);
  cash.revenue-=line.fee;
  k.job=job;k.order=null;
  return {type:'batch',t:day,name:line.name+' · 食堂领料',pay:line.fee};
}
