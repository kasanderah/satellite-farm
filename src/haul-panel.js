import { installSplit } from './split-panel.js';
import { haulSupply, haulNeeds } from './_shared.js';
import {HAUL,haulCrops,haulSlots} from './haul.js';
import {trailerArt} from './haul-art.js';
import {productById} from './products.js';
import { freshUntil, chilled } from './fresh.js';
import { coldPanel } from './cold-panel.js';
const $=id=>document.getElementById(id);
const num=n=>n.toLocaleString('en-US');
const name=id=>id==='all'?'不限品种':productById(id).nameZh;
const day=n=>{
  const minutes=Math.floor(n*1440+1e-6);
  return Math.floor(minutes/1440)+' 日 '+[Math.floor(minutes/60)%24,minutes%60].map(i=>String(i).padStart(2,'0')).join(':');
};
const phase={idle:'空车待命',wait:'驻田等货',load:'停车侧卸',choose:'装载完成',store:'正在回仓',hub:'运往中枢'};

export function installHaul(act){
  const split=installSplit(act,day);
  const cold=coldPanel($('ht-cold'),i=>act('chill',i));
  $('ht-split').addEventListener('click',cold.reset);
  const box=$('sh-haul'),tab=$('sh-truck');
  let selected='all',current,now,busy;
  const filter=$('ht-filters');
  for(const id of ['all',...haulCrops]){
    const btn=document.createElement('button');
    btn.type='button';
    btn.textContent=name(id);
    btn.dataset.haul=id;
    btn.onclick=()=>{selected=id;paint(current,now,busy);};
    filter.append(btn);
  }
  $('ht-assign').onclick=()=>act('assign',current.filter?null:selected);
  $('ht-store').onclick=()=>act('send','store');
  $('ht-hub').onclick=()=>act('send','hub');
  function paint(b,t,running){
    current=b;now=t;busy=running;
    tab.textContent='田边挂车'+(b.ready?' · 待发':b.filter?' · '+b.bins.length+'/2':'');
    tab.classList.toggle('loaded',b.ready);
    if(box.hidden){cold.reset();return;}
    const loaded=b.bins.length>0;
    const delta=b.pay-b.base;
    const last=b.last;
    const title=b.trip?.split?'分送　/　驶向仓库':b.trip?.via?'分送　/　驶向中枢':b.filter?name(b.filter)+'　/　'+phase[b.phase]:phase.idle;
    $('ht-title').textContent=title;
    $('ht-time').textContent=b.trip?day(b.due)+' 签收':b.phase==='load'?day(b.due)+' 卸完':
      b.ready?day(b.close)+' 自动回仓':'单趟调度';
    $('ht-art').innerHTML=trailerArt(b,t);
    $('ht-empty').hidden=loaded;
    const guide=b.ready?haulNeeds(b):{notes:[],needs:[]};
    split(b,t,running,guide);
    cold.paint(b,t,running||$('ht-order').hidden);
    if(!loaded){
      for(const btn of filter.children){
        btn.disabled=running || !!b.filter;
        btn.setAttribute('aria-pressed',String(btn.dataset.haul===(b.filter||selected)));
      }
      const assign=$('ht-assign');
      assign.disabled=running;
      assign.textContent=b.filter?'撤回空车':'派车接货　→';
      $('ht-receipt').textContent=last?day(last.at)+'　'+(last.to==='hub'?(last.via?'送仓 '+last.via.liters+' L · ':'')+'中枢签收 '+last.liters+' L　+'+num(last.pay):
        (last.auto?'超时回仓':'仓库签收')+' '+last.liters+' L'):'每趟最多两批，送中枢按牌价加 20%，每车扣 '+num(HAUL.fee)+'。';
      return;
    }
    for(let i=0;i<2;i++){
      const l=haulSlots(b)[i];
      $('ht-bin'+i).textContent='0'+(i+1)+'　'+(l?(chilled(l)?'冷链':'')+name(l.crop)+'　'+l.liters+' L · '+num(l.listPrice):b.trip?'未装载':'空厢 · 可等下一批');
    }
    $('ht-base').textContent='牌价合计 '+num(b.base)+'　/　中枢加 20%　− 运费 '+num(HAUL.fee);
    const margin=$('ht-diff');
    margin.textContent=delta===0?'与直售持平':(b.trip?.via?'余货比直售':'整车比直售')+(delta>0?'多 ':'少 ')+num(Math.abs(delta));
    margin.classList.toggle('low',delta<0);
    $('ht-store').textContent='送回仓库 · '+HAUL.store+' 日';
    $('ht-hub').textContent='中枢出售 · '+HAUL.hub+' 日　'+num(b.pay);
    $('ht-store').disabled=$('ht-hub').disabled=running||!b.ready;
    $('ht-actions').hidden=!!b.trip;
    const cabbage=b.bins.filter(l=>l.crop==='cabbage').sort((a,b)=>freshUntil(a)-freshUntil(b))[0];
    const expires=cabbage && freshUntil(cabbage);
    const eta=b.trip?b.due:(b.ready?t:b.due)+HAUL.store;
    const offer=haulSupply(b);
    const alt=$('ht-alt');
    alt.hidden=!offer;
    if(offer)alt.textContent='按现有库存估算，送仓后手交鲜薯补给可收 '+num(offer.price)+'，比所用原料直售多 '+num(offer.gain)+'。';
    $('ht-actions').classList.toggle('favor-store',b.bins.some(chilled) || delta<0 || !!offer && offer.gain>delta);
    const note=$('ht-note');
    note.classList.toggle('low',!!cabbage && eta>=expires-1e-9 && b.phase!=='hub');
    note.textContent=b.trip?(b.phase==='hub'?'整车直售 · 签收后到账 '+num(b.pay)+'，不再入仓。':'整车回仓 · 签收后可供联供和车间领用。'):
      (b.phase==='load'?'侧卸期间无法发车。':b.bins.length===1?'快进可等第二批。':'两厢已满。')+'可整车送达，也可分送，先卸一部分再卖余货。';
    if(b.trip?.via)note.textContent='仓库已签收 '+b.trip.via.liters+' L。余货 '+b.liters+' L 在途，签收后到账 '+num(b.pay)+'。';
    if(b.ready && guide.notes.length && !offer)note.textContent='分送可先留料　'+guide.notes.join(' · ');
    if(cabbage && b.phase!=='hub')note.textContent+=' 甘蓝'+(eta>=expires-1e-9?'有到仓超期批次。':'最早截止 '+day(expires)+'。');
  }
  return {paint,reset:cold.reset};
}
