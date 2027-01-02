import { FRESH, COLD, freshName, chilled } from './fresh.js';
const fmt=n=>Math.round(n).toLocaleString('en-US');
const qty=n=>Number(n.toFixed(2));
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
// 每一只抽屉对应一排货签。灯带反映已过去的寄售时间，并非逐株销量。
function icon(){
  const rows=repeat(3,r=>`<g transform="translate(13 ${10+20*r})">
    <path d="M0 1h76v17H0z" fill="#13232b"/><path d="M2 15h72v3H2z" fill="#52706a"/>
    ${repeat(5,i=>`<g transform="translate(${9+i*14.4} 9) rotate(${(r*31+i*17)%46-23})">
    <path d="M-5 3Q-10-6-2-4Q1-10 4-4Q10-1 4 4Q0 8-5 3Z" fill="#4c8372" stroke="#8fb7a4" stroke-width=".6"/>
    <path d="M-3-3Q2-6 4-1Q5 4 0 4Q-5 4-3-3" fill="#96bf87" stroke="#bedca1" stroke-width=".6"/>
    <path d="M3-2Q-2-2-2 3M-4-2Q-4 4 1 4" fill="none" stroke="#447463" stroke-width=".8"/>
    </g>`)}
    </g>`);
  return `<svg viewBox="0 0 104 84" aria-hidden="true" stroke="#708a8b" fill="none"><path d="M7 3h88v71H7zM10 74v5h10v-5M82 74v5h10v-5M11 6h80" fill="#24343a"/>${rows}
    <path d="M96 9h5v56h-5z" fill="#101f23"/><rect id="fs-light" x="97" y="10" width="3" height="54" stroke="none" fill="#9eead7"/></svg>`;
}
export function freshPanel(){
  return `<section id="fresh" hidden>${icon()}<div><b id="fs-state"></b>
    <small id="fs-terms"></small><small id="fs-lots"></small></div>
    <div class="fs-action"><span id="fs-eta"></span><button type="button" class="sell" id="fs-send"></button><button type="button" class="sell" id="fs-other" hidden></button></div>
    <div class="fs-foot"><span id="fs-report"></span><button type="button" class="sell" id="fs-direct" hidden></button></div></section>`;
}
export function paintFresh(b,day){
  const $=id=>document.getElementById(id);
  const panel=$('fresh');
  if(!panel)return;
  panel.hidden=!(b.run||b.fresh||b.old||b.last);
  if(panel.hidden)return;
  const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};
  const days=n=>(Math.ceil(Math.max(0,n)*10)/10).toFixed(1)+' 日';
  const {run,last,ready,back}=b;
  panel.classList.toggle('busy',!!run);
  panel.classList.toggle('ready',ready);
  $('fs-light').setAttribute('height',run?54*Math.max(0,1-b.left/FRESH.days):ready?54:0);
  set('fs-state','鲜菜柜　/　'+(run?(chilled(run)?'冷链':'')+freshName(run.crop)+'寄售中 · '+qty(run.liters)+' L':ready?(b.options[0].cooled?'冷链':'')+freshName(b.crop)+'可上柜 · '+qty(b.qty)+' L':back?'等待时钟恢复':'等待新菜'));
  const terms='采后普通 '+FRESH.window+' 日、冷链甘蓝 '+COLD.window+' 日内上柜 · '+FRESH.days+' 日后收款';
  set('fs-terms',run?'本批到款 +'+fmt(run.pay)+'　·　比直售多 '+fmt(run.pay-run.base):
    ready?'直售 '+fmt(b.base)+'　·　寄售多得 '+fmt(b.extra)+'　·　占柜 '+FRESH.days+' 日':terms);
  const spare=offer=>offer?.remaining>1e-8?' · 余 '+qty(offer.remaining)+' L 留仓':'';
  const slots=b.fresh?'新菜 '+b.fresh+' 批 · '+(run?(b.waiting?'腾柜时仍有新菜':'等不到腾柜，可直售'):'同种先上最早到期一批'+spare(b.options[0])):'仓内暂无新菜';
  set('fs-lots',(b.cooled?'冷链 '+b.cooled+' 批 · ':'')+slots+(b.old?'　/　仅直售 '+b.old+' 批':''));
  set('fs-eta',run?'距收款 '+days(b.left):ready?'距截止 '+days(b.closes-day):'普通直售保留');
  const button=$('fs-send');
  button.disabled=!ready;
  button.dataset.lot=b.first??'';
  button.title=terms+'。按柜容量移出，寄售期间不能撤回。';
  set('fs-send',run?'到期自动结款':ready?freshName(b.crop)+'上柜寄售　+'+fmt(b.pay):'未上柜');
  const other=$('fs-other'),alt=b.options[1];
  other.hidden=!ready||!alt;
  if(alt){
    other.dataset.lot=alt.id;
    other.title=terms+'。本批剩 '+days(alt.closes-day)+spare(alt)+'。';
    set('fs-other','改上'+(alt.cooled?'冷链':'')+freshName(alt.crop)+'　+'+fmt(alt.pay));
  }
  const direct=$('fs-direct');
  direct.hidden=!b.old;
  direct.dataset.ids=b.ordinary.join(',');
  set('fs-direct','仅售超期批　+'+fmt(b.direct));
  direct.title='只卖已过上柜时限的甘蓝和叶菜，保留新菜和在柜批次';
  set('fs-report',last?'上批已收 +'+fmt(last.pay)+'　·　'+qty(last.liters)+' L　·　寄售期间不可撤回':terms+'，期间不可撤回。');
}
