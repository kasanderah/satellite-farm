import { COMPOST as c } from './compost.js';
import { STRAW } from './straw.js';
import { drumArt } from './compost-art.js';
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
  let cache='';
  function paint(b,day,running,stamp){
    tab.classList.toggle('loaded',b.early);
    tab.textContent='回肥仓'+(b.early?' · 可取':b.busy?' · 处理中':b.straw?' · 麦秸 '+b.straw:b.canStart?' · 有料':'');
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
    $('rc-straw').hidden=!b.straw && !straw;
    $('rc-stack').textContent='麦秸库存  '+b.straw+' 捆';
    $('rc-value').textContent='每次 1 捆 · 满期缺肥时净省 '+(c.yield*b.price-c.fee);
    pack.textContent='卖给包装点 +'+STRAW.pack;
    bale.textContent=busy?'回肥仓已占用':b.funds<c.fee?'水电款不足':'麦秸回肥 −'+c.fee;
    $('rc-peel').textContent=amount(stock);
    $('rc-fert').textContent=amount(fert);
    $('rc-state').textContent=busy?'还需 '+(Math.max(1,Math.ceil(remaining*10-1e-8))/10)+' 日入库':last?'上批 +'+amount(last.qty):'水电 '+c.fee+' / 批';
    const benefit=q=>'抵购 '+Math.round(q*b.price);
    $('rc-half').textContent=(busy?(early?'现在':stamp(b.first)):'满 '+c.first+' 日')+' · '+benefit(c.half);
    $('rc-all').textContent=(busy?stamp(b.due):'满 '+c.full+' 日')+' · '+benefit(c.yield);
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
  }
  return {paint};
}
