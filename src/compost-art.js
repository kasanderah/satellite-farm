// 回肥仓侧剖。仅用世界日控制料面、转轴和可领取的半份数。
import { COMPOST as c } from './compost.js';
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const steel='#789699',ink='#101c24',mint='#8ce2ca',warm='#e4ad73';

export function drumArt(b){
  const p=b.progress, active=b.busy, ready=b.early;
  const output=ready?1:active?0:Math.round((b.last?.qty||0)*2);
  const bed=active?42-23*p:0;
  const stroke=active?mint:steel;
  const tone=p<.44?warm:'#a7c89d';
  const grid=repeat(25,i=>'<path d="M'+(10+20*i)+' 0v162"/>')+repeat(8,i=>'<path d="M0 '+(10+20*i)+'h500"/>');
  const blades=repeat(7,i=>{
    const x=111+27*i+Math.sin(p*22)*4;
    return '<path d="M'+x+' 53q21 23 3 57l8 -2q21 -32 -3 -55z" fill="#42595b" stroke="#88a8a4"/>';
  });
  let seed=37;
  const jitter=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const grains=active?repeat(235,i=>{
    const x=(101+jitter()*202).toFixed(1),y=(108-jitter()*(bed-3)).toFixed(1);
    return '<circle cx="'+x+'" cy="'+y+'" r="'+(i%3*.5+.85)+'" fill="'+(i%4===0?'#b8865b':tone)+'"/>';
  }):'';
  const packs=repeat(2,i=>{
    const on=output>i, x=383+i*48, fill=on?(active?warm:mint):'#263b41';
    return `<g transform="translate(${x},0)" stroke="${on?fill:steel}">
      <path d="M0 73h38l-3 46H3Z" fill="${fill}" fill-opacity=".27"/>
      <path d="M-2 72h42v5H-2zM3 112h32M7 80v27m24 0V80" fill="#30464d"/>
      <text x="19" y="99" font-size="11" text-anchor="middle" fill="${on?fill:steel}" stroke="none">0.5</text></g>`;
  });
  const ticks=repeat(19,i=>'<path d="M'+(93+i*12)+' 148v'+(i===8||i===18?-9:-4)+'" stroke="'+(i===8?warm:steel)+'"/>');
  const hopper=b.source==='straw'||(!b.busy&&b.straw)?
    '<path d="M27 38h35v19H27Z" fill="#d5a35d"/><path d="M28 43h33m-33 5h33m-33 5h33" stroke="#996c3a"/><path d="M34 38v19m21 0V38" stroke="#233137" stroke-width="4"/>':repeat(Math.min(4,Math.floor(b.stock)),i=>'<path d="M26 '+(54-i*6)+'h37" stroke="'+warm+'" stroke-width="4"/>');
  return `<svg viewBox="0 0 500 162" role="img" aria-label="回肥仓剖面，处理进度 ${Math.floor(p*100)}%">
  <g fill="none" stroke="#30454c" stroke-width=".55">${grid}</g>
  <g fill="none" stroke="${steel}" stroke-linejoin="round">
    <path d="M14 125h466M18 129h460M43 70v55M20 56v69m50-68v68M363 98v27m-30-27v27" stroke-width="2"/>
    <path d="M16 30h58v31l-24 18H39L16 61Z" fill="#304952"/>
    <path d="M12 28h65v6H12zM23 35h44v25H23zM39 79v9h60V76H51v3z" fill="${ink}"/>${hopper}
    <path d="M210 48V27h112v25m-119-4V21h125v31" stroke-width="2"/>
    <rect x="80" y="40" width="245" height="79" rx="17" fill="#2c434b"/>
    <rect x="96" y="48" width="213" height="64" rx="5" fill="${ink}"/>
    <path d="M96 76H312v7H96Z" fill="#587478"/>${blades}
    <path d="M103 119v6m34 0v-6m133 0v6m31 0v-6" stroke-width="6"/>
    <path d="M315 62h15v35h-15zM330 56h28v47h-28zM358 67h10v24h-10z" fill="#46686a"/>
    <path d="M334 61v37m5 0V61m5 0v37m5 0V61m5 0v37" stroke="${ink}"/>
    <path d="M326 103v9h50V56h75v13" stroke-width="2"/>
    <path d="M402 56v13" stroke="${stroke}" stroke-width="2"/>
    <path d="M78 107h8v13h-8zm239 0h8v13h-8z" fill="${steel}"/>
    ${repeat(2,i=>`<path d="M${90+225*i} 45v67" stroke="#b9cbc9" stroke-width="3"/>`)}
    ${repeat(4,i=>`<circle cx="${190+i*13}" cy="44" r="2" fill="${active&&i<=p*4?mint:ink}" stroke="none"/>`)}
    ${packs}
    <path d="M93 149h216" stroke="#415b60" stroke-width="2"/>${ticks}
    <path d="M93 149h${216*p}" stroke="${mint}" stroke-width="2.5"/>
    <path d="M189 137l-3-5h6z" fill="${warm}" stroke="none"/>
  </g>
  ${active?'<path d="M100 110h205v-'+bed+'h-205Z" fill="#594735"/>'+grains:''}
  <g font-size="10.5" fill="#adbec0" font-family="monospace">
    <text x="14" y="18">IN / ${b.source==='straw'||(!b.busy&&b.straw)?'麦秸':'薯皮'}</text><text x="93" y="18" fill="${stroke}">RC–01   /   ${active?'处理中':'待投料'}</text>
    <text x="382" y="18">OUT / 肥料</text>
    <text x="382" y="39" fill="${active?warm:mint}">${active?(ready?'可早取':'未出仓'):b.last?'上批已入库':'空仓'}</text>
    <text x="15" y="152">进度</text><text x="65" y="152">0 日</text><text x="160" y="139" fill="#e4ad73">8 日</text><text x="319" y="152">18 日</text>
    <text x="471" y="152" text-anchor="end" fill="${stroke}">${active?(p*c.full).toFixed(1)+' / '+c.full+' 日':'—'}</text>
  </g></svg>`;
}

// 接料斗与两条排程共用回肥配方。图中刻度随世界日推进，不另起动画时钟。
export function trayArt(b){
  const h=b.hopper, tone=h?warm:b.rush?mint:steel;
  const material=!h?'':h.source==='straw'?
    '<path d="M14 7h35v18H14Z" fill="#ca914f"/><path d="M15 12h33M15 16h33M15 21h33" stroke="#efc387"/><path d="M21 6v19m20-19v19" stroke="#242e32" stroke-width="3"/>':
    repeat(14,i=>'<path d="M'+(14+(i*17%28))+' '+(15+i%9)+'q7-9 8 0" stroke="'+(i%3?'#da985a':'#ffca84')+'" stroke-width="2.3" fill="none"/>');
  return `<svg viewBox="0 0 64 48" role="img" aria-label="${h?h.source==='straw'?'麦捆待投':'薯皮待投':b.rush?'第二批已投料':'空料斗'}">
    <g stroke="${steel}" fill="#23383e" stroke-linejoin="round">
      <path d="M8 12h46v14L39 38H25L8 26Z"/><path d="M12 16h38v9l-13 9H27L12 25Z" fill="${ink}"/>
      <path d="M4 12h54v4H4ZM10 27v17m42-17v17M6 44h10m31 0h10M25 38v6h14v-6" stroke-width="1.6"/>
      <path d="M23 38h18" stroke="${tone}" stroke-width="3"/>${material}
      <path d="M16 29l9 7m22-7-9 7" stroke-width="2"/>
      <circle cx="57" cy="6" r="2.8" fill="${tone}" stroke="none"/>
    </g></svg>`;
}
export function timingArt(b,day){
  if(!b.hopper)return '';
  const unit=248/(c.full*2), x=d=>84+d*unit;
  const lane=(y,d,label,q,on,color)=>{
    const end=x(d*2),mid=x(d),tone=on?color:steel;
    return `<g fill="${tone}">
      <text x="0" y="${y+4}">${label}</text>
      <path d="M84 ${y}H332" stroke="#34464b" stroke-width="6"/>
      <path d="M84 ${y}H${end}" stroke="${tone}" stroke-width="6" stroke-opacity=".55"/>
      <path d="M84 ${y}H${x(Math.min(d*2,day-b.start))}" stroke="${tone}" stroke-width="6"/>
      <path d="M${mid} ${y-6}v12" stroke="${ink}" stroke-width="3"/>
      <path d="M${end-4} ${y}l4 -5 4 5-4 5Z"/>
      <text x="350" y="${y+4}">${d*2} 日　共 ${q*2} 份</text></g>`;
  };
  return `<svg viewBox="0 0 467 45" role="img" aria-label="从首批投料算起，双早取十六日得一份，两批等满三十六日得两份" font-size="13">
    ${lane(12,c.first,'双早取',c.half,b.rush,warm)}
    ${lane(34,c.full,'两批等满',c.yield,!b.rush,mint)}
  </svg>`;
}
