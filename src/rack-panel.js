import { rackWatch, rackSpot, sowRack, installRack, powerRack, worldDay, economy, freshWatch, sendFresh, warehouse } from './_shared.js';
import { TRAY, fee, trayName, shelfPlan } from './rack.js';
import { FRESH, freshName } from './fresh.js';
import { setupKitchen } from './kitchen-panel.js';
import { makeRack } from './rack-art.js';
const $=id=>document.getElementById(id);
const fmt=n=>Math.round(n).toLocaleString('en-US');
const dec=n=>Number(n.toFixed(2));
const date=n=>dec(n)+' 日';
const day=n=>'第 '+date(n);
const remaining=n=>Number((Math.ceil(Math.max(0,n-worldDay)*10-1e-8)/10).toFixed(1))+' 日';
const set=(id,text)=>{$(id).textContent=text;};
function diagram(rows,plan,free){
  const width=Math.max(255,$('lr-plan').clientWidth);
  const x=d=>46+Math.max(0,d-worldDay)*(width-56)/36;
  const grid=Array.from({length:7},(_,i)=>{
    const x0=x(worldDay+i*6);
    return '<path d="M'+x0+' 19v65" stroke="#3c5359" stroke-dasharray="2 4"/><text x="'+x0+'" y="13" text-anchor="middle">'+(i?'+'+i*6:'现在')+'</text>';
  }).join('');
  let bars='';
  for(const t of rows){
    const y=t.i*31+37;
    const b=plan.batches.find(p=>p.i===t.i);
    const rect=(start,end,fill,h)=>'<rect x="'+x(start)+'" y="'+(y-h/2)+'" width="'+Math.max(1,x(end)-x(start))+'" height="'+h+'" fill="'+fill+'"/>';
    bars+='<text x="0" y="'+(y+4)+'">'+trayName(t.i)+'</text>'+rect(worldDay,worldDay+36,'#2a3f47',4);
    if(free>worldDay)bars+=rect(worldDay,free,'#647782',4);
    if(!b)continue;
    bars+=rect(b.day,b.limit,'#edb778',11);
    if(b.start!==null)bars+=rect(b.start,b.start+FRESH.days,'#87d6bc',6);
    bars+='<circle cx="'+x(b.day)+'" cy="'+y+'" r="4" stroke="#15252c" fill="#f9ce92"/>';
  }
  return '<svg viewBox="0 0 '+width+' 87" fill="#b5cac9" font-size="12" role="img" aria-label="两层菜采收、上柜时间">'+grid+bars+'</svg>';
}
export function installLeafPanel({clock,refresh,save,advance,address,store}){
  const panel=$('rack'),modes=[...panel.querySelectorAll('[data-power]')];
  let scene,run,report='',next=0,rows;
  const kitchen=setupKitchen({change,blocked:()=>!!run});
  const buttons=[0,1].map(i=>{
    const row=document.createElement('article');
    row.innerHTML='<div><div class="lr-row"><span>'+trayName(i)+'</span><em></em></div><i><u></u></i></div><button id="lr-sow'+i+'">上苗　−1,650</button><strong></strong>';
    $('lr-rows').append(row);
    const button=row.querySelector('button');
    button.onclick=()=>change(()=>sowRack(i),trayName(i)+'已上苗　−'+fmt(fee)+'　·　收成自动入仓');
    return {button,label:row.querySelector('em'),bar:row.querySelector('u'),date:row.querySelector('strong')};
  });
  function paint(){
    const b=rackWatch(), spot=rackSpot(), live=!!b.site, f=freshWatch(), money=economy.revenue;
    rows=live?b.rows:[0,1].map(i=>({i,due:worldDay+TRAY.days*(i+1),progress:i ? .23 : .97,power:i?0:1}));
    const free=Math.max(worldDay,f.due??0);
    const plan=shelfPlan(rows,free);
    const n=plan.batches.length;
    set('lr-place',spot?(live?'已安装　':'候选区　')+address(spot):'无空闲分区');
    set('lr-time',day(worldDay)+'　'+(run?'推进中':'已停表'));
    set('lr-cash','余额  '+fmt(money));
    set('lr-live',!live?'安装预览　/　先照上层示例':!n?'空架　/　待上苗':b.mode==='split'&&n===2?'两层均分　/　50% ＋ 50%':trayName(rows.find(t=>t.power)?.i??0)+'照明　/　100%');
    $('lr-install').hidden=live;
    $('lr-trays').hidden=$('lr-power').hidden=!live;
    $('lr-build').disabled=live||!spot||money<TRAY.cost||!!run;
    set('lr-load',n+' / 2 层在架');
    for(const el of modes){
      el.disabled=!!run||b.locked;
      el.setAttribute('aria-pressed',String(el.dataset.power===b.mode));
    }
    for(const t of b.rows){
      const c=buttons[t.i], planted=t.due!==null;
      c.button.hidden=planted;c.date.hidden=!planted;
      c.button.disabled=!!run||b.locked||money<fee;
      c.label.textContent=!planted?'空盘':(t.power?'供电 '+100*t.power+'%':'等灯')+'　·　长成 '+Math.min(99,Math.floor(t.progress*100+1e-8))+'%';
      c.bar.style.width=t.progress*100+'%';
      c.date.textContent=planted?date(t.due)+'收':'';
    }
    set('lr-estimate',n?(live?'预计':'示例')+'可上柜 '+plan.count+' / '+n+' 批　加价 +'+fmt(plan.extra):'单盘上柜可收 6,300');
    if(!kitchen.active){$('lr-body').hidden=false;$('lr-plan').innerHTML=diagram(rows,plan,free);}
    set('lr-rule',n?'橙色为上柜窗口，青色为寄售期。只试排在架鲜菜，按最早可上柜时间估算，需手动上柜。':'两盘共用一柜。想让两批都赶上，采收时间要相隔超过 8 日。');
    const option=f.options.find(o=>o.crop==='greens');
    const stock=warehouse.filter(l=>l.crop==='greens').reduce((sum,l)=>sum+l.liters,0);
    set('lr-available',f.run?freshName(f.run.crop)+'占柜 · '+date(f.due)+'到账 +'+fmt(f.run.pay):f.back?'等待时钟恢复':'空闲　·　一柜一批');
    const ready=!!option && f.ready;
    let line='叶菜在仓 '+dec(stock)+' L';
    if(option){
      line+='　·　'+dec(option.qty)+' L 剩 '+remaining(option.closes);
      if(f.run)line+=free>=option.closes-1e-9?'，赶不上腾柜':'，能等到腾柜';
    }else if(stock)line+='　·　已过上柜期，可去仓库直售';
    else if(f.last)line+='　·　上批已收 '+fmt(f.last.pay);
    else line+='　·　单盘寄售可收 6,300';
    set('lr-inventory',line);
    const sell=$('lr-consign');
    sell.disabled=!ready||!!run;sell.dataset.lot=option?.id??'';
    sell.textContent=ready?'叶菜上柜　+'+fmt(option.pay):f.run?'寄售中':'等待新菜';
    $('lr-store').disabled=!!run;
    $('lr-next').hidden=$('lr-grow').hidden=!!run;
    $('lr-grow').disabled=!live||!n;
    $('lr-stop').hidden=!run;
    set('lr-grow',kitchen.active?'看装箱　+0.5 日':'看长势　+3 日');
    const hint=kitchen.paint();
    set('lr-msg',run?'全站推进中，遇到交接会停下。':b.locked?'请等待游戏时钟恢复':report||hint||(!live?'装架后，可在这里推进全站生产。':n?'快进会实际生产并存档。':'空盘可以上苗。'));
    if(!kitchen.active)scene?.draw(rows);
  }
  function change(action,text){
    if(run)return;
    if(!action){report=text;paint();return;}
    const ok=action();
    report=ok?text:'状态已变化，请核对分区、余额和批次。';
    if(ok)save();
    paint();
  }
  $('lr-build').onclick=()=>change(installRack,'已安装叶菜架　−6,500　·　可分别上苗');
  for(const el of modes)el.onclick=()=>change(()=>powerRack(el.dataset.power),'已选择'+el.textContent+'　·　收完自动转供另一层');
  $('lr-consign').onclick=()=>change(()=>sendFresh(Number($('lr-consign').dataset.lot)),'叶菜已上柜　·　12 日后自动结款');
  $('lr-store').onclick=()=>{if(!run){close();store();}};
  function inspect(level){
    scene?.reset(level);
    for(const [i,k] of ['top','bottom','reset'].entries())$('lr-'+k).setAttribute('aria-pressed',String(i===(level??2)));
  }
  $('lr-reset').onclick=()=>inspect(null);
  $('lr-top').onclick=()=>inspect(0);
  $('lr-bottom').onclick=()=>inspect(1);
  function finish(reason){run=null;report=reason;paint();save();}
  function start(days){
    if(run||!(days>0))return;
    kitchen.reset();run=advance(days);next=0;paint();
  }
  $('lr-grow').onclick=()=>start(kitchen.skipDays());
  $('lr-next').onclick=()=>start(Infinity);
  $('lr-stop').onclick=()=>finish('已停止，全站进度已保存。');
  function frame(now){
    if(!run){if(!kitchen.active)scene?.draw(rows);return;}
    const limit=performance.now()+10;
    for(let i=0;i<24;i++){
      const result=run();
      if(result){finish(kitchen.active&&result==='已推进到观察日'?'已推进至'+day(worldDay):result);return;}
      if(performance.now()>=limit)break;
    }
    if(now>=next){paint();next=now+80;}
  }
  function open(){
    if(document.querySelector('dialog[open]'))return;
    clock();report='';kitchen.open();panel.showModal();panel.scrollTop=0;
    if(!scene)try{scene=makeRack($('lr-canvas'));}
    catch(e){console.warn('叶菜架三维视图不可用',e);set('lr-caption','三维视图不可用，仍可使用灯控和试排功能');}
    inspect(null);paint();
  }
  function close(){
    if(run)finish('已停止');
    clock();panel.close();refresh();
  }
  $('lr-exit').onclick=close;
  panel.oncancel=e=>{e.preventDefault();close();};
  window.addEventListener('resize',()=>{if(panel.open)paint();});
  return {open,frame,close};
}
