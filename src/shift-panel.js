import { worldDay, economy, START_REVENUE, paused, tanks, stores, cultureDuty, cultureWatch, freightWatch, millWatch, supplyWatch, warehouse } from './_shared.js';
import { shiftFields } from './b-bind.js';
import { shiftSeconds, shiftEvents, runShift, slotName, stations, restoreLedger } from './shift.js';
import { DAY_SECONDS } from './world-clock.js';
import { productById, recipeById, utilityCost } from './products.js';
import { stationArt, timeChart } from './shift-art.js';
import { haulWatch, requestHaul, dispatchHaul } from './_shared.js';
import { installHaul } from './haul-panel.js';
import { STRAW } from './straw.js';
import { installCompost } from './compost-panel.js';
import { shiftCue } from './pilot.js';
import { freshName } from './fresh.js';
import { menu } from './kitchen.js';
import { mealWatch, rackWatch, compostWatch, loadCompost, holdCompost, dropCompost, rushCompost, sellStraw, takeCompost, freshWatch } from './_shared.js';
import { requestText } from './requisitions.js';

const $=id=>document.getElementById(id);
const fmt=n=>Math.round(n).toLocaleString('en-US');
const days=n=>Math.max(0,Math.ceil(n*10-1e-8)/10).toFixed(1)+' 日';
const stamp=day=>{
  const minutes=Math.floor(day*1440+1e-6);
  return Math.floor(minutes/1440)+' 日 '+[Math.floor(minutes/60)%24,minutes%60].map(i=>String(i).padStart(2,'0')).join(':');
};
const line=id=>recipeById(id||'starch-mill')?.nameZh || '加工';
const names=['田间图','加工车间','蛋白培育','仓库','联供货舱','双层叶菜架'];
const keys=['G','K','B','','J','L'];

function read() {
  const mill=millWatch(), plant=mill.mill;
  const slots=[];
  for(const t of tanks){
    const w=cultureWatch(t);
    if(w) slots.push({slot:t.id,name:w.name,start:t.startedAt,end:t.startedAt+w.days,ready:w.ready});
  }
  slots.sort((a,b)=>a.end-b.end||a.slot-b.slot);
  const stock={};
  for(const l of warehouse) stock[l.crop]=(stock[l.crop]||0)+l.liters;
  const issues=tanks.filter(t=>t.request).map(t=>({slot:t.id,...t.request,waiting:!t.species}));
  return {day:worldDay,rack:rackWatch(),meal:mealWatch(),haul:haulWatch(),fields:shiftFields(),stock,slots,issues,duty:cultureDuty().slot,
    mill:{state:mill.state,readyAt:plant?.readyAt,job:plant?.job,next:plant?.next,left:mill.left},
    ship:freightWatch(),offer:supplyWatch(),fresh:freshWatch(),compost:compostWatch()};
}
const watchField=s=>s.fields.find(f=>f.planting>=.4) || s.fields.find(f=>f.heading==='bale') || s.fields.find(f=>f.heading);
function describe(s) {
  const {mill:m,slots,stock,offer,ship}=s, cargo=ship.chosen;
  const active=s.fields.filter(f=>f.active).length;
  const heads=watchField(s);
  const supply=offer.ready;
  const f=s.fresh;
  const cabinet=f.ready?freshName(f.crop)+'可上柜 · 剩 '+days(f.closes-s.day):f.run?'鲜菜柜 · '+days(f.left)+' 后结款':f.old?'鲜菜已过上柜期 · 可直售':'';
  const c=slots[0], task=slots.find(t=>t.ready);
  const waiting=s.issues.find(t=>t.waiting);
  const protein=task?slotName(task.slot)+' '+task.name+' 可手动收获':
    waiting?slotName(waiting.slot)+' 等料款 · '+requestText(waiting):
    c?slotName(c.slot)+' '+c.name+' · '+days(c.end-s.day)+' 后成熟':'四槽空闲 · 饲料 '+Number(stores.feed.toFixed(3))+' 份';
  const missing=cargo?.items.filter(i=>i.missing>1e-8).map(i=>i.name).join('、');
  const late=cargo && !ship.ready && ship.remaining<=1+1e-9;
  const next=recipeById(m.next);
  let process='选址建厂 · 可提前预约一批';
  if(m.job) process=line(m.job.recipe)+' · 还需 '+days(m.left);
  else if(m.state==='build') process='施工中 · 还需 '+days(m.left);
  else if(next){
    const input=next.inputs[0], need=input.qty-(stock[input.id]||0);
    process='已约'+next.nameZh+' · '+(need>1e-8?'缺'+productById(input.id).nameZh+' '+Math.ceil(need)+' L':
      economy.revenue<utilityCost(next.utilities)?'缺水电款':'等开机');
  }else if(m.state==='ready') process='工位空闲 · 制粉、冻干、制料、榨油';
  const meal=s.meal;
  const kitchen=meal.job?menu(meal.job.id).name+' · '+days(meal.job.at-s.day)+' 后签收':
    meal.order?menu(meal.order.id).name+' · '+days(meal.end-s.day)+' 内开工':'';
  const trays=s.rack.rows.filter(t=>t.due!==null).sort((a,b)=>a.due-b.due);
  const rows=[
    [active,heads?.heading==='transplant'?heads.plot+' · 加密移栽 '+Math.floor(heads.planting*100)+'%':heads?.heading==='bale'?heads.plot+' · 后挂打捆 '+Math.floor(heads.baling*100)+'%':heads?heads.plot+(heads.heading==='soy'?' · 大豆结荚':' · 甘蓝结球'):active?active+' 个单元 · 农机按排期作业':'选择田块 · 可先推演收成与交期',heads?.heading==='transplant'?'看移栽':heads?.heading==='bale'?'看打捆':heads?(heads.heading==='soy'?'近看豆荚':'近看甘蓝'):active?'作业中':'去排种'],
    [m.state==='none'?0:1,process,m.job||m.state==='build'?(next?'已约下批':'可预约'):next?'待投料':m.state==='none'?'建厂':'选产线'],
    [slots.length,protein,task?'待收获':s.issues.length?s.issues.length+' 张领料单':slots.length+' / 4 槽',!!task],
    [warehouse.length,supply&&f.ready?'鲜薯可交 · '+cabinet:supply?'鲜薯补给可交付  +'+fmt(offer.price):cabinet||'在仓 '+warehouse.length+' 批 · 鲜薯补给'+(offer.filled?'已交':'缺 '+Math.ceil(offer.input.missing)+' L'),f.ready?'去上柜':supply?'去交付':'查库存',supply||f.ready],
    [cargo?cargo.items.filter(i=>i.missing<1e-8).length*2:0,cargo?cargo.name+' · '+(ship.ready?'已装齐':'缺'+missing):'一舱两选 · 第 '+ship.due+' 日开航',cargo?'剩 '+days(ship.remaining):'选货单',!!late],
    [trays.length,kitchen||(trays.length?days(trays[0].due-s.day)+' 后采收 · 自动入仓':s.rack.site?'上苗 · 鲜菜柜与食堂配餐':'培育层 · 人工光与食堂配餐'),meal.job?'装箱中':meal.order?'等料':s.rack.site?trays.length+' / 2 层':'装架'],
  ];
  const alert=late?'联供缺货':s.haul.ready?'挂车待发':task?slotName(task.slot)+'待收':f.ready?freshName(f.crop)+'可上柜':supply?'鲜薯可交':s.compost.early?'回肥可早取':null;
  const soonest=[
    meal.job?[meal.job.at-s.day,'食堂签收']:meal.order?[meal.end-s.day,'配餐截止']:null,
    trays.length?[trays[0].due-s.day,'叶菜入仓']:null,
    s.compost.busy?[s.compost.due-s.day,'肥料入库']:null,
    s.haul.due!=null?[s.haul.due-s.day,'挂车交接']:null,
    m.job||m.state==='build'?[m.left,m.job?'车间完工':'建厂完成']:null,
    c?[c.end-s.day,slotName(c.slot)+'成熟']:null,
    f.run?[f.left,'鲜柜结款']:null,
    cargo?[ship.remaining,'开航']:null
  ].filter(Boolean).sort((a,b)=>a[0]-b[0])[0];
  return {rows,alert,slot:task?.slot??waiting?.slot??c?.slot,brief:alert||(soonest?days(soonest[0])+' · '+soonest[1]:active?'等待收成':'全站日程')};
}

export function installShift({clock,step,hold,go,save,refresh,history,side,practice}) {
  const panel=$('shift'), toggle=$('shift-toggle');
  let ledger=restoreLedger(history), state=read(), run=null, paintAt=0, report='', target;
  let seek=false;
  const site=$('ht-site');
  const tabs=['sh-home','sh-truck','sh-reclaim'].map($);
  function tab(active){
    for(const el of tabs){
      const on=el.id===active;
      el.setAttribute('aria-pressed',String(on));
      $(el.getAttribute('aria-controls')).hidden=!on;
    }
  }
  for(const el of tabs)el.onclick=()=>{tab(el.id);paint();};
  const reclaim=installCompost(op=>{
    if(run)return;
    if(op==='fields'||op==='workshop'||op==='protein'){
      close();go(op,op==='protein'?target:undefined);
      return;
    }
    if(op==='straw' && loadCompost('straw'))report='麦秸投料 1 捆 · 薯皮仍可领用';
    else if(op==='pack' && sellStraw())report='包装点签收 1 捆 · 到账 +'+STRAW.pack;
    else if(op==='start' && loadCompost())report='薯皮已投料 · 可快进到早取日';
    else if(op==='take' && takeCompost())report='提前入库 0.5 份'+(compostWatch().busy?' · 下批已接班':' · 已清仓');
    else if(op==='holdPeel' && holdCompost('peel'))report='薯皮已预装 · 接班前可退';
    else if(op==='holdStraw' && holdCompost('straw'))report='麦秸已预装 · 接班前可退';
    else if(op==='drop' && dropCompost())report='预装原料与水电款已退 · 当前批照常运行';
    else if(op==='rush' && rushCompost(!state.compost.rush))
      report=state.compost.rush?'已改为等满 · 仍可手动早取':'双早取已开启 · 每批只取半份';
    else return;
    paint();save();
  });
  function inspectSide(){
    hold();close();
    const lot=state.haul.bins.at(-1);
    if(!side(state.fields.find(f=>f.id===lot?.fieldId)?.plot))returnTruck(false);
  }
  function returnTruck(wait){
    open();
    tab('sh-truck');
    if(wait && state.haul.ready && state.haul.bins.length===1)start(true,true);
    else paint();
  }
  // 与值班台共享生产步和交接记录，现场不越过开航或其他待办。
  function advanceSide(limit){
    if(run)return '值班台正在推进';
    const prev=state,h=prev.haul;
    if(h.phase!=='load')return 'ready';
    const sec=Math.min(limit,shiftSeconds(prev,h.due),(h.due-prev.day)*DAY_SECONDS);
    if(!(sec>0))return 'ready';
    step(sec);
    state=read();
    const events=shiftEvents(prev,state);
    remember(events);
    const urgent=events.find(e=>e.stop && !e.label.startsWith('挂车 '));
    if(urgent)return urgent.label+' · 已暂停';
    if(state.ship.cycle!==prev.ship.cycle)return '新船期开放 · 已暂停';
    return state.haul.ready?'ready':'';
  }
  const trailer=installHaul((op,arg)=>{
    if(run)return;
    if(op==='chill'){
      report='0'+(arg+1)+' 厢已预冷 · 仓库接续冷藏，直售价不变';
      paint();save();return;
    }
    const ok=op==='assign'?requestHaul(arg):dispatchHaul(arg);
    if(!ok)return;
    report=op==='assign'?(arg?'挂车已派出 · 等待下一批收获':'已撤回空车'):
      Array.isArray(arg)?'分送已发车 · 先到仓库，余货续运中枢':arg==='store'?'正在送仓 · 抵达后才能领用':'正在送往中枢 · 签收后结款';
    paint();
    save();
  });
  const buttons=stations.map((id,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.station=id;
    button.innerHTML=`<span></span><span><b>${names[i]} <i>${keys[i]}</i></b><small></small></span><em></em><strong>›</strong>`;
    button.onclick=()=>{ if(!run){
      const field=watchField(state)?.id;
      close();go(id,target,field);
    }};
    $('sh-stations').append(button);
    return button;
  });
  function remember(events){
    if(events.length) ledger=ledger.concat(events).slice(-16);
  }
  function observe() {
    const s=read();
    remember(shiftEvents(state,s));
    state=s;
  }
  function brief(){
    const d=describe(state);
    $('sh-brief').textContent=d.brief;
    toggle.classList.toggle('signal',!!d.alert);
    toggle.title='生产值班台 · '+d.brief+' · 按 T 查看';
    return d;
  }
  function paint(now=0) {
    if (now && now<paintAt) return;
    paintAt=now+180;
    if(!run) observe();
    const d=brief();
    if(!panel.open)return;
    target=d.slot;
    panel.classList.toggle('running',!!run);
    $('sh-date').textContent='第 '+stamp(state.day);
    $('sh-cash').textContent='营收  '+fmt(economy.revenue);
    $('sh-flag').textContent=run?'推进中':paused?'已暂停':'阅览暂停';
    d.rows.forEach(([count,sub,tag,urgent],i)=>{
      const b=buttons[i];
      b.disabled=!!run;
      b.classList.toggle('attention',!!urgent);
      if(b.dataset.count!==String(count)){
        b.firstChild.innerHTML=stationArt(i,count);
        b.dataset.count=count;
      }
      b.querySelector('small').textContent=sub;
      b.querySelector('em').textContent=tag;
    });
    trailer.paint(state.haul,state.day,!!run);
    reclaim.paint(state.compost,state.day,!!run,stamp);
    const h=state.haul;
    site.hidden=!h.filter || !!h.trip;
    site.disabled=!!run;
    site.textContent=h.phase==='wait'?'快进看侧卸　›':'看现场　›';
    $('sh-chart').innerHTML=timeChart(state);
    const list=$('sh-list');
    list.replaceChildren();
    if(!ledger.length){
      list.textContent='交班记录会从这里开始。可以先去田间图排种，或到培育层开一槽黑水虻。';
    }
    for(const e of ledger.slice().reverse()){
      const row=document.createElement('div');
      row.className=e.stop?'stop':'';
      const time=document.createElement('time');
      time.textContent=stamp(e.day);
      const label=document.createElement('span');
      label.textContent=e.label;
      row.append(time,label);
      list.append(row);
    }
    $('sh-count').textContent=ledger.length+' / 16';
    $('sh-notice').textContent=report || (d.alert?d.alert+' · 点选对应区域处理':'选择区域去安排作业，或快进到下一件事');
    $('sh-next').disabled=!!run;
    $('sh-skip').hidden=!!run;
    $('sh-stop').hidden=!run;
    $('sh-note').textContent=run?'可以随时叫停，已完成的作业会保留。':
      practice?'快进会保存演练进度。正式农场保持不变。':
      state.fresh.ready?'先去仓库上柜。继续快进可能错过鲜菜期限。':
      state.haul.ready?'挂车需手动发车。点上方「田边挂车」选择去向。':
      '快进会实际生产并存档。一项看下一条记录，交接跳到需要处理的事或新船期。';
    if(practice)shiftCue(state,run,economy.revenue-START_REVENUE);
  }
  function finish(text){
    run=null;seek=false;
    report=text;
    hold();
    paint();
    $('sh-list').scrollTop=0;
    save();
  }
  function start(decisionsOnly,toSide=false){
    if(run)return;
    seek=toSide;
    clock();
    observe();
    hold();
    run=runShift(state,decisionsOnly);
    report=seek?'推进到侧卸或下一次交接…':decisionsOnly?'等待下一次交接…':'等待下一条记录…';
    paint();
  }
  // 一次只借用一小段主线程，切到后台时不另外补算。
  function frame(now){
    if(!run)return;
    const limit=performance.now()+12;
    for(let i=0;i<72;i++){
      const result=run.advance(seconds=>{step(seconds);state=read();return state;});
      remember(result.events);
      if(result.end) {finish(result.end);return;}
      if(seek && state.haul.phase==='load'){
        finish('挂车到田 · 侧卸暂停');
        inspectSide();
        return;
      }
      if(performance.now()>=limit)break;
    }
    paint(now);
  }
  // 从叶菜架推进时继续使用全站的生产步和交班记录。
  function rackStep(days){
    observe();hold();
    const timer=runShift(state,true,state.day+days);
    return ()=>{
      const result=timer.advance(seconds=>{step(seconds);state=read();return state;});
      remember(result.events);
      return result.end;
    };
  }
  function open(){
    if(document.querySelector('dialog[open]'))return;
    clock();
    report='';
    tab(haulWatch().ready?'sh-truck':(compostWatch().early||compostWatch().hopper||compostWatch().rush)?'sh-reclaim':'sh-home');
    panel.showModal();
    paint();
    $('sh-list').scrollTop=0;
  }
  function close(){
    if(run)finish('已手动停止');
    clock();
    trailer.reset();
    panel.close();
    refresh();
  }
  site.onclick=()=>{
    if(run)return;
    if(state.haul.phase==='wait')start(true,true);
    else inspectSide();
  };
  toggle.onclick=open;
  $('sh-close').onclick=close;
  $('sh-next').onclick=()=>start(false);
  $('sh-skip').onclick=()=>start(true);
  $('sh-stop').onclick=()=>finish('已手动停止');
  panel.oncancel=e=>{e.preventDefault();close();};
  return {open,close,paint,frame,rackStep,advanceSide,returnTruck,reset(){state=read();ledger=[];},history(){
    if(!run)observe();
    return ledger.slice();
  }};
}
