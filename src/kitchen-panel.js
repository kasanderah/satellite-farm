import { mealQuote, mealWatch, cancelMeal, orderMeal, worldDay, rackWatch } from './_shared.js';
import { KITCHEN, menu, menus } from './kitchen.js';
import { kitchenArt } from './kitchen-art.js';
const $=id=>document.getElementById(id);
const set=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s;};
const cash=n=>Math.round(n).toLocaleString('en-US');
const qty=n=>Number(n.toFixed(3));
const time=d=>'第 '+Number(d.toFixed(2))+' 日';
const signed=n=>(n>0?'+':n<0?'−':'')+cash(Math.abs(n));
const missing=q=>{
  const a=[];
  if(q.veg.missing)a.push('鲜叶菜 '+qty(q.veg.missing)+' L');
  if(q.dressing.missing)a.push('豆油 '+qty(q.dressing.missing)+' kg');
  if(q.poor)a.push('服务费');
  return a.join('、');
};
function outlook(q){
  if(q.job)return '食堂已经领料，装箱完成后自动签收。';
  if(q.phase==='closed')return (q.last?.cycle>=q.cycle && !q.last.expired?'本班已签收。':'本班停止收单。')+time(q.next)+' 可再接单。';
  if(q.eta!==null)return q.eta<=worldDay+1e-9?'原料齐全，可立即领料。':time(q.eta)+' 预计齐料，'+time(q.eta+KITCHEN.days)+' 签收。';
  if(q.poor)return '余额不足，先准备服务费。';
  if(q.material!=null)return '预计齐料时已过本班截止，请等下一班。';
  if(q.joined!=null)return '等豆油。可在 K 加工车间安排榨油。';
  if(q.steps.some(s=>s.liters>0)&&rackWatch().rows.filter(t=>t.due!==null).length===2)
    return '两盘采收相隔太久。回叶菜架调灯，让两批在 4 日内收齐。';
  return '需要 96 L 新鲜叶菜。试试同时给两层上苗并均分照明。';
}
function note(q){
  if(q.job)return '已领料，不能撤回。点「看装箱」推进半日。';
  if(q.order)return '已预约，等料期间可以撤销。原料齐全后自动扣料和服务费。';
  if(q.locked)return '下一班开放后可再次预约，每班仅接一单。';
  return '预约不锁库存。按在架叶菜和正在加工的豆油试排。';
}
function timeline(q){
  const job=q.job,receipt=q.last;
  if(job||receipt?.cycle===q.cycle&&q.phase==='closed'&&!receipt.expired){
    const order=job||receipt;
    return order.picks.map(p=>'#'+p.id+' '+(p.crop==='greens'?(p.tray===0?'上层':'下层')+' '+qty(p.qty)+' L':'豆油 '+qty(p.qty)+' kg')).join('　/　');
  }
  if(q.steps.length===1)return '当前在仓 · 超期叶菜 '+qty(q.stale)+' L 不参与，可直售。';
  return q.steps.slice(1).map(s=>time(s.day)+'　'+qty(s.liters)+' L'+(q.line.oil?' · '+qty(s.kg)+' kg':'')).join('　/　');
}
export function setupKitchen({change,blocked}){
  let chosen=menus[0].id,confirm=false,active=false,artStamp='';
  const keys=[...document.querySelectorAll('#kt-menus button')];
  const action=$('kt-order');
  function toggle(on){
    if(blocked())return;
    active=!!on;
    const b=mealWatch();
    chosen=(b.job||b.order||(b.last?.cycle===b.cycle&&b.last))?.id||menus[0].id;
    confirm=false;
    $('rack').scrollTop=0;
    change(null,'');
  }
  $('kt-page').onclick=()=>toggle(!active);
  for(const k of keys)k.onclick=()=>{chosen=k.dataset.menu;confirm=false;change(null,'');};
  action.onclick=()=>{
    if(blocked()||action.disabled)return;
    const b=mealQuote(chosen);
    if(b.order){confirm=false;change(cancelMeal,'已撤销，本次未扣料和服务费。');return;}
    if(b.locked)return;
    if(!confirm){confirm=true;change(null,'确认后，食堂将在齐料时自动投产。');return;}
    confirm=false;
    change(()=>orderMeal(chosen),b.eta===worldDay?'食堂已领料，服务费 −'+cash(b.line.fee):'已预约'+b.line.name+'，原料齐全时自动投产。');
  };
  function paint(){
    const b=mealWatch(),busy=blocked();
    const upcoming=!!(b.order||b.job);
    const page=$('kt-page');
    page.disabled=busy;
    set('kt-page',active?'‹　叶菜架':b.job?'配餐装箱中　›':b.order?'配餐等料　›':'食堂配餐　›');
    page.setAttribute('aria-pressed',String(active));
    $('lr-body').hidden=active;$('kt-body').hidden=!active;
    set('lr-title',active?'食堂　/　配餐委托':'培育层　/　双层叶菜架');
    if(!active){
      if(b.order||b.job)set('lr-estimate',b.job?'食堂装箱　·　'+time(b.job.at)+' 签收':'配餐预约　/　'+menu(b.order.id).name);
      if(b.order){
        const p=mealQuote(b.order.id);
        set('lr-rule',outlook(p)+' 上柜、直售会减少可用量，预约不锁料。');
      }
      return '';
    }
    set('lr-place','站内服务　/　每 '+KITCHEN.period+' 日一班');
    const showReceipt=!!b.last && b.last.cycle===b.cycle && !upcoming;
    if(showReceipt)chosen=b.last.id;
    const q=mealQuote(chosen),order=q.job||(showReceipt?q.last:null),line=q.line;
    const done=showReceipt&&!order.expired;
    const progress=done?1:q.job?Math.max(0,Math.min(1,(worldDay-q.job.start)/KITCHEN.days)):0;
    const boxes=Math.min(KITCHEN.boxes,Math.floor(progress*KITCHEN.boxes+1e-7));
    const liters=q.job?KITCHEN.liters*(1-progress):done?0:q.greens;
    const stamp=[line.id,boxes,qty(liters),!!q.job,done].join('/');
    if(stamp!==artStamp){
      artStamp=stamp;
      $('kt-machine').innerHTML=kitchenArt({oil:!!line.oil,inUse:!!q.job,done,progress,liters});
    }
    set('kt-name',line.name+'　/　'+(done?'食堂已签收':q.job?'装箱中':q.order?'待领料':q.locked?'本班结束':'方案预览'));
    set('kt-count',boxes+' / '+KITCHEN.boxes+' 箱');
    $('kt-fill').style.width=progress*100+'%';
    set('kt-stage',q.job?time(q.job.start)+' 领料　→　'+time(q.job.at)+' 签收':done?time(order.at)+' 签收到账 +'+cash(line.pay):'食堂接手鲜切、装箱和签收　·　不占加工车间和鲜菜柜');
    set('kt-cycle',q.locked&&!upcoming?'下次开单　'+time(q.next):time(q.end)+' 前开工');
    for(const k of keys){
      k.disabled=busy||q.locked;
      k.setAttribute('aria-pressed',String(line.id===k.dataset.menu));
    }
    set('kt-in',q.job||done?'领料凭据':'在仓可用');
    set('kt-stock',q.job||done?'领走 '+KITCHEN.liters+' L 叶菜'+(line.oil?' ＋ '+line.oil+' kg 豆油':''):
      '叶菜 '+qty(q.greens)+' / 96 L'+(line.oil?'　豆油 '+qty(q.oilKg)+' / 2 kg':''));
    set('kt-lots',timeline(q));
    set('kt-tip',outlook(q));
    set('kt-missing',q.job?'封箱后整单结款':done?'此单已结款':showReceipt?'未领料，无费用':missing(q)?'缺 '+missing(q):'齐料');
    set('kt-pay','+'+cash(line.pay));set('kt-fee','−'+cash(line.fee));
    set('kt-net',signed(line.pay-line.fee));
    set('kt-value',line.oil?'若豆油按牌价直售可得 1,080。扣掉这笔机会成本，拌装比清装多留 2,120。':'清装比两次寄售少收 1,400。两盘同时成熟时，比一批寄售一批直售多收 2,200。');
    set('kt-last',!b.last?'每班一单，可先预约。原料以开工时的库存为准。':b.last.expired?
      '上次未开工，未扣原料和服务费。':'最近签收　'+time(b.last.at)+'　'+menu(b.last.id).name+'　+'+cash(menu(b.last.id).pay));
    action.disabled=busy||q.locked&&!q.order;
    action.textContent=q.job?'装箱中　·　已扣费':q.order?'撤销预约　·　未扣费':q.locked?'本班已关闭':
      confirm?(q.eta===worldDay?'确认领料　−'+cash(line.fee):'确认预约　·　齐料自动开工'):q.eta===worldDay?'立即配餐　−'+cash(line.fee):'预约本班　·　'+line.name;
    $('lr-grow').disabled=q.phase!=='packing' && q.phase!=='closed';
    if(q.phase==='closed')set('lr-grow','等下一班　›');
    return note(q);
  }
  function skipDays(){
    const b=mealWatch();
    if(!active)return 3;
    return b.phase==='packing'?0.5:b.phase==='closed'?Math.max(0,b.next-worldDay):0;
  }
  return {paint,skipDays,get active(){return active;},reset(){confirm=false;},open(){
    const b=mealWatch();active=!!(b.job||b.order);
    chosen=(b.job||b.order)?.id||menus[0].id;confirm=false;
  }};
}
