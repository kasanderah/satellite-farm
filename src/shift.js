// 只从相邻两次全站结算后的状态识别交接。值班台没有独立的产量、时钟或库存。
import { DAY_SECONDS } from './world-clock.js';
import { productById, recipeById } from './products.js';
import { routes, FREIGHT_DAYS } from './freight.js';
import { menu, KITCHEN } from './kitchen.js';
import { FRESH, COLD, freshName } from './fresh.js';
import { sourceName } from './requisitions.js';

const eps = 1e-9;
const line = id => recipeById(id || 'starch-mill')?.nameZh || '加工';
const product = id => productById(id)?.nameZh || '作物';
const fmt = n => Math.round(n).toLocaleString('en-US');
export const slotName = id => String(id+1).padStart(2,'0')+' 号槽';
export const stations = ['fields','workshop','protein','warehouse','freight','rack'];

export function shiftEvents(a,b) {
  if (!a || b.day < a.day-eps) return [];
  const events=[];
  const add=(station,label,stop=false,at=b.day,slot=null)=>{
    events.push({day:at,station,label,stop,slot});
  };
  for (const field of b.fields) {
    const previous=a.fields.find(f=>f.id===field.id);
    if(field.planting>=.4 && !(previous?.planting>=.4))
      add('fields',field.plot+' 甘蓝加密移栽中 · 点田间图看落苗',true);
    if(field.baling>=.4 && !(previous?.baling>=.4))
      add('fields',field.plot+' 麦秸打捆中 · 点田间图看打捆',true);
    if(field.baled && !previous?.baled)
      add('fields',field.plot+' 麦秸入库 1 捆 · 回肥仓可分配',true);
    if((field.heading==='soy' || field.heading==='cabbage') && !previous?.heading)add('fields',field.plot+(field.heading==='soy'?' 大豆结荚':' 甘蓝结球')+' · 可近看');
    const result=field.last;
    if (!result || result===previous?.last) continue;
    const failed=result.outcome==='rot';
    const name=product(result.crop);
    // 直接进舱或随即投料的批次仍要入账，但不用为它单独停机。
    const onboard=b.haul?.bins.find(l=>l.fieldId===field.id && !a.haul?.bins.some(old=>old.id===l.id));
    if(!failed && onboard){
      add('fields',field.plot+' '+name+' '+result.liters+' L · 停车侧卸');
      continue;
    }
    const left=b.stock[result.crop]||0;
    const free=left>(a.stock[result.crop]||0)+1e-8;
    const balance=!failed && free && left<result.liters ? ' · 余 '+Number(left.toFixed(2))+' L' : '';
    add('fields',field.plot+' '+name+(failed?' 失收':' 收获 '+result.liters+' L')+balance,failed||free);
  }
  const bin=b.compost, prevBin=a.compost;
  if(bin && prevBin){
    const handoff=bin.busy && bin.start!==prevBin.start && prevBin.hopper;
    if(bin.busy && bin.start===prevBin.start && !!bin.rush!==!!prevBin.rush && (bin.hopper||!prevBin.hopper))
      add('warehouse',bin.rush?'双早取 · 两批各出半份':'取消定时早取 · 改等整份');
    if(bin.hopper && !prevBin.hopper)add('warehouse','预装'+(bin.hopper.source==='straw'?'麦秸':'薯皮')+' · 已预付水电');
    if(!bin.hopper && prevBin.hopper && bin.start===prevBin.start)add('warehouse','接料斗已退料退款');
    if(bin.busy && bin.start!==prevBin.start && !handoff)add('warehouse',(bin.source==='straw'?'麦秸':'薯皮')+'送回肥仓 · 开始处理',false,bin.start);
    if(bin.early && (!prevBin.early || bin.start!==prevBin.start))
      add('warehouse','回肥仓 · 可早取半份或等待整份',true,bin.first);
    if(bin.last && bin.last!==prevBin.last){
      const half=bin.last.qty<1;
      const result=bin.last.rush?'定时早取 0.5 份肥料':half?'已早取 0.5 份肥料':'1 份肥料已入库';
      const next=handoff?' · '+(bin.source==='straw'?'麦秸':'薯皮')+'已接班':'';
      add('warehouse','回肥仓 · '+result+next,!half||!!bin.last.rush,bin.last.at);
    }
  }
  const truck=b.haul, old=a.haul;
  if(truck && old){
    const cold=truck.bins.findIndex(l=>l.coldAt!=null && !old.bins.some(p=>p.id===l.id && p.coldAt!=null));
    if(cold>=0 && truck.ready)add('fields','挂车 0'+(cold+1)+' 厢预冷  −'+fmt(COLD.fee),false,truck.bins[cold].coldAt);
    if(truck.ready && (!old.ready || truck.bins.length!==old.bins.length)){
      add('fields','挂车 '+truck.bins.length+' / 2 厢 · '+truck.liters+' L 待发',true);
    }
    if(truck.trip && !old.trip)
      add('warehouse',truck.trip.split?'挂车分送 · 先仓库后中枢':truck.trip.auto?'挂车等候到期 · 自动回仓':truck.trip.to==='hub'?'挂车发往中枢':'挂车发往仓库',false,truck.trip.start);
    const via=truck.trip?.via;
    if(via && via!==old.trip?.via)add('warehouse','分送到仓 '+via.liters+' L · 余 '+truck.liters+' L 续运中枢',true,via.at);
    const bill=truck.last;
    if(bill && bill!==old.last)
      add('warehouse',bill.to==='hub'?'中枢签收 '+bill.liters+' L  +'+fmt(bill.pay):'挂车到仓 '+bill.liters+' L',true,bill.at);
  }
  const m=a.mill, n=b.mill;
  if (m.state==='build' && n.state!=='none' && n.state!=='build')
    add('workshop','加工厂建成',!n.next && !n.job,m.readyAt);
  if (m.job && n.job!==m.job && m.job.doneAt<=b.day+eps) {
    const out=recipeById(m.job.recipe || 'starch-mill')?.outputs[0];
    const loaded=s=>s.ship.chosen?.items.find(item=>item.crop===out?.id)?.loaded||0;
    const direct=out && loaded(b)-loaded(a)>=out.qty-1e-8;
    const meal=out?.id==='soy-oil'?(b.stock['soy-meal']>1e-8?' · 余豆粕 '+Number(b.stock['soy-meal'].toFixed(3))+' 份':' · 豆粕已领完'):'';
    add('workshop',line(m.job.recipe)+(direct?' 完工 · 已装舱':' 完工'+meal),!n.job && !n.next && !direct,m.job.doneAt);
  }
  if (n.job && n.job!==m.job)
    add('workshop',line(n.job.recipe)+(m.next===n.job.recipe?' 自动开机':' 开机'),false,n.job.startedAt);
  for(const tank of a.slots) {
    const now=b.slots.find(t=>t.slot===tank.slot);
    const name=slotName(tank.slot)+' '+tank.name;
    if(now && now.start===tank.start && !tank.ready && now.ready)
      add('protein',name+' 待收',true,tank.end,tank.slot);
    if((!now || now.start!==tank.start) && tank.end<=b.day+eps) {
      const auto=a.duty===tank.slot;
      add('protein',name+(auto?' 已代收':' 已收获'),false,auto?tank.end:b.day,tank.slot);
    }
  }
  for(const r of a.issues||[]){
    const opened=b.slots.find(t=>t.slot===r.slot);
    if(!opened || b.issues?.some(i=>i.slot===r.slot) ||
        a.slots.some(t=>t.slot===r.slot && t.start===opened.start))continue;
    add('protein',slotName(r.slot)+' 领'+sourceName(r.source)+' · '+opened.name+' 开槽',true,opened.start,r.slot);
  }
  if(b.offer.ready && (!a.offer.ready || b.offer.cycle!==a.offer.cycle))
    add('warehouse','鲜薯补给可交付  +'+fmt(b.offer.price),true);
  if(!a.offer.filled && b.offer.filled) add('warehouse','鲜薯补给已交付  +'+fmt(a.offer.price));
  const meal=b.meal,prevMeal=a.meal;
  const start=meal?.job && meal.job!==prevMeal?.job;
  if(meal && prevMeal){
    if(start)add('rack',menu(meal.job.id).name+' · 食堂领料，开始装箱',true,meal.job.start);
    else if(meal.order && !prevMeal.order)add('rack',menu(meal.order.id).name+' · 食堂等料');
    if(meal.last && meal.last!==prevMeal.last){
      const line=menu(meal.last.id);
      add('rack',meal.last.expired?'食堂收单截止 · 未扣货款':line.name+' · 签收 '+KITCHEN.boxes+' 箱 +'+fmt(line.pay),true,meal.last.at);
    }
    if(meal.order && prevMeal.order && prevMeal.end-a.day>1+eps && meal.end-b.day<=1+eps)
      add('rack','配餐开工剩最后一日',true,meal.end-1);
  }
  const cuts=(a.rack?.rows||[]).filter(t=>t.due!==null && t.due>a.day+eps && t.due<=b.day+eps);
  for(const row of cuts){
    const both=cuts.length===2 && Math.abs(cuts[0].due-cuts[1].due)<eps;
    add('rack',both?'两层叶菜收齐 · 96 L':(row.i===0?'上层':'下层')+'叶菜入仓 · 48 L',!start,row.due);
    if(both)break;
  }
  const f=b.fresh, prevFresh=a.fresh;
  if(f && prevFresh){
    if(f.run && f.run!==prevFresh.run)
      add('warehouse',freshName(f.run.crop)+'上柜 '+f.run.liters+' L · 寄售中',false,f.run.start);
    if(f.last && f.last!==prevFresh.last)
      add('warehouse','鲜菜柜结款 +'+fmt(f.last.pay),true,f.last.start+FRESH.days);
    if(f.ready && f.first===prevFresh.first && prevFresh.closes-a.day>1+eps && f.closes-b.day<=1+eps)
      add('warehouse',freshName(f.crop)+'上柜剩最后一日',true,f.closes-1);
    if(prevFresh.ready && !f.run && prevFresh.closes<=b.day+eps)
      add('warehouse',freshName(prevFresh.crop)+'已过上柜期 · 可直售',false,prevFresh.closes);
  }
  const ship=b.ship, prev=a.ship;
  if (prev.chosen && ship.chosen && !prev.ready && ship.ready)
    add('freight',ship.chosen.name+' 装齐待发');
  if (prev.chosen && ship.chosen && !ship.ready && prev.remaining>1+eps && ship.remaining<=1+eps)
    add('freight','开航前最后一日 · 缺货',true,ship.due-1);
  if(ship.last && ship.last.cycle!==prev.last?.cycle) {
    const route=routes.find(r=>r.id===ship.last.id);
    add('freight',route.name+(ship.last.sent?' 发运  +'+fmt(route.price):' 未齐 · 整单退仓'),true,(ship.last.cycle+1)*FREIGHT_DAYS);
  }
  return events.sort((x,y)=>x.day-y.day);
}

export function restoreLedger(data) {
  if(!Array.isArray(data)) return [];
  return data.slice(-16).filter(r=>Number.isFinite(r?.day) && stations.includes(r.station) &&
    typeof r.label==='string' && r.label.length<=90 && typeof r.stop==='boolean' &&
    (r.slot===null || Number.isInteger(r.slot) && r.slot>=0 && r.slot<4));
}

// 只截短正常模拟步，不跳改日期。在成熟、完工、换单和开航边界前切分。
export function shiftSeconds(s,until) {
  const times=[until,s.ship.due,s.offer.next];
  if(s.compost?.busy)times.push(s.compost.first,s.compost.due);
  if(s.haul?.due!=null)times.push(s.haul.due);
  for(const row of s.rack?.rows||[])if(row.due!==null)times.push(row.due);
  if(s.meal?.order)times.push(s.meal.end-1,s.meal.end);
  if(s.meal?.job)times.push(s.meal.job.at);
  if(s.fresh?.run)times.push(s.fresh.due);
  if(s.fresh?.ready)times.push(s.fresh.closes-1,s.fresh.closes);
  if(s.ship.chosen && !s.ship.ready) times.push(s.ship.due-1);
  if(s.mill.state==='build') times.push(s.mill.readyAt);
  if(s.mill.job) times.push(s.mill.job.doneAt);
  for(const t of s.slots) if(!t.ready) times.push(t.end);
  const limit=Math.min(...times.filter(t=>t>s.day+eps));
  const toLimit=(limit-s.day)*DAY_SECONDS;
  return toLimit<=24+eps*DAY_SECONDS ? toLimit : 24;
}

// 单次最多推进一个船期。每帧分批调用，允许随时中断。已提醒的旧待办不重复拦停。
export function runShift(initial,decisionsOnly,limit=Infinity) {
  const until=Math.min(initial.day+FREIGHT_DAYS,limit);
  let state=initial;
  return {
    until,
    advance(step) {
      const next=step(shiftSeconds(state,until));
      if (!(next.day>state.day)) return {events:[],end:'时间未推进，已停止'};
      const events=shiftEvents(state,next);
      // 恰在开航时成熟仍赶不上该班。交接摘要优先显示发运或退仓，台账保留全部事件。
      const departure=events.find(e=>e.station==='freight'&&e.stop && Math.abs(e.day-state.ship.due)<eps);
      const stop=departure || events.find(e=>e.stop) || (!decisionsOnly && events[0]);
      const boundary=next.ship.cycle!==state.ship.cycle && !state.ship.chosen;
      state=next;
      const end=stop?.label || (boundary?'新船期开放':next.day>=until-eps?(Number.isFinite(limit)?'已推进到观察日':'已推进一个船期'):'');
      return {events,end};
    },
  };
}
