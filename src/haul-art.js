import { HAUL, haulSlots } from './haul.js';
const times=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const wheel=(x,r)=>`<g transform="translate(${x} ${132-r})" stroke="#7e989d">
  <circle r="${r}" fill="#0b151a" stroke-width="2"/>
  <circle r="${r-3}" stroke-dasharray="2 3" stroke-width="3" fill="none" stroke="#364950"/>
  <circle r="${r*.52}" fill="#455962"/><circle r="${r*.3}" fill="#19272e"/>
  <path d="M-3 0h6M0-3v6" stroke="#bbcacc"/>
</g>`;
const grades={tuber:'#e3a361',lastika:'#d88b62',feed_barley:'#e8c682',soy:'#9dbb85',cabbage:'#75c8ae'};
function bin(l,i,fill,loading){
  const c=grades[l?.crop]||'#526970';
  return `<g transform="translate(${180+153*i} 0)">
    <path d="M0 44H144L138 78L115 97H23L6 78Z" fill="#22333b" stroke="#91a7ac"/>
    <path d="M2 46H142L137 75H7Z" fill="#142128"/>
    ${l?`<rect x="8" y="${74-26*fill}" width="128" height="${26*fill}" fill="${c}" opacity=".78"/>
      ${times(32,j=>`<circle cx="${10+4*j}" cy="${74-26*fill-(j*17%7)*.52}" r="${1.6+(j*7%5)*.29}" fill="${c}"/>`)}`:''}
    ${times(5,j=>`<path d="M${12+29*j} 45v32l6 7" fill="none" stroke="#748c90" stroke-width="2"/>`)}
    <path d="M-2 44H146M6 76H138" stroke="#bccaca" stroke-width="3"/>
    <path d="M13 79H131L114 93H30Z" fill="#31434b"/>
    <path d="M56 95V79H89V95" stroke="#768e94" fill="#17252c"/>
    <text x="72" y="91" font-size="11" fill="${l?c:'#91a7ac'}" text-anchor="middle">0${i+1}</text>
    ${l?.coldAt!=null?`<rect x="2" y="38" width="140" height="9" rx="2" fill="#98d3e5"/>
      <rect x="9" y="48" width="126" height="25" fill="#234955" stroke="#92cee5"/>
      ${[25,119].map(x=>'<circle cx="'+x+'" cy="60" r="9" stroke="#a5dcf1" stroke-width="4" stroke-dasharray="2 2"/>').join('')}
      <text x="72" y="65" fill="#beedff" font-size="13" text-anchor="middle">冷 链</text>`:''}
    <path d="M6 31H137M6 27V35M137 27V35" stroke="#576e76"/>
    <rect x="31" y="23" width="82" height="15" fill="#111e25"/>
    <text x="72" y="34" text-anchor="middle" font-size="12" fill="${l?c:'#9ab0b5'}">${l?loading?'':l.liters+' L':'空厢'}</text>
  </g>`;
}

// 平面制图。侧卸时出料口对准正在接货的分厢，行驶时以里程标记录本趟进度。
export function trailerArt(b,day){
  const slots=haulSlots(b);
  const transfer=b.phase==='load';
  const travel=b.trip?Math.min(1,Math.max(0,(day-b.trip.start)/HAUL[b.trip.to])):0;
  const i=b.bins.length-1;
  const draw=index=>{
    const l=slots[index];
    const loading=transfer&&i===index;
    const original=b.trip?.via?.loaded[index];
    const level=loading?1-(b.due-day)/HAUL.side:original&&l?l.liters/original:1;
    return bin(l,index,Math.max(0,Math.min(1,level)),loading);
  };
  const x=252+i*153;
  return `<svg role="img" aria-label="双厢农用挂车侧视图，已占 ${b.bins.length} 厢" viewBox="0 0 520 162" font-family="monospace" fill="none" stroke-linejoin="round">
    <rect width="520" height="162" fill="#111e25"/>
    <g stroke="#253840">${times(26,i=>`<path d="M${i*20} 0v140"/>`)}${times(7,i=>`<path d="M0 ${i*20}h520"/>`)}</g>
    <path d="M10 28V9h19M490 9h20v19M10 117v16h500v-16" stroke="#58727a"/>
    <path d="M21 105H496M136 38V133M488 31V132" stroke="#51696d" stroke-dasharray="4 4"/>
    <g stroke="#96b1b0" fill="#385355">
      <path d="M39 88V67L60 43H99V79L113 85V105H31V93Z"/>
      <path d="M60 47H94V72H43Z" fill="#10262e"/><path d="M72 47V72M44 71L60 52" stroke="#6ea99f"/>
      <path d="M60 42H102V38H60Z" fill="#b9d5cb"/>
      <path d="M45 79H100V91H45Z" fill="#70ab9c"/><path d="M72 79V91M85 83h9"/>
      <path d="M106 62H141L147 100H106Z" fill="#536571"/>
      ${times(5,j=>`<path d="M113 ${68+j*5}h22" stroke="#18272d" stroke-width="3"/>`)}
      <path d="M31 98H154V109H32Z" fill="#24353c"/><path d="M28 97H41V101H28Z" fill="#f9ca7d"/>
      <path d="M145 99H487V105H145Z" fill="#44565b"/>
      <path d="M151 95L180 84H191V99H151Z" fill="#62797b"/>
      <path d="M58 86H74L87 99H43Z M99 96L108 85H137L148 98Z" fill="#27383d"/>
    </g>
    ${wheel(62,18)}${wheel(123,21)}
    ${draw(0)}
    ${draw(1)}
    ${[208,245,417,454].map(p=>wheel(p,15)).join('')}
    <path d="M265 108H397L387 119H275Z" stroke="#58717a" fill="#23343a"/>
    ${times(9,j=>`<path d="M${278+j*13} 116l5-6" stroke="#d49960" stroke-width="4"/>`)}
    <text x="40" y="24" font-size="10" letter-spacing="2" fill="#9db5b7">TR · 02 / ${b.phase.toUpperCase()}</text>
    ${transfer?`<path d="M${x-45} 0l35 17v8h20V7L${x-12} 0" fill="#51686c" stroke="#9fb5b6"/>
      ${times(9,j=>`<circle cx="${x-5+j*7%11}" cy="${27+j*2.1}" r="1.5" fill="#f3bf77"/>`)}`:''}
    <path d="M20 147H500" stroke="#47616a" stroke-dasharray="4 3"/>
    ${times(25,i=>`<path d="M${20+i*20} 144v${i%4?6:10}" stroke="#517074"/>`)}
    <path d="M20 147H${20+480*travel}" stroke="#78d7bf" stroke-width="2"/>
    <circle cx="${20+480*travel}" cy="147" r="4" fill="${b.trip?'#8de0cf':'#dfaa68'}"/>
  </svg>`;
}
