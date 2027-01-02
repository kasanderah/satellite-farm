import { HAUL } from './haul.js';
import { plannedLine } from './mill.js';
import { productById } from './products.js';
import { SUPPLY, supplyOffer } from './supply.js';
import { freshUntil } from './fresh.js';

// 估算不冻结库存。先满足开航前可装的联供，再看预约的一批加工和补给。
// 所有建议按整升向上取整，避免仓库百分比出售后留下小数缺口。
export function splitNeeds(bins,day,stock,ship,recipe,filled){
  const eta=day+HAUL.store;
  const needs=[],notes=[];
  const crops=new Set(bins.map(l=>l.crop));
  for(const crop of crops){
    const name=productById(crop).nameZh;
    const have=stock.reduce((n,l)=>n+(l.crop===crop?l.liters:0),0);
    const cargo=ship.chosen?.items.find(i=>i.crop===crop);
    let need=0;
    if(cargo?.missing>1e-8){
      if(eta<ship.due-1e-9){
        need+=cargo.missing;
        notes.push(ship.chosen.name+' '+name+' '+Number(cargo.missing.toFixed(2))+' L');
      }else notes.push(name+'赶不上本班船');
    }
    const line=plannedLine(recipe);
    if(line?.inputs[0].id===crop){
      need+=line.inputs[0].qty;
      notes.push(line.nameZh+' '+line.inputs[0].qty+' L');
    }
    if(crop==='tuber' && !supplyOffer(stock,eta,filled).filled){
      need+=SUPPLY.liters;
      notes.push('鲜薯补给 '+SUPPLY.liters+' L（手交）');
    }
    if(crop==='cabbage' && bins.some(l=>l.crop===crop && eta>=freshUntil(l)-1e-9))
      notes.push('甘蓝到仓时有过期批次，可普通直售');
    if(need>0)needs.push({crop,name,liters:Math.max(0,Math.ceil(need-have-1e-8))});
  }
  const left=new Map(needs.map(n=>[n.crop,n.liters]));
  const qty=bins.map(l=>{
    const q=Math.min(left.get(l.crop)||0,l.liters);
    left.set(l.crop,(left.get(l.crop)||0)-q);
    return q;
  });
  return {notes,qty,needs};
}

export function shortfalls(bins,qty,needs){
  return needs.flatMap(({crop,name,liters})=>{
    const left=bins.reduce((n,l,i)=>l.crop===crop?n-qty[i]:n,liters);
    return left>0?[name+'还缺 '+left+' L']:[];
  });
}
