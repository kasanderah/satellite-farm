import { sourceName } from './requisitions.js';
import { productById } from './products.js';

// 同一张分料图仅画实际下单的通路。一级为库存料斗，二级为分配母线，末端为四个槽位。
export function issueDiagram(tanks,balance,selected){
  const inks={meal:'#e9bc74',feed:'#81ccc6'};
  const n=x=>String(+x.toFixed(3));
  const rack=tanks.map((t,i)=>{
    const y=18+36*i, r=t.request, ink=r?inks[r.source]:'#586c77';
    const x=r?.source==='feed'?159:130;
    const lead=r?`<path d="M${x} ${y}H185" stroke="${ink}" stroke-width="2"/>
      <circle cx="${x}" cy="${y}" r="3.5" fill="${ink}" stroke="#14222c"/>
      <path d="M174 ${y-3}l6 3-6 3Z" fill="${ink}"/>`:'';
    return `${lead}<g transform="translate(185 ${y-14})">
      <rect width="110" height="28" fill="${selected===i?'#233f44':'#1c2a32'}" stroke="${selected===i?'#a2e4d5':ink}"/>
      <text x="7" y="18" fill="${ink}" font-size="13">0${i+1}</text>
      <text x="31" y="18" fill="${r?'#dce8e4':'#95a7ad'}">${r?(t.species?'收后 ':'等料 ')+productById(r.species).nameZh:'未下单'}</text>
    </g>`;
  }).join('');
  const bins=['meal','feed'].map((s,i)=>{
    const x=130+29*i,y=37+72*i,ink=inks[s];
    const stock=balance.have[s],max=balance.reserve[s],p=Math.min(1,stock/Math.max(1,max));
    return `<g stroke="${ink}" fill="none">
      <path opacity=".42" d="M${x} 8V137M101 ${y}H${x}" stroke-width="1.6"/>
      <g transform="translate(2 ${y-31})">
        <path d="M2 4H96V49H85l-9 8H24l-9-8H2Z" fill="#1d3039" stroke-opacity=".58"/>
        <path d="M8 0H90M9 4V0M88 4V0M96 27h5v8h-5M11 49h77" opacity=".75"/>
        <text x="9" y="21" fill="${ink}" stroke="none">${sourceName(s)}　${n(stock)} 份</text>
        <text x="9" y="37" fill="#c5d1cf" stroke="none">最多留 ${max} 份</text>
        <path d="M10 43h77" stroke="#3b4e58" stroke-width="3"/>
        <path d="M10 43h${77*p}" stroke-width="3"/>
      </g></g>`;
  }).join('');
  return `<svg viewBox="0 0 298 145" aria-hidden="true" font-size="12">${bins}${rack}</svg>`;
}
