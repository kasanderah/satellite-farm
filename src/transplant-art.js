// TP–06 六路移栽后挂。X 朝车头，靴尖落在扫田原点；槽距随工作幅宽缩放。
import * as THREE from 'three';
import { Kit } from './prefabs.js';
import { CELL } from './modulus.js';
import { TRANSPLANT } from './field-tools.js';

const white='#dce4d8', shell='#abbdbb', slate='#33474c', ink='#14282f';
const jade='#27887d', mint='#86e8c7', amber='#f99240', axis=[Math.PI/2,0,0];
const blade = new THREE.OctahedronGeometry(1,0);

function plug(k,x,y,z,i) {
  k.cyl('light',.119,.084,.108,[x,y,z],undefined,'#493f35',8);
  for(let j=0;j<5;j++){
    const a=i*2.4+j*1.26, s= .9+.13*Math.sin(i+3*j);
    k.add('light',blade,[x+.071*Math.cos(a),y+.115,z-.071*Math.sin(a)],
      [0,a,.65+.16*j],['#b0db65','#7fb954','#53a55e','#86cb6e','#c2e892'][j],[.15*s,.038,.073]);
  }
}

// 近处新栽的六株按垄距落地。外层按实走米数布点，转弯不再放苗。
export function plugRow(width=CELL,rows=6) {
  const k=new Kit();
  for(let i=0;i<rows;i++)plug(k,0,-.008,width*((i+.5)/rows-.5),i);
  return k.build();
}

export function planterKit(width=CELL,rows=6,shoe=TRANSPLANT.origin) {
  const k=new Kit(), pitch=width/rows, w=width*.5;
  const block=(x,y,z,a,b,c,tint,r)=>k.pbox('light',a,b,c,[x,y,z],r,tint);
  const casing=(x,y,z,a,b,c,tint,r)=>k.box('light',a,b,c,[x,y,z],r,tint);
  // 牵引架和两端限深轮。车顶、后窗和机身使用同一组识别色。
  k.box('glass',.055,.49,1.14,[-1.222,1.91,0],undefined,'#23393f');
  casing(-.54,2.39,0,1.59,.11,1.53,jade);
  casing(shoe+.75,.77,0,.41,.28,width,slate);
  casing(shoe+.62,1.1,0,.32,.28,width,jade);
  for(const s of [-1,1]){
    block(-.5,1.48,.71*s,1.53,.16,.08,jade);
    k.cyl('light',.338,.338,.091,[-1.05,.78,1.295*s],axis,shell);
    k.cyl('light',.19,.19,.097,[-1.05,.78,1.31*s],axis,jade);
    block(-2.99,.83,s*.51,2.23,.18,.16,slate,[0,s*.46,0]);
    block(-3.35,1.04,s*.48,1.37,.084,.11,amber,[0,s*.61,-.23]);
    const z=(w-.17)*s;
    k.cyl('dark',.49,.49,.33,[shoe+.87,.49,z],axis,ink,24);
    k.cyl('light',.31,.31,.36,[shoe+.87,.49,z],axis,white);
    k.cyl('light',.14,.14,.40,[shoe+.87,.49,z],axis,jade);
    casing(shoe+.79,1.12,z,1.32,.17,.43,white);
    block(shoe+.55,1.44,z,.14,.68,.14,slate);
    casing(shoe+.57,1.78,z,1.56,.44,.19,jade,[0,0,.28]);
    block(shoe+.52,1.8,z+s*.104,1.43,.074,.035,white,[0,0,.28]);
    for(let i=0;i<3;i++)block(shoe+.31+i*.14,1.63+i*.04,z+s*.119,.062,.125,.021,amber,[0,0,-.3]);
    k.pbox('emis',.065,.12,.17,[shoe-.25,1.58,z],undefined,amber);
  }
  // 三个易抽换的双路浅盘，苗格沿导轨斜向下送料。
  for(let i=0;i<rows;i++){
    const z=(i+.5)*pitch-w;
    const r=[0,0,.28];
    block(shoe+.61,1.69,z,1.52,.16,pitch*.98,slate,r);
    block(shoe+.61,1.80,z+pitch*.47,1.55,.14,.035,i%2?white:jade,r);
    for(let j=0;j<4;j++){
      const x=.09+.338*j;
      plug(k,shoe+x,1.69+x*.29,z,i*4+j);
      block(shoe+x,1.645+x*.29,z,.314,.081,pitch*.68,ink,r);
    }
    // 漏斗、落苗管、防护套、分土靴和成对压轮。
    k.cyl('light',.252,.135,.38,[shoe,1.3,z],undefined,white,8);
    k.cyl('light',.147,.115,.87,[shoe,.73,z],undefined,slate,10);
    k.cyl('light',.163,.163,.18,[shoe,.94,z],undefined,jade,10);
    block(shoe-.16,.94,z,.024,.064,.13,mint);
    block(shoe,.28,z,.51,.18,.15,shell,[0,0,-.42]);
    for(const s of [-1,1]){
      block(shoe-.33,.50,z+s*.2,.91,.093,.066,slate,[0,0,.49]);
      k.cyl('dark',.25,.25,.11,[shoe-.69,.253,z+s*.195],[1.57+s*.16,0,0],ink);
      k.cyl('light',.14,.14,.125,[shoe-.69,.253,z+s*.195],[1.57+s*.16,0,0],amber);
    }
  }
  casing(shoe+.27,1.98,0,.062,.06,width,white);
  for(const s of [-1,1]){
    block(shoe+.27,1.80,s*(w-.25),.062,.36,.062,shell);
    k.pbox('emis',.04,.066,.47,[shoe-.2,1.56,s*(w-.56)],undefined,mint);
  }
  return k.build();
}
