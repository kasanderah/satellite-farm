// 正投影工位图。两排托盘对应一个批次，十格灯条只表示时间，不代表产量。
export function rackDiagram(n){
  const range=(length,draw)=>Array.from({length},(_,i)=>draw(i)).join('');
  const posts=range(4,i=>{
    const x=[33,70,160,197][i];
    return '<path d="M'+x+' 109V30h7v79Z" fill="#53626a" stroke="#a1b4b8"/><path d="M'+(x+2)+' 32v74" stroke="#23323a"/>';
  });
  const trays=range(2,i=>'<g transform="translate('+(44+64*i)+' 0)">'+range(6,j=>{
    const y=40+j*10;
    return '<g transform="translate(0 '+y+')"><path d="M0 0h60l-3 7H3Z" fill="#2a373f" stroke="#8a9a9c"/><path d="M4 2h52" stroke="currentColor" stroke-width="2.4"/><path d="M12 5h36" stroke="#516775"/><path d="M9 0v4m42-4v4" stroke="#526168" stroke-width="3"/></g>';
  })+'</g>');
  const lamps=range(10,i=>'<rect x="'+(46+i*12)+'" y="104" width="9" height="3" rx=".45" class="pb-lamp" data-at="'+i+'"/>');
  const frame=range(23,i=>'<path d="M'+(6+10*i)+' 123v-'+(i%5===0?7:3)+'"/>');
  const vents=range(6,i=>'<path d="M177 '+(76+i*3)+'h13"/>');
  return `<svg viewBox="0 0 232 128" class="pb-drawing" fill="none" stroke-width="1.1" stroke-linejoin="round" aria-hidden="true">
    <g stroke="#899da7" opacity=".4"><path d="M6 14h220M6 24h220M6 114h220M17 8v110M216 8v110" stroke-dasharray="4 5"/>${frame}</g>
    <path d="M15 113h202M15 21v-8h8m185 0h9v8" stroke="#728996"/>
    <g class="pb-bay"><path d="M28 110V34h180v76m-167 0V38h131v72M30 112h175" fill="#142129" stroke="#78868a"/>
    ${posts}
    <g class="pb-trays">${trays}</g>
    <path d="M27 33l7-7h159l10 7v4H27Z" stroke="#a0b0b2" fill="#465a64"/>
    <path d="M33 29h162M26 110h183" stroke="#afbdbe"/><path d="M47 32h117" stroke="currentColor" stroke-width="2"/>
    <path d="M176 45h17v55h-17Z" fill="#41525d" stroke="#90a1a5"/>
    <rect x="178" y="48" width="13" height="12" fill="#162229"/><path d="M180 51h9m-9 4h6" stroke="currentColor" stroke-width="2"/>
    <g stroke="#1c2d33">${vents}</g><circle cx="184" cy="67" r="3" fill="currentColor"/>
    <path d="M29 98H19v-8h11m-1-5H19V46h10M207 99h7V43h-8" stroke="#97a5a5" stroke-width="2"/>
    <path d="M24 111h187" stroke="#70818b" stroke-width="3"/>${lamps}
    <path d="M43 27v-6h24v6m5 0v-6h24v6m28 0v-6h24v6" stroke="#96acb0" fill="#415360"/>
    <text x="184" y="33" fill="#dce7e5" text-anchor="middle" font-size="8">B${n}</text></g>
    <g class="pb-gantry"><path d="M49 7h109v5H49z" stroke="#859396" fill="#334854"/>
      <path d="M66 8h31v8H66z" fill="#334450" stroke="#b5bfc1"/>
      <path d="M78 16h7v24h-7M73 40h17v8H73z" fill="#e07948" stroke="#f9ac78"/>
      <path d="M74 44l-8 10 5 9m18-19 8 10-5 9" stroke="#ef985e" stroke-width="2.6"/>
      <path d="M77 21h9M71 11h7" stroke="#ffddae" stroke-width="2"/></g>
    <g class="pb-empty-cross" stroke="#a6bdc2" stroke-width="1.8"><path d="M98 59h21M108.5 49v20"/></g>
  </svg>`;
}
