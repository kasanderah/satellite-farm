// 站内装箱线俯视图。两盘、油罐、落盖机和出货框绘制在同一套投影轴上。
import { KITCHEN } from './kitchen.js';
const palettes={
  steel:['#78969c','#46616c','#344d5a'],dark:['#354c58','#203540','#172731'],
  black:['#142630','#0e1e27','#12232d'],ceramic:['#d1ddd7','#93abaa','#688a90'],
  mint:['#9bdfca','#559986','#397269'],amber:['#f4bd79','#c77a46','#855134'],
  lit:['#dbfff3','#a6f5da','#83d9c3']
};
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const P=(u,v,z)=>[78+u-.52*v,142+u*.118+v*.46-z].map(x=>Math.round(10*x)/10);
const path=(pts,c,s='#172730',w=.72)=>'<path d="M'+pts.map(p=>P(...p).join(' ')).join('L')+'Z" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>';
const rail=(pts,c,w)=>'<path d="M'+pts.map(p=>P(...p).join(' ')).join('L')+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round"/>';
function box(x,y,z,w,d,h,key){
  const [a,b,c]=palettes[key];
  const r=x+w,t=y+d,u=z+h;
  return path([[r,y,z],[r,t,z],[r,t,u],[r,y,u]],c)+path([[x,t,z],[x,t,u],[r,t,u],[r,t,z]],b)+
    path([[x,y,u],[r,y,u],[r,t,u],[x,t,u]],a);
}
function leaves(x,y,z,k){
  const [a,b]=P(x,y,z);
  return '<g transform="translate('+a+' '+b+') scale(.96 .76)">'+
    repeat(7,i=>'<path transform="rotate('+(i*137+k*77)+')" d="M0 1 Q-6-3 -3-6 Q-2-10 1-9 Q6-8 3-4 Q3-1 0 1" fill="'+
    ['#609052','#497c59','#88b065','#7fa66d','#a1c579','#91b577','#c0d986'][i]+'" stroke="#244c41" stroke-width=".48"/>')+'</g>';
}
const unit=(x,y,z,c,oil)=>box(x,y,z,27,25,12,c)+box(x-.4,y-.4,z+12,28,26,2,'ceramic')+
  box(x+3,y+4,z+14,5,17,.3,oil?'amber':'mint')+rail([[x+12,y+8,z+14.5],[x+23,y+8,z+14.5]],'#486971',1.6);
function lineFrame(oil){
  let a=box(0,0,-14,493,110,14,'dark');
  for(let x=1;x<484;x+=19)a+=rail([[x,0,0],[x,110,0]],'#506975',.65);
  for(let v of [3,106])a+=rail([[3,v,0],[486,v,0]],'#ddaa6d',1.6);
  for(let i=0;i<23;i++)a+=box(5+i*21,110,-10,10,1,4,i%4===0?'amber':'steel');
  a+=box(6,8,0,116,91,12,'steel')+box(132,14,0,205,72,23,'dark');
  a+=box(136,14,23,196,64,12,'steel');
  // 控制柜及后部供料管。
  a+=box(184,7,1,106,31,100,'dark')+box(188,9,101,98,25,4,'steel');
  a+=box(290,8,0,41,31,76,'ceramic')+box(294,40,45,32,1,24,'black');
  a+=repeat(3,i=>box(298,41,50+i*6,9+5*i,1,2,i===2?'amber':'mint'));
  const pipe=[[125,18,23],[125,18,88],[160,18,88],[160,18,116],[240,18,116],[240,18,96]];
  a+=rail(pipe,'#10212c',7)+rail(pipe,oil?'#eab06a':'#809fa9',4);
  a+=box(83,10,13,33,33,51,'dark')+box(86,13,64,27,26,5,'steel');
  a+=box(89,44,22,20,1,33,'black')+repeat(4,i=>box(92,45,25+7*i,14,1,5,oil?'amber':'dark'));
  a+=box(126,42,34,223,44,6,'black');
  a+=repeat(43,i=>box(129+i*5,44,40,2.6,40,1,'steel'));
  a+=box(339,9,0,145,92,9,'steel')+box(343,11,9,138,86,2,'black');
  a+=box(191,34,39,10,8,68,'steel')+box(258,34,39,10,8,68,'steel');
  return a;
}
const frame=[lineFrame(false),lineFrame(true)];
export function kitchenArt({oil,inUse,done,progress,liters}){
  const boxes=Math.min(KITCHEN.boxes,Math.floor(progress*KITCHEN.boxes+1e-7));
  const phase=(progress*KITCHEN.boxes)%1;
  let a=frame[Number(oil)];
  for(let i=0;i<2;i++){
    const y=12+44*i;
    a+=box(12,y,13,64,39,24,'steel')+box(10,y-1,36,68,41,4,'ceramic')+box(13,y+2,40,62,35,1,'black');
    const fill=Math.min(1,Math.max(0,liters/(KITCHEN.liters/2)-i));
    a+=repeat(Math.ceil(fill*12),j=>leaves(21+j%4*14,y+6+Math.floor(j/4)*12,44,3*i+j));
    a+=repeat(8,j=>box(16+j*7,y+39,18,3,1,14,'dark'));
    a+=box(11,y+39,22,7,1,11,fill?'mint':'dark');
  }
  a+=box(83,58,13,35,33,19,'dark')+box(87,62,32,27,25,4,oil?'amber':'steel');
  if(inUse)for(let j=0;j<3;j++){
    const x=128+70*j+36*phase;
    if(j<2){
      a+=box(x,54,41,27,25,12,'mint')+box(x+1,55,53,25,23,1,'black');
      for(let q=0;q<4;q++)a+=leaves(x+7+q%2*12,59+Math.floor(q/2)*12,56,j*3+q);
    }else a+=unit(x,54,41,'mint',oil);
  }
  const drop=inUse?Math.pow(Math.sin(phase*Math.PI),3)*16:0;
  a+=box(222,57,78-drop,9,9,22+drop,'steel')+box(209,47,74-drop,38,33,5,'amber');
  a+=box(126,85,33,221,4,10,'steel')+box(129,90,36,215,1,2,inUse?'mint':'dark');
  a+=box(191,86,2,10,9,101,'ceramic')+box(258,86,2,10,9,101,'ceramic');
  a+=box(187,28,99,86,70,11,'steel')+box(191,32,110,78,62,4,'ceramic');
  a+=repeat(10,i=>box(198+6*i,39,114,3,46,2,'dark'));
  a+=box(200,98,102,58,1,5,inUse?'lit':'amber');
  a+=box(262,41,113,4,4,13,'dark')+box(261,40,126,6,6,6,inUse||done?'lit':'amber');
  a+=box(275,90,1,52,9,31,'dark')+repeat(7,i=>box(281+6*i,99,6,3,1,20,'steel'));
  for(let k=0;k<24;k++){
    const x=351+(k%4)*32,y=13+Math.floor(k/4)%3*28;
    if(k<boxes)a+=unit(x,y,11+Math.floor(k/12)*15,'mint',oil);
    else if(k<12)a+=path([[x,y,11],[x+27,y,11],[x+27,y+25,11],[x,y+25,11]],'none','#627779',.8);
  }
  a+=box(340,98,9,143,3,7,'steel')+box(345,101,11,132*boxes/24,1,4,'lit');
  return '<svg viewBox="0 0 590 290" aria-label="配餐装箱线示意图" role="img" stroke-linejoin="round">'+
    '<path d="M16 31V16h15M559 16h15v15M16 259v15h15m528 0h15v-15" fill="none" stroke="#69868b"/>'+
    '<g font-size="13" fill="#c4ddda"><text x="29" y="44">01　鲜切</text><text x="449" y="44">03　交付</text><text x="30" y="260">02　定量装箱</text></g>'+
    '<path d="M65 52v66l22 16M486 53v86l-15 25M127 255h42l32-50" stroke="#72959c" stroke-dasharray="3 3" fill="none"/>'+
    '<path d="M8 204l497 62 67-46-495-61z" fill="#0b1821" opacity=".74"/>'+a+'</svg>';
}
