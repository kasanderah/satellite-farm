// 鲜菜柜按一批货占位。期限只限制上柜，普通仓储的牌价不随本模块改变。
export const FRESH=Object.freeze({window:4,days:12,capacity:96,premium:7200});
export const COLD=Object.freeze({fee:1800,window:14});
export const chilled=l=>l.crop==='cabbage' && Number.isFinite(l.coldAt);
export const freshUntil=l=>(l.t??l.harvest)+(chilled(l)?COLD.window:FRESH.window);
const EPS=1e-9;
export const freshName=crop=>crop==='greens'?'叶菜':'甘蓝';
export const isFreshCrop=crop=>crop==='cabbage'||crop==='greens';
const eligible=lot=>isFreshCrop(lot.crop) && (!lot.unit||lot.unit==='L') && Number.isFinite(lot.t) && lot.liters>1e-8;
const bonus=qty=>Math.round(FRESH.premium*qty/FRESH.capacity);
export function emptyFresh(){return {run:null,last:null};}
export function validFresh(state){
  const valid=r=>r===null || !!r && Number.isSafeInteger(r.id) && r.id>0 &&
    (r.crop===undefined || isFreshCrop(r.crop)) && Number.isFinite(r.start) && Number.isFinite(r.harvest) &&
    r.harvest<=r.start+EPS && r.start<freshUntil(r)-EPS &&
    (r.coldAt===undefined || chilled(r) && r.coldAt>=r.harvest && r.coldAt<r.harvest+FRESH.window-EPS && r.coldAt<=r.start+EPS) &&
    Number.isFinite(r.liters) && r.liters>1e-8 && r.liters<=FRESH.capacity &&
    Number.isFinite(r.base) && r.base>=0 && r.pay===Math.round(r.base)+bonus(r.liters);
  return !!state && valid(state.run) && valid(state.last) &&
    (!state.run || !state.last || state.last.start+FRESH.days<=state.run.start+EPS);
}
export function freshBoard(state,lots,day){
  const {run,last}=state;
  const due=run ? run.start+FRESH.days : null;
  const left=run?Math.max(0,due-day):0;
  const batches=lots.filter(eligible);
  const retail=batches.filter(l=>freshUntil(l)<=day+EPS);
  const fresh=batches.filter(l=>l.t<=day+EPS && freshUntil(l)>day+EPS)
    .sort((a,b)=>freshUntil(a)-freshUntil(b)||a.t-b.t||a.id-b.id);
  const options=fresh.filter((lot,i)=>fresh.findIndex(l=>l.crop===lot.crop)===i).map(lot=>{
    const qty=Math.min(lot.liters,FRESH.capacity);
    const base=lot.listPrice*(qty/lot.liters);
    return {id:lot.id,crop:lot.crop,qty,remaining:lot.liters-qty,base,pay:Math.round(base)+bonus(qty),closes:freshUntil(lot),cooled:chilled(lot)};
  });
  const first=options[0];
  const {qty=0,base=0,closes=null}=first||{};
  const back=!!last && last.start+FRESH.days>day+EPS;
  return {run,last,due,left,closes,back,options,crop:first?.crop,ready:!!first&&!run&&!back,
    qty,base,extra:bonus(qty),pay:Math.round(base)+bonus(qty),
    first:first?.id,cooled:batches.filter(chilled).length,old:retail.length,fresh:fresh.length,
    ordinary:retail.map(l=>l.id),direct:retail.reduce((sum,l)=>sum+l.listPrice,0),
    waiting:fresh.filter(l=>freshUntil(l)>day+left+EPS).length};
}
export function consignFresh(state,lots,day,id){
  const b=freshBoard(state,lots,day);
  const offer=b.options.find(o=>o.id===id);
  if(!b.ready || !offer)return false;
  const i=lots.findIndex(l=>l.id===id);
  const l=lots[i];
  state.run={id,crop:l.crop,start:day,harvest:l.t,liters:offer.qty,base:offer.base,pay:offer.pay};
  if(chilled(l))state.run.coldAt=l.coldAt;
  if(l.liters<=offer.qty)lots.splice(i,1);
  else {l.liters-=offer.qty;l.listPrice-=offer.base;}
  return true;
}
export function settleFresh(state,day){
  if(!state.run || state.run.start+FRESH.days>day+EPS)return null;
  state.last=state.run;
  state.run=null;
  return state.last;
}
// 只推演选中的田。假定玩家能及时手动交接，按入仓次序优先处理即将过期的批次。
export function freshPlan(rows,free=0){
  const placements=new Map();
  let extra=0,liters=0;
  for(const r of rows.filter(x=>x.result==='stored' && x.liters>0 && Number.isFinite(x.stored)).sort((a,b)=>a.stored-b.stored)){
    const start=Math.max(free,r.stored);
    if(start>=r.stored+FRESH.window-EPS)continue;
    placements.set(r,start);
    const qty=Math.min(r.liters,FRESH.capacity);
    extra+=bonus(qty);
    liters+=qty;
    free=start+FRESH.days;
  }
  return {placements,extra,liters,count:placements.size,free};
}
