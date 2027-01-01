import { splitQuote, HAUL } from './haul.js';
import { shortfalls } from './split-needs.js';
import { productById } from './products.js';
import { stationArt } from './shift-art.js';

const $=id=>document.getElementById(id);
const num=n=>n.toLocaleString('en-US');
const name=l=>productById(l.crop).nameZh;
const port=(i,x,y,qty)=>stationArt(i,qty>0?3:0).replace('<svg ',`<svg x="${x}" y="${y}" width="81" height="44" `);
const mint='#92deca',gold='#efb576';

function manifest(bins,qty,quote,t,day){
  const marks=bins.map((l,i)=>{
    const y=bins.length===1?58:29+i*58;
    const x=9,width=120;
    const bar=qty[i]/l.liters*width;
    const branch=(liters,target,color)=>!liters?'':`<path d="M134 ${y+6}C177 ${y+6},179 ${target},227 ${target}" stroke="${color}" opacity=".78" stroke-width="${1.4+liters*6/l.liters}" fill="none"/>`;
    return `<text x="${x}" y="${y-6}" font-size="13" fill="#dbe8e9">0${i+1}　${name(l)}</text>
      <text x="129" y="${y-6}" text-anchor="end" fill="#a3b8ba" font-size="12">${l.liters} L</text>
      <rect x="${x}" y="${y}" width="${bar}" height="11" fill="${mint}"/>
      <rect x="${x+bar}" y="${y}" width="${width-bar}" height="11" fill="${gold}"/>
      ${branch(qty[i],30,mint)}${branch(l.liters-qty[i],88,gold)}`;
  }).join('');
  const stop=(y,idx,label,liters,date,c)=>`
    <path d="M225 ${y-4}l6 4-6 4" stroke="${c}" stroke-width="1.8" fill="none"/>
    ${port(idx,232,y-21,liters)}
    <text x="324" y="${y-2}" font-size="14" fill="${c}">${label}</text>
    <text x="500" y="${y-2}" text-anchor="end" fill="${c}" font-size="16">${liters} L</text>
    <text x="324" y="${y+16}" font-size="12" fill="#a6bdbf">${liters?day(date)+' 签收':'未分配'}</text>`;
  return `<svg viewBox="0 0 512 118" role="img" aria-label="仓库先收 ${quote.keep} 升，中枢后收 ${quote.sell} 升">
    <rect width="512" height="118" fill="#101d24"/>
    <path d="M6 59H506M255 3V115M155 3V115" stroke="#344750" stroke-dasharray="2 6"/>
    ${marks}${stop(30,3,'第一站 · 仓库',quote.keep,t+HAUL.store,mint)}
    ${stop(88,4,'第二站 · 中枢',quote.sell,t+HAUL.store+HAUL.hub,gold)}</svg>`;
}

export function installSplit(act,day){
  let b,now,guide,key='',qty=null,locked=false;
  const panel=$('ht-plan');
  const rows=[0,1].map(i=>{
    const row=document.createElement('div');
    row.className='hs-row';
    row.innerHTML=`<label for="hs-q${i}"></label><button type="button">全卖</button>
      <input id="hs-q${i}" type="range" min="0" step="1" /><button type="button">全留</button><output></output>`;
    $('hs-rows').append(row);
    const input=row.querySelector('input');
    const [sell,keep]=row.querySelectorAll('button');
    function set(v){if(!locked && qty){qty[i]=v;render();}}
    input.oninput=()=>set(+input.value);
    sell.onclick=()=>set(0);
    keep.onclick=()=>set(b.bins[i].liters);
    return {row,input,sell,keep};
  });
  function render(){
    const show=!!qty;
    panel.hidden=!show;
    $('ht-art').hidden=show;
    $('ht-order').hidden=show||!b.bins.length;
    if(!show)return;
    const plan=splitQuote(b.bins,qty);
    if(!b.trip)$('ht-title').textContent='分送　/　调整留仓量';
    const moving=!!b.trip;
    $('hs-map').innerHTML=manifest(b.bins,qty,plan,b.trip?.start??now,day);
    $('hs-rows').hidden=moving;
    $('hs-ctrl').hidden=moving;
    rows.forEach(({row,input,sell,keep},i)=>{
      const l=b.bins[i];
      row.hidden=!l;
      if(!l)return;
      row.querySelector('label').textContent='0'+(i+1)+' '+name(l);
      input.max=l.liters;
      input.value=qty[i];
      input.setAttribute('aria-valuetext','送仓 '+qty[i]+' 升，出售 '+(l.liters-qty[i])+' 升');
      input.style.setProperty('--share',(qty[i]/l.liters*100)+'%');
      sell.disabled=keep.disabled=input.disabled=locked;
      row.querySelector('output').textContent='留 '+qty[i]+' L';
    });
    const missing=shortfalls(b.bins,qty,guide.needs);
    const need=$('hs-need');
    need.textContent=moving?'分送已锁定，仓库签收后余货自动续运。':
      (guide.notes.join(' · ')||'未发现车上原料的待办，按需要留仓。')+
      (missing.length?'　按当前库存，'+missing.join('、'):guide.needs.length?'　按当前库存，原料够用':'');
    need.classList.toggle('low',!moving && !!missing.length);
    const gain=plan.pay-plan.value;
    $('hs-pay').textContent=!plan.keep?'尚未留货，可返回选整车出售。':
      !plan.sell?'全部回仓，请返回选送回仓库。':
      !plan.pay?'余货不足以支付运费，请减少留仓量。':
      '送仓 '+plan.keep+' L　·　余货扣运费 '+num(HAUL.fee)+' 后收 '+num(plan.pay)+'，'+
      (gain===0?'与直售持平':'比直售'+(gain>0?'多 ':'少 ')+num(Math.abs(gain)));
    $('hs-auto').disabled=locked||!guide.needs.length;
    $('hs-back').disabled=locked;
    $('hs-send').disabled=locked||!plan.valid;
    $('hs-send').textContent=plan.valid?'确认分送　→':'请调整分量';
  }
  $('ht-split').onclick=()=>{
    if(locked)return;
    qty=guide.needs.some(n=>n.liters>0)?[...guide.qty]:
      b.bins.map((l,i)=>i===0?b.bins.length>1?l.liters:Math.floor(l.liters/2):0);
    render();
  };
  $('hs-auto').onclick=()=>{qty=[...guide.qty];render();};
  $('hs-back').onclick=()=>{qty=null;render();$('ht-title').textContent='装载完成';};
  $('hs-send').onclick=()=>{if(!locked && qty)act('send',[...qty]);};
  return (board,t,busy,needs)=>{
    b=board;now=t;guide=needs;
    const next=b.bins.map(l=>l.id).join('/');
    if(next!==key||!b.ready||busy)qty=null;
    key=next;
    if(b.trip?.split)qty=b.trip.split;
    locked=busy || !b.ready;
    $('ht-split').disabled=locked;
    render();
  };
}
