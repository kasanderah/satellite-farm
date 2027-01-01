import { mealStock } from './mill.js';
import { warehouse, claimMeal, CULTURES, L, PLOT, worldDay, paused, economy, tanks, tankSite, millWatch, stores, buyItem,
  cultureWatch, cultureFeedPlan, startCulture, harvestCulture, cultureDuty, assignDuty, freightWatch } from './_shared.js';
import { productById } from './products.js';
import { FREIGHT_DAYS } from './freight.js';
import { rackDiagram } from './culture-art.js';
import { deckGrid, suggestCell, sameCell, harvestWindow } from './culture.js';

const $=id=>document.getElementById(id);
const fmt=n=>Math.round(n).toLocaleString('en-US');
const qty=n=>String(+n.toFixed(3));
const no=i=>String(i+1).padStart(2,'0');
const slot=i=>no(i)+' 号槽';
const txt=(el,text)=>{ if(el.textContent!==text)el.textContent=text; };
const set=(id,text)=>txt($(id),text);
const span=n=>(Math.ceil(Math.max(0,n-1e-9)*10)/10).toFixed(1);
const feedPrice=productById('feed').buyPrice;
const hub={bi:L.HUBX,bj:L.HUBZ};
const at=c=>c?'S-'+String(c.bi).padStart(2,'0')+String(c.bj).padStart(2,'0'):'无空位';

export function installProtein({clock,save,refresh,rate,visit}) {
  const panel=$('protein'), act=$('pb-go');
  let selected=0, choice=CULTURES[0], site=null, next=0, note='',previous=null;
  const select=id=>{selected=id;site=null;note='';paint();};
  const rows=tanks.map(({id})=>{
    const rack=document.createElement('button');
    rack.dataset.rack=id;
    rack.innerHTML='<div class="pb-head"><b>'+no(id)+'</b><strong></strong><small></small></div>'+rackDiagram(no(id))+
      '<div class="pb-foot"><span></span><small></small></div>';
    $('pb-racks').appendChild(rack);
    const bar=document.createElement('button');
    bar.innerHTML='<b>'+no(id)+'</b><span><i></i></span><em></em>';
    $('pb-chart').appendChild(bar);
    rack.onclick=bar.onclick=()=>select(id);
    return {id,rack,bar,lamps:[...rack.querySelectorAll('.pb-lamp')]};
  });
  const buttons=CULTURES.map(spec=>{
    const b=document.createElement('button');
    const p=productById(spec.id);
    b.dataset.species=spec.id;
    b.innerHTML='<b>'+spec.name+'　'+spec.days+' 日</b><small>'+p.lotKg+' kg　·　直售 '+fmt(p.sellPrice)+'</small>';
    b.onclick=()=>{choice=spec;note='';paint();};
    $('pb-pick').appendChild(b);
    return {spec,b};
  });
  const cells=deckGrid(PLOT,hub,null,[]).map(cell=>{
    const b=document.createElement('button');
    b.dataset.cell=at(cell);
    b.onclick=()=>{
      const target=tanks.find(t=>t.species && sameCell(tankSite(t),cell));
      if(target)return select(target.id);
      if(!tanks[selected].species){site=cell;note='';paint();}
    };
    $('pb-map').appendChild(b);
    return b;
  });
  function paint(now=0) {
    if(!panel.open || now && now<next)return;
    next=now+130;
    const d=cultureDuty(), board=freightWatch(), mill=millWatch().mill;
    const watched=tanks.map((t,id)=>{
      const w=cultureWatch(t);
      const time=w?harvestWindow(t.startedAt,w.days,worldDay,board.due):null;
      const {rack,bar,lamps}=rows[id];
      const guarded=d.slot===id, loc=w?tankSite(t):null;
      const active=id===selected;
      rack.classList.toggle('pb-off',!w);
      rack.classList.toggle('pb-guard',guarded);
      rack.classList.toggle('pb-ripe',!!w?.ready);
      rack.dataset.kind=w?.id||'empty';
      rack.setAttribute('aria-pressed',String(active));
      txt(rack.querySelector('strong'),w?.name||'空槽');
      txt(rack.querySelector('.pb-head small'),guarded?'机械臂值守':w?(w.ready?'可收获':'手动'):'可开槽');
      txt(rack.querySelector('.pb-foot span'),w?(w.ready?'已成熟':'剩 '+span(time.left)+' 日'):'选择分区');
      txt(rack.querySelector('.pb-foot small'),loc?at(loc):'—');
      lamps.forEach((e,i)=>e.classList.toggle('on',!!time && (w.ready || time.percent>=(i+1)*10)));
      bar.classList.toggle('selected',active);
      bar.querySelector('i').style.width=(time?Math.min(100,time.left/FREIGHT_DAYS*100):0)+'%';
      txt(bar.querySelector('em'),w?(w.ready?'待收':'+'+span(time.left)+' 日'):'—');
      bar.title=slot(id)+(w?' · '+w.name+' · 第 '+qty(time.finish)+' 日成熟':' · 空闲');
      return {id,w,site:loc,time};
    });
    const item=watched[selected], w=item.w;
    const grid=deckGrid(PLOT,hub,mill,watched);
    site=w?item.site:suggestCell(grid,site);
    grid.forEach((c,i)=>{
      const b=cells[i];
      b.dataset.use=c.use;
      b.dataset.picked=String(sameCell(c,site));
      b.disabled=c.use!=='tank' && (c.use!=='free' || !!w);
      b.title=at(c)+' · '+(c.use==='tank'?slot(c.slot):c.use==='hub'?'中枢':c.use==='mill'?'加工厂':'空闲');
      b.setAttribute('aria-label',b.title);
      txt(b,c.use==='tank'?no(c.slot):c.use==='hub'?'◇':c.use==='mill'?'K':'');
    });
    set('pb-place',at(site));
    const spec=w||choice;
    const p=productById(spec.id), grub=spec.id==='grub';
    const input=cultureFeedPlan(spec.id);
    const enough=stores.feed+1e-9>=input.fromShop, paid=economy.revenue>=input.utility;
    const guarded=d.slot===selected;
    const timing=item.time||harvestWindow(worldDay,spec.days,worldDay,board.due);
    const request=board.chosen?.items.find(i=>i.crop==='grub');
    const forShip=grub && request?.missing>1e-8;
    for (const {spec:row,b} of buttons){
      b.setAttribute('aria-pressed',String(row.id===spec.id));
      b.disabled=!!w;
    }
    set('pb-selected',slot(selected)+'　/　'+(!w?'安排新批次':w.ready?'待收获':guarded?'自动收获':'手动收获'));
    set('pb-source',w?'开槽日 '+qty(tanks[selected].startedAt)+'　·　成熟日 '+qty(timing.finish):
      '需饲料 '+qty(input.fromShop)+' 份'+(input.peel?' ＋ 薯皮 '+qty(input.peel)+' 份':'')+'　·　水电 '+input.utility);
    set('pb-target',p.nameZh+' '+p.lotKg+' kg'+(grub?'　＋　虫粪沙 1 份可抵底肥':'　·　仅收蛋白商品'));
    act.disabled=!w&&(!site||!enough||!paid);
    act.dataset.action=!w?'start':w.ready?'take':guarded?'release':'assign';
    txt(act,!w?(!site?'没有空区':!enough?'饲料不足':!paid?'水电款不足':'在 '+at(site)+' 开槽'):
      w.ready?'收获入仓':guarded?'解除值守':d.slot===null?'交给机械臂':'从 '+no(d.slot)+' 号改派至此');
    $('pb-visit').hidden=!w;
    set('pb-help',!w?'可点分区图改址。每区最多一槽，避开中枢和工厂。':
      w.ready?'收获后释放分区。已接联供先装舱，余货进入仓库。':
      guarded?'机械臂到期收一次，离开此页仍生效。收完后不再自动开槽。':
      (d.slot==null?'成熟后可以手动收获，也可指派机械臂自动收这一批。':'改派后，原来的槽需手动收获。'));
    set('pb-day','第 '+Math.floor(worldDay)+' 日　'+(paused?'已暂停':economy.timeScale+'×'));
    set('pb-time','距开航 '+span(board.remaining)+' 日');
    $('pb-chart').style.setProperty('--deadline',Math.min(100,board.remaining/FREIGHT_DAYS*100)+'%');
    const tip=forShip?(timing.early?(w?.ready?'现在可收获装舱':'预计赶得上，余量约 '+qty(timing.room)+' 日'):'赶不上本班，可留给下一班'):
      request ? (request.missing<=1e-8?'本班蛋白已装齐':'需蛴螬，黑水虻不能替代') :
      (grub?'蛴螬可供远航补给':'黑水虻可直接出售');
    set('pb-freight','虚线为第 '+board.due+' 日开航 · '+tip);
    $('pb-freight').classList.toggle('late',!!forShip&&!timing.early);
    set('pb-duty',d.slot!=null?'机械臂值守 '+slot(d.slot)+'　·　到期自动收获一次':
      d.last?'上次代收　第 '+qty(d.last.day)+' 日　'+slot(d.last.slot)+' '+productById(d.last.species).nameZh:
      '机械臂空闲。四槽共用一个值守名额，未指派的槽需手动收获。');
    set('pb-inventory','饲料 '+qty(stores.feed)+' 份　　薯皮 '+qty(stores.peel)+' 份　　虫粪沙 '+stores.frass+' 份　　营收 '+fmt(economy.revenue));
    const meal=mealStock(warehouse);
    $('pb-meal').hidden=!(meal.qty>0);
    set('pb-meal','豆粕 '+qty(meal.total)+' 份　→　转饲料 '+qty(meal.qty)+' 份');
    $('pb-meal').title='调入后不可转售。放弃牌价 '+fmt(meal.input.value)+'，可少买 '+fmt(meal.qty*feedPrice)+' 的饲料';
    set('pb-buy','买 1 份饲料　−'+fmt(feedPrice));
    $('pb-buy').disabled=economy.revenue<feedPrice;
    set('pb-pause',paused?'继续 P':'暂停 P');
    panel.querySelectorAll('[data-pb-rate]').forEach(b=>b.setAttribute('aria-pressed',String(!paused&&+b.dataset.pbRate===economy.timeScale)));
    if(previous!==null && d.slot==null && d.last?.slot===previous)
      note=slot(previous)+' 已自动收获，机械臂空闲。';
    previous=d.slot;
    set('pb-message',note||'培育层按世界日运行。按 P 暂停，开槽时一次扣料。');
  }
  function finish(text){note=text;save();paint();}
  act.onclick=()=>{
    const action=act.dataset.action;
    clock();paint();
    if(action!==act.dataset.action||act.disabled)return;
    const name=slot(selected);
    if(action==='start'){
      const ok=startCulture(selected,choice.id,site);
      finish(ok.ok?name+' 已开槽，当前为手动收获。':'开槽未完成，请核对分区和饲料。');
    }else if(action==='take'){
      const result=harvestCulture(selected);
      if(result.ok)finish(name+' 已收获 '+result.lot.name+'，分区已释放。');
    }else if(assignDuty(action==='assign'?selected:null)){
      previous=null;
      finish(name+(action==='assign'?' 已交给机械臂。':' 已改回手动收获。'));
    }
  };
  $('pb-meal').onclick=()=>{
    clock();
    const n=claimMeal();
    finish(n?'已从仓库调入 '+qty(n)+' 份豆粕作饲料，无需另购。':'仓中已无豆粕。');
  };
  $('pb-buy').onclick=()=>{clock();const r=buyItem('feed',1);finish(r.ok?'已购入饲料 1 份。':'营收不足。');};
  $('pb-pause').onclick=()=>{rate(null);paint();};
  panel.querySelectorAll('[data-pb-rate]').forEach(b=>b.onclick=()=>{rate(+b.dataset.pbRate);paint();});
  function close(){clock();panel.close();save();refresh();}
  $('pb-close').onclick=close;
  panel.oncancel=e=>{e.preventDefault();close();};
  $('pb-visit').onclick=()=>{
    clock();
    const target=tanks[selected];
    if(!target.species){paint();return;}
    close();visit(target);
  };
  function open(id){
    if(panel.open||document.querySelector('dialog[open]'))return;
    clock();choice=CULTURES[0];note='';site=null;
    previous=cultureDuty().slot;
    selected=tanks[id]?.id ?? tanks.find(t=>cultureWatch(t)?.ready)?.id ?? previous ?? tanks.find(t=>t.species)?.id ?? 0;
    panel.showModal();paint();
  }
  return {open,close,paint};
}
