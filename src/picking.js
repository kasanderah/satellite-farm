// 仓内从同一格中挑料，试排不动库存。确认时按同一份清单校验，并使用原始批次对象扣量。
import { selectStock, plannedLine, millQuote } from './mill.js';
import { supplyOffer, SUPPLY } from './supply.js';
import { freshUntil } from './fresh.js';
const eps=1e-8;
export const stockKey=l=>l.crop+'|'+(l.unit||'L');
const quality=l=>Number.isFinite(l.quality)?l.quality:1;
const valid=l=>Number.isSafeInteger(l.id)&&l.id>0 && Number.isFinite(l.liters)&&l.liters>0 &&
  Number.isFinite(l.listPrice)&&l.listPrice>=0;
const lines={lastika:'lastika-dry',soy:'soy-press',feed_barley:'barley-feed'};

export function useCase(crop,unit){
  if(unit!=='L')return null;
  if(crop==='tuber')return {name:'鲜薯补给',qty:SUPPLY.liters};
  const line=plannedLine(lines[crop]);
  return line?{name:crop==='lastika'?'制粉或冻干':line.nameZh,qty:line.inputs[0].qty,line}:null;
}

export function pickPlan(lots,day,filled,request){
  if(!request || !['fifo','high','low'].includes(request.mode))return null;
  const {key,mode,lead}=request;
  const group=lots.filter(l=>stockKey(l)===key);
  if(!group.length || !group.every(valid) || new Set(group.map(l=>l.id)).size!==group.length)return null;
  if(lead!=null && !group.some(l=>l.id===lead))return null;
  const {crop,name}=group[0],unit=group[0].unit||'L';
  const purpose=useCase(crop,unit);
  const total=group.reduce((n,l)=>n+l.liters,0);
  const value=group.reduce((n,l)=>n+l.listPrice,0);
  const goal=Math.min(total,purpose?.qty??total);
  const amount=request.amount??goal;
  if(!Number.isFinite(amount)||amount<0||amount>total+eps)return null;
  const target=amount>=total-eps?total:amount;
  const priority=mode==='high'?-1:mode==='low'?1:0;
  const ordered=group.slice().sort((a,b)=>Number(b.id===lead)-Number(a.id===lead)||
    priority*(quality(a)-quality(b)));
  let left=target;
  const rows=ordered.map(lot=>{
    const keep=Math.min(lot.liters,Math.max(0,left));
    left-=keep;
    const sell=lot.liters-keep;
    const price=sell===lot.liters?lot.listPrice:lot.listPrice*(sell/lot.liters);
    return {lot,keep,sell,price,stale:(crop==='cabbage'||crop==='greens')&&day+1e-9>=freshUntil(lot)};
  });
  const parts=rows.filter(r=>r.sell>0).map(({lot,sell,price})=>({lot,liters:sell,price}));
  const pay=parts.reduce((n,l)=>n+l.price,0);
  const sale={parts,missing:0,value:pay};
  const first=purpose&&Math.abs(target-purpose.qty)<eps;
  const offer=first&&crop==='tuber'?supplyOffer(ordered,day,filled):null;
  const preview=order=>{
    if(!first)return null;
    const input=selectStock(order,crop,purpose.qty,unit);
    if(input.missing)return null;
    if(crop==='tuber')return {quality:input.quality,bonus:supplyOffer(order,day,filled).bonus};
    if(crop==='lastika')return {quality:input.quality,bonus:millQuote(purpose.line,input).bonus};
    return null;
  };
  const selected=preview(ordered),normal=preview(group);
  const delta=selected?selected.bonus-normal.bonus:0;
  // 相同留量，模拟旧面板从每一批等比扣货后的品质，不要求百分比恰为整数。
  const proportional=selected?preview(group.map(l=>({...l,liters:l.liters*target/total,listPrice:l.listPrice*target/total}))):null;
  const gain=proportional?selected.bonus-proportional.bonus:0;
  const token=JSON.stringify([key,mode,lead,target,offer?.cycle,offer?.filled,
    group.map(l=>[l.id,l.liters,l.listPrice,l.quality,l.t,l.receivedAt,l.coldAt])]);
  return {key,name,crop,unit,total,value,target,goal,purpose,offer,selected,normal,delta,proportional,gain,rows,
    sale,pay,token,canSell:total-target>eps && parts.length>0};
}
