import { COMPOST as c } from './compost.js';
import { STRAW } from './straw.js';
import { drumArt, trayArt, timingArt } from './compost-art.js';
const $=id=>document.getElementById(id);
const amount=n=>Number(n.toFixed(3))+' 份';

export function installCompost(act){
  const box=$('sh-bin'), tab=$('sh-reclaim');
  const start=$('rc-start'),take=$('rc-take');
  $('rc-mill').onclick=()=>act('workshop');
  $('rc-protein').onclick=()=>act('protein');
  $('rc-field').onclick=()=>act('fields');
  start.onclick=()=>act('start');
  take.onclick=()=>act('take');
  const pack=$('rc-pack'),bale=$('rc-bale');
  pack.onclick=()=>act('pack');
  bale.onclick=()=>act('straw');
  const hold=$('rc-hold'),qPeel=$('rc-queue-peel'),qStraw=$('rc-queue-straw'),rush=$('rc-rush'),unload=$('rc-unload');
  qPeel.onclick=()=>act('holdPeel');
  qStraw.onclick=()=>act('holdStraw');
  rush.onclick=()=>act('rush');
  unload.onclick=()=>act('drop');
  let trayKey='';
  function paintHold(b,day,running,stamp){
    const h=b.hopper;
    hold.hidden=!b.busy;
    if(hold.hidden)return;
    const key=[h?.source,!!b.rush,Math.floor(b.progress*500),b.canRush].join('/');
    if(key!==trayKey){
      $('rc-tray').innerHTML=trayArt(b);
      $('rc-lines').innerHTML=b.canRush?timingArt(b,day):'';
      trayKey=key;
    }
    hold.classList.toggle('wired',!!b.rush);
    const material=h?.source==='straw'?'麦秸 1 捆':'薯皮 '+c.peel+' 份';
    $('rc-reserve').textContent=h?'预装 · '+material:b.rush?'第二批 · 定时早取':'接料斗 · 可预装一批';
    $('rc-when').textContent=h?stamp(b.due)+' 自动接班':b.rush?'已投料，不能退料':
      b.funds<c.fee?'水电款不足':!b.queuePeel&&!b.queueStraw?'需 '+c.peel+' 份薯皮或 1 捆麦秸':'预扣水电 '+c.fee+'，接班前可全退';
    qPeel.hidden=qStraw.hidden=!!h||!!b.rush;
    qPeel.disabled=running||!b.queuePeel;
    qStraw.disabled=running||!b.queueStraw;
    unload.hidden=!h;
    unload.textContent='退料 +'+c.fee;
    rush.hidden=!b.canRush&&!b.rush;
    rush.textContent=b.rush?(h?'取消双早取':'改等整份'):'开启双早取';
    rush.setAttribute('aria-pressed',String(!!b.rush));
    take.textContent=h?'早取半份并接班':'早取半份并清仓';
    if(b.rush){
      return h?stamp(b.finish)+' 凑齐 1 份，早 2 日。'+(h.source==='straw'?
        '比等满一批并卖捆少留 '+(STRAW.pack+c.fee)+'，含水电 '+c.fee+'。':
        '多花 '+c.fee+' 水电，预装的薯皮不能再抵饲料。'):
        '首批半份已入库。第二批到时再取半份。改等整份会多等 '+(c.full-c.first)+' 日，可多得半份。';
    }
    if(h){
      const text='等满两批到 '+stamp(b.finish)+' 共 2 份。';
      return text+(b.early?'现在早取，立即换料，首批只出半份。':
        '首批满 8 日前可开双早取，两次各取半份，早 2 日凑齐 1 份。');
    }
  }
  let cache='';
  function paint(b,day,running,stamp){
    tab.classList.toggle('loaded',b.early);
    tab.textContent='回肥仓'+(b.rush?' · 双早取':b.early?' · 可取':b.hopper?' · 已预装':b.busy?' · 处理中':b.straw?' · 麦秸 '+b.straw:b.canStart?' · 有料':'');
    if(box.hidden)return;
    const {busy,early,stock,fert,last}=b;
    const remaining=Math.max(0,b.due-day);
    const straw=b.source==='straw';
    const key=[b.source,b.straw,b.start,Math.floor(b.progress*1000),early,stock,last?.at,last?.qty].join('/');
    if(cache!==key){
      cache=key;
      $('rc-art').innerHTML=drumArt(b);
    }
    $('rc-name').textContent=(straw?'麦秸':busy?'薯皮':'有机余料')+'回肥　/　'+(busy?(early?'可早取':'处理中'):'空仓');
    $('rc-date').textContent=busy?'投料 '+stamp(b.start):'站内回流　·　单批';
    $('rc-straw').hidden=!b.straw;
    $('rc-stack').textContent='麦秸库存  '+b.straw+' 捆';
    $('rc-value').textContent='每次 1 捆 · 满期缺肥时净省 '+(c.yield*b.price-c.fee);
    pack.textContent='卖给包装点 +'+STRAW.pack;
    bale.textContent=busy?'回肥仓已占用':b.funds<c.fee?'水电款不足':'麦秸回肥 −'+c.fee;
    $('rc-peel').textContent=amount(stock);
    $('rc-fert').textContent=amount(fert);
    $('rc-state').textContent=busy?'还需 '+(Math.max(1,Math.ceil(remaining*10-1e-8))/10)+' 日入库':last?'上批 +'+amount(last.qty):'水电 '+c.fee+' / 批';
    const benefit=q=>'抵购 '+Math.round(q*b.price);
    $('rc-first-title').textContent=b.rush?'定时早取　0.5 份':'提前出仓　0.5 份';
    $('rc-full-title').textContent=b.rush?'改等整份　1 份':'自动入库　1 份';
    $('rc-half').textContent=(busy?(early?'现在':stamp(b.first)):'满 '+c.first+' 日')+' · '+benefit(c.half);
    $('rc-all').textContent=(busy?stamp(b.full):'满 '+c.full+' 日')+' · '+benefit(c.yield);
    let text;
    if(busy)text=early?'早取就清仓，余下半份不再发放。想等整份，点「快进到交接」。扣除水电，缺肥时分别净省 '+(b.price*c.half-c.fee)+' 或 '+(b.price*c.yield-c.fee)+'。':
      '已用 '+(straw?'1 捆麦秸':amount(c.peel)+'薯皮')+'和 '+c.fee+' 水电。快进到交接会在早取日暂停。入库后可用于新排种。';
    else if(b.straw) text='卖给包装点立即回款。用麦秸回肥可保留薯皮给培育层，早取净省 '+(c.half*b.price-c.fee)+'，等满净省 '+(c.yield*b.price-c.fee)+'。按下季确实缺肥估算，投入后不可撤回。';
    else if(stock<c.peel) text=(last?'肥料已入库，既有排种不追溯退费。':'拉斯提卡分离制粉，每批留下 '+amount(c.peel)+'薯皮。')+
      '再备 '+amount(c.peel-stock)+'薯皮可投料。肥料按实际缺口抵采购。';
    else text='这批薯皮也能抵 '+amount(b.offset)+'饲料。投料即扣水电 '+c.fee+'，不能撤回。抵购金额按缺肥时估算。';
    $('rc-note').textContent=text;
    start.hidden=busy;
    start.textContent=stock<c.peel?'待料 · '+c.peel+' 份':b.funds<c.fee?'水电款不足':'投入 '+amount(c.peel)+'薯皮';
    take.hidden=!early;
    for(const btn of box.querySelectorAll('button'))btn.disabled=running;
    pack.disabled=running || !b.straw;
    bale.disabled=running || !b.canStraw;
    start.disabled=running||!b.canStart;
    take.disabled=running||!early;
    const note=paintHold(b,day,running,stamp);
    if(note)$('rc-note').textContent=note;
  }
  return {paint};
}
