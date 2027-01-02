import { log, warehouse, millWatch, economy, stores, worldDay, paused, freightWatch, startMill, bookProcess, dropProcess } from './_shared.js';
import { pressLine, pressQuote, selectStock, grainBalance, millQuote, workshopLines, plannedLine } from './mill.js';
import { productById, recipeById, utilityCost } from './products.js';
import { makeWorkshop } from './workshop-art.js';
import { issueWatch } from './_shared.js';

const $=id=>document.getElementById(id);
const fmt=n=>Math.round(n).toLocaleString('en-US');
const digits=n=>String(+n.toFixed(2));
const set=(id,text)=>{const el=$(id);if(el.textContent!==text)el.textContent=text;};
const output=r=>productById(r.outputs[0].id);
const product=r=>output(r).nameZh;
const name=id=>recipeById(id || 'starch-mill').nameZh;
const remain=left=>'剩 '+(Math.ceil(left*10)/10).toFixed(1)+' 日';

export function installWorkshop({clock, site, save, refresh, rate, address, hold}){
  const root=$('workshop'), act=$('ws-act');
  let art,recipe=workshopLines[0],last=0,error='',armed=false,seen=0,report='';
  const list=workshopLines.map((r,i)=>{
    const b=document.createElement('button');
    b.dataset.line=r.id;
    b.innerHTML='<span>0'+(i+1)+'</span><b>'+r.nameZh+'</b><em>'+r.timeDays+' 日</em><small></small>';
    b.onclick=()=>{recipe=r;error='';paint();};
    $('ws-lines').appendChild(b);
    return {b,r};
  });
  // 观察只在本次打开车间时有效，读档和关窗均不改动预约本身。
  function observe(){
    if(!root.open)return;
    for (;seen<log.length;seen++){
      const event=log[seen];
      if(event.type==='batch'){
        report=event.name+' 已开机　−'+fmt(event.pay);
        if(armed){armed=false;hold();}
      }
      if(event.type==='store' && ['lastika-flour','ration','feed','starch','soy-oil'].includes(event.crop))
        report=event.name+'　加工完成';
      if(event.crop==='freight') report=event.name+(event.pay?'　+'+fmt(event.pay):'');
    }
  }
  function paint(now=0){
    if(!root.open)return;
    const watch=millWatch(),{state,mill,left}=watch;
    const job=mill?.job, next=plannedLine(mill?.next);
    art?.draw(job,state,worldDay,mill?.next,recipe.id);
    if(now && now<last+110)return;
    last=now;
    const point=mill || site(), built=state!=='none';
    const board=freightWatch(), order=board.chosen;
    const prod=output(recipe), src=recipe.inputs[0];
    const take=selectStock(warehouse,src.id,src.qty);
    const cost=utilityCost(recipe.utilities);
    const free=state==='ready' && !take.missing && economy.revenue>=cost;
    const jobLabel=job?name(job.recipe):state==='build'?'建厂施工':built?'工位空闲':'设备预览';
    const finished=state==='ready'?'等待投料':'建厂需 '+watch.days+' 日';
    root.dataset.machine=state;
    set('ws-loc','MILL　/　01　　'+(point?address(point):'未选址')+'　·　培育层');
    set('ws-day','第 '+Math.floor(worldDay)+' 日　'+(paused?'已暂停':economy.timeScale+'×'));
    set('ws-balance','营收 '+fmt(economy.revenue));
    set('ws-title-state',jobLabel+(paused?'　•　暂停':''));
    $('ws-spot').hidden=!next;
    $('ws-spot').setAttribute('aria-pressed',String(armed));
    set('ws-spot',armed?'已约开机暂停 ✓':'开机时暂停');
    set('ws-job',jobLabel+(job?'　/　'+product(recipeById(job.recipe||'starch-mill')):''));
    set('ws-time',left>0?remain(left):report || finished);
    const span=job?job.doneAt-job.startedAt:watch.days;
    $('ws-progress').style.width=left>0 ? 100*Math.min(1,Math.max(0,1-left/span))+'%' : '0%';
    set('ws-next',next?next.nameZh:'未预约');
    $('ws-drop').hidden=!next;
    const shortage=next && selectStock(warehouse,next.inputs[0].id,next.inputs[0].qty).missing;
    set('ws-wait',next ? (shortage?'缺 '+digits(shortage)+' L '+productById(next.inputs[0].id).nameZh :
      economy.revenue<utilityCost(next.utilities)?'等待水电款':left>0?'等工位':'即将投料') : '');
    for(const {b,r} of list){
      const item=r.inputs[0], p=output(r);
      b.setAttribute('aria-pressed',String(recipe===r));
      b.querySelector('small').textContent=productById(item.id).nameZh+' '+item.qty+' L　→　'+p.nameZh+' '+r.outputs[0].qty+' '+p.unit+(r===pressLine?' ＋ 豆粕 '+r.outputs[1].qty+' 份':'');
    }
    set('ws-preview',take.missing?'还缺 '+digits(take.missing)+' L':'原料已齐');
    set('ws-fee','水电 '+fmt(cost));
    const raw=warehouse.reduce((n,l)=>n+(l.crop===src.id&&(!l.unit||l.unit==='L')?l.liters:0),0);
    set('ws-goods',productById(src.id).nameZh+'　可用 '+digits(raw)+' / '+src.qty+' L');
    const feeding=prod.id==='feed';
    const delta=v=>(v>=0?'+':'−')+fmt(Math.abs(v));
    if(recipe===pressLine){
      const q=pressQuote(take);
      set('ws-result',(q.estimated?'估算':'本批')+'比直售　全卖 '+delta(q.sale)+'　抵饲料 '+delta(q.feed));
    }else{
      const gain=feeding?grainBalance(warehouse).gain:millQuote(recipe,take).gain;
      const detail=feeding?'饲料库存 '+digits(stores.feed)+' 份':prod.id==='ration'?'按原料品质核价':'另得薯皮 '+recipe.outputs[1].qty+' 份';
      set('ws-result',detail+(gain==null?'':'　·　'+(feeding?'抵采购净省 ':'比直售 ')+delta(gain)));
    }
    const target=order?.items.find(i=>i.crop===prod.id && i.missing>1e-8);
    const active=job?.recipe===recipe.id;
    const margin=board.remaining-(active?left:(left||0)+(built?0:watch.days)+recipe.timeDays);
    const due=target ? order.name+' · '+(active?(margin>0?'本批预计赶得上':'本批赶不上') :
      margin<=0?'本班已来不及':next&&next!==recipe?'另有预约，先撤约': margin<.1?'须立即备料':'备料余量约 '+(Math.floor(margin*10)/10).toFixed(1)+' 日') :
      feeding?'饲料留在站内，装舱优先取麦。':order?'本单无需再装这项，成品入仓。':'成品入仓，副产物留在站内。';
    const mat=recipe===pressLine?'meal':feeding?'feed':null;
    const demand=mat&&issueWatch();
    const orders=mat&&demand.count[mat];
    const hint=orders?'B 有 '+orders+' 张领料单，最多需'+(feeding?'饲料':'豆粕')+' '+digits(demand.reserve[mat])+' 份，现有 '+digits(demand.have[mat])+' 份。按单开槽时扣料。':
      recipe===pressLine?'已扣水电，未摊建厂费。豆粕可卖，也可按 B 调入，少买饲料才有节省。':due;
    set('ws-due',error || hint);
    $('ws-due').classList.toggle('late',!!error||!!target && margin<=0);
    const action=!built?'build':next?'waiting':free?'run':'book';
    act.dataset.action=action;
    act.disabled=!built?(!point||economy.revenue<watch.cost):!!next;
    set('ws-act',!built ? (!point?'先选自有田块':economy.revenue<watch.cost?'建厂资金不足':'在此建厂　−'+fmt(watch.cost)) :
      next ? (next===recipe?'已预约，条件满足即开机':'工位已有预约') : free?'立即投料　−'+fmt(cost):'预约下一批　·　'+recipe.nameZh);
    set('ws-hold',paused?'继续 P':'暂停 P');
    root.querySelectorAll('[data-run]').forEach(b=>b.setAttribute('aria-pressed',String(!paused && +b.dataset.run===economy.timeScale)));
    set('ws-note',armed?'开机暂停只在车间打开时有效，关窗后仍按预约自动投料。':'预约只做一批，不锁料。原料、工位和水电款齐备后自动开机，错过开航仍会执行。');
  }
  function update(){save();paint();}
  act.onclick=()=>{
    clock();
    const expected=act.dataset.action;
    paint();
    if(act.disabled || act.dataset.action!==expected)return;
    error='';
    if(expected==='build'){
      const result=startMill(site());
      if (!result.ok) error=result.reason==='rack'?'此分区已安装叶菜架，请另选田块。':result.reason==='grub'?'此地块有培养槽，请另选田块。':'无法建厂，请检查选址和营收。';
    } else bookProcess(recipe.id);
    update();
  };
  $('ws-spot').onclick=()=>{clock();armed=!!millWatch().mill?.next&&!armed;paint();};
  $('ws-drop').onclick=()=>{clock();dropProcess();armed=false;error='';update();};
  $('ws-reset').onclick=()=>{art?.reset();paint();};
  $('ws-hold').onclick=()=>{rate(null);paint();};
  root.querySelectorAll('[data-run]').forEach(b=>b.onclick=()=>{rate(+b.dataset.run);paint();});
  function close(){
    clock();
    root.close();
    save();
    refresh();
  }
  $('ws-close').onclick=close;
  root.oncancel=e=>{e.preventDefault();close();};
  function open(){
    if(root.open || $('forecast').open || $('freight').open)return;
    clock();
    const watch=millWatch();
    recipe=plannedLine(watch.mill?.next) || plannedLine(freightWatch().chosen?.recipe) || plannedLine(watch.mill?.job?.recipe) || (warehouse.some(l=>l.crop==='soy') ? pressLine : workshopLines[0]);
    error='';
    armed=false;seen=log.length;report='';
    root.showModal();
    if(!art){
      try{art=makeWorkshop($('ws-canvas'));}
      catch(e){console.warn('车间三维视图不可用',e);set('ws-orbit','三维视图暂不可用，投料单可正常使用。');}
    }
    paint();
  }
  return {open,close,paint,observe};
}
