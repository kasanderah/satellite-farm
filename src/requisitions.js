// 每槽只保存一张意向单。当前能领几份和可出售多少都按实时库存计算。
import { mealStock, selectStock } from './mill.js';
import { productById, recipeById } from './products.js';
import { sameCell } from './culture.js';

export const sourceName=source=>source==='meal'?'豆粕':'饲料';
export const validRequest=(r,specs)=>!!r && !Array.isArray(r) &&
  ['feed','meal'].includes(r.source) && specs.some(s=>s.id===r.species);

export function availableSite(site,tank,tanks,mill,plot,hub){
  if(!site || !Number.isInteger(site.bi) || !Number.isInteger(site.bj) ||
    site.bi<plot.bi0 || site.bi>plot.bi1 || site.bj<plot.bj0 || site.bj>plot.bj1 ||
    site.hub || sameCell(site,hub) || sameCell(site,mill))return false;
  return !tanks.some(t=>t!==tank && (t.species||t.request) && sameCell(t,site));
}

// 校验要在改动世界状态之前完成。旧档未设置 request 时无需迁移。
export function validRequests(data,specs,count,plot,hub){
  const rows=data.tanks;
  if(!Array.isArray(rows)||!rows.some(t=>t?.request!=null))return true;
  if(rows.length!==count || rows.some((t,i)=>t?.id!==i))return false;
  if(data.devices!=null&&!Array.isArray(data.devices))return false;
  const mill=data.devices?.find(d=>d?.kind==='mill');
  return rows.every(t=>t.request==null || (validRequest(t.request,specs) &&
    (t.species===null || (specs.some(s=>s.id===t.species)&&Number.isFinite(t.startedAt))) &&
    availableSite(t,t,rows,mill,plot,hub)));
}

export function issueQuote(request,plan,stores,lots,cash){
  const meal=request.source==='meal'?selectStock(lots,'soy-meal',plan.fromShop,'份'):null;
  const missing=meal?meal.missing:Math.max(0,plan.fromShop-stores.feed);
  return {meal,missing,unpaid:cash<plan.utility,ready:missing<=1e-9 && cash>=plan.utility};
}

// 只给出时间下限。假定上批及时收获，料款、物料及时到位，不承诺库存或舱位。
export function nextHarvest(now,currentEnd,duration,due){
  const first=Math.max(currentEnd??now,now)+duration;
  return {first,possible:first<due-1e-9,latest:due-duration};
}

// 按不使用薯皮的上限留料，避免把同一份尚未领走的薯皮给多张单抵扣。
export function issueBalance(tanks,lots,stores){
  const count={meal:0,feed:0};
  for(const t of tanks)if(t.request)count[t.request.source]++;
  const have={meal:mealStock(lots).total,feed:stores.feed};
  const reserve={...count};
  const grub=recipeById('grub-culture').inputs.find(i=>i.id==='feed').qty;
  for(const t of tanks)if(t.request?.species==='grub')reserve[t.request.source]+=grub-1;
  const extra=Math.max(0,have.meal-reserve.meal);
  const sale=selectStock(lots,'soy-meal',extra,'份');
  return {count,have,reserve,extra,sale};
}

export function requestText(r) {
  return sourceName(r.source)+' → '+productById(r.species).nameZh;
}
