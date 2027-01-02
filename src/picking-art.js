// 同一批货切分后，入库和直售用同一组颜色。所有几何都由数量与比例生成。
const keep='#8ce2c9',sell='#e7ac75';
const rows=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const shade='#29424a';
function bin(x,y,w,h,ratio,color){
  const level=(h-8)*ratio;
  return `<g transform="translate(${x},${y})" stroke-linejoin="round">
    <rect x="3" y="2" width="${w-6}" height="${h-3}" fill="#172830" stroke="#63818a"/>
    <rect x="5" y="${h-4-level}" width="${w-10}" height="${level}" fill="${color}" opacity=".56"/>
    <path d="M5 ${h-4-level}H${w-5}" stroke="${color}" opacity="${ratio?1:0}"/>
    ${rows(5,i=>'<path d="M'+(6+i*(w-12)/4)+' 4v'+(h-6)+'" stroke="#6d9094" stroke-width="1.3"/>')}
    <path d="M0 0h${w}v4H0ZM2 ${h-3}h${w-4}v3H2Z" stroke="#83a4a7" fill="${shade}"/>
    <path d="M8 ${h+1}v4M${w-8} ${h+1}v4" stroke="#6d8c94" stroke-width="4"/>
  </g>`;
}
export function lotIcon(r){
  return '<svg viewBox="0 0 56 38" aria-hidden="true">'+bin(2,4,52,26,r.keep/r.lot.liters,r.keep?keep:sell)+'</svg>';
}
export function sorterArt(p){
  const ratio=p.target/p.total;
  const x=80+260*ratio;
  const tray=(start,color,level)=>rows(2,i=>bin(start+i*61,68,57,38,Math.max(0,Math.min(1,level*2-i)),color));
  const flow=(tx,c,on)=>`<path d="M210 55V62H${tx}v4" fill="none" stroke="${c}" stroke-width="1.5" opacity="${on?1:.18}" stroke-dasharray="5 2"/>`;
  return `<svg viewBox="0 0 420 148" role="img" aria-label="留仓 ${Math.round(ratio*100)}%，其余可直售">
    <g stroke="#2b444c" stroke-width=".65">${rows(21,i=>'<path d="M'+(i*20+10)+' 0v148"/>')}${rows(8,i=>'<path d="M0 '+(i*20+4)+'h420"/>')}</g>
    <g fill="#9fb8bd" font-size="11" font-family="monospace">
      <text x="14" y="19">WH / 02</text><text x="406" y="19" text-anchor="end">LOT × ${p.rows.length}</text>
      <text x="88" y="52" text-anchor="middle" fill="${keep}">01　留仓</text>
      <text x="332" y="52" text-anchor="middle" fill="${sell}">02　直售</text>
    </g>
    <g fill="${shade}" stroke="#8ba7aa">
      <path d="M165 10H255V29L218 52h-16l-37-23z"/><path d="M161 8H259V13H161Z"/>
      <path d="M169 16H251V27L217 48h-14l-34-21Z" fill="#12262d"/>
      <path d="M201 51h18v5h-18z"/>
      <path d="M25 111h370v5H25zM33 116v7m106-7v7m146-7v7m102-7v7"/>
    </g>
    ${rows(11,i=>'<path d="M'+(175+i*7)+' 18v10" stroke="'+(i<ratio*11?keep:sell)+'" stroke-width="4"/>')}
    ${flow(88,keep,ratio>0)}${flow(332,sell,ratio<1)}
    ${tray(29,keep,ratio)}${tray(274,sell,1-ratio)}
    ${rows(16,i=>'<circle cx="'+(41+i*22.4)+'" cy="113.5" r="1.4" fill="#91b1b1"/>')}
    <path d="M80 135h260" stroke="${sell}" stroke-width="4"/><path d="M80 135H${x}" stroke="${keep}" stroke-width="4"/>
    <path d="M${x-3} 126h6l-3 5z" fill="#dce9e9"/>
  </svg>`;
}
