// 一组灯驱，两个托盘。这里的满功率日是游戏里的排期单位。
import { FRESH, freshPlan } from './fresh.js';
import { productById } from './products.js';
export const TRAY=Object.freeze({cost:6500,plants:1050,utilities:600,days:9,liters:48});
export const fee=TRAY.plants+TRAY.utilities;
export const trayName=i=>i===0?'上层':'下层';
export const blankRack=()=>({site:null,mode:'split',since:0,need:[0,0]});
const eps=1e-9;
const modes=['upper','split','lower'];
export function validRack(r,available){
  return !!r && !Array.isArray(r) && modes.includes(r.mode) && Number.isFinite(r.since)
    && Array.isArray(r.need) && r.need.length===2 && r.need.every(n=>Number.isFinite(n) && n>=0 && n<=TRAY.days)
    && (r.site===null ? !r.need.some(Boolean) : !!r.site && available(r.site));
}
// 两盘并行时，先结束的那盘随即让出功率。按边界积分，读界面、暂停、拆分时间步不损失工时。
export function rackPlan(r,day){
  const [a,b]=r.need, both=a>0&&b>0, total=a+b;
  const first=r.mode==='upper'?0:r.mode==='lower'?1:-1;
  const time=Math.max(0,day-r.since);
  return r.need.map((n,i)=>{
    const share=!n?0:!both?1:first<0 ? .5 : Number(first===i);
    const days=!n?null:share===1?n:share===0?total:Math.min(2*n,total);
    const left=!n?0:Math.max(0,Math.min(n-share*time,days-time));
    const transfer=first<0 ? 2*Math.min(a,b) : r.need[first];
    const power=!left?0:time>=transfer?1:share;
    return {i,left,progress:n?1-left/TRAY.days:0,power,due:n?r.since+days:null};
  });
}
export function clearTrays(r,day){
  if(!r.need[0]&&!r.need[1]||day+eps<r.since+Math.min(r.need[0]||Infinity,r.need[1]||Infinity))return [];
  const rows=rackPlan(r,day);
  const ready=rows.filter(t=>t.due!==null && t.due<=day+eps).sort((a,b)=>a.due-b.due);
  if(ready.length){
    r.since=Math.max(day,r.since);
    r.need=rows.map(t=>ready.includes(t)?0:t.left);
  }
  return ready;
}
export function routePower(r,day,mode){
  if(!r.site || !modes.includes(mode) || day<r.since-eps)return false;
  const rows=rackPlan(r,day);
  if(rows.some(t=>t.due!==null && t.due<=day+eps))return false;
  r.need=rows.map(t=>t.left);
  r.since=day;r.mode=mode;
  return true;
}
export function plantTray(r,day,cash,i){
  if(![0,1].includes(i)||r.need[i] || !(cash.revenue>=fee) || !routePower(r,day,r.mode))return false;
  cash.revenue-=fee;r.need[i]=TRAY.days;
  return true;
}
// 只试排本架尚未收获的盘。已寄售的柜位要等到结款，其他在库鲜货由玩家决定。
export function shelfPlan(rows,free){
  const upcoming=rows.filter(t=>t.due!==null).map(t=>({...t,stored:t.due,result:'stored',liters:TRAY.liters}));
  const plan=freshPlan(upcoming,free);
  return {count:plan.count,extra:plan.extra,
    batches:upcoming.map(t=>({i:t.i,day:t.due,limit:t.due+FRESH.window,start:plan.placements.get(t)??null}))};
}
export function cutLot(row,id){
  const p=productById('greens');
  return {id,crop:p.id,name:p.nameZh,unit:'L',kind:'rack',tray:row.i,liters:TRAY.liters,listPrice:p.sellPrice,t:row.due};
}
