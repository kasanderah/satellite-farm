// 以牵引销为基准沿 -X 排布。拾禾轴对准工单原点，后段麦捆按真实扫田进度推出。
import { Kit } from './prefabs.js';
import { STRAW } from './straw.js';
import { CELL } from './modulus.js';

const hull='#bfc9c0', frame='#41565a', dark='#24363c', signal='#e27e42', mint='#79ead4';
const tau=2*Math.PI;
const cross=[Math.PI/2,0,0];

export function balerKit(width=CELL, pickup=STRAW.origin) {
  const k=new Kit(),w=width*.46;
  const plate=(x,y,z,a,b,c,color,r)=>k.pbox('light',a,b,c,[x,y,z],r,color);
  const beam=(x,y,z,a,b,c,color,r)=>k.box('light',a,b,c,[x,y,z],r,color);
  // 牵引车后窗、双侧工作灯及机组识别色带。随本工单一起换装。
  k.box('glass',.055,.49,1.14,[-1.222,1.91,0],undefined,'#23393f');
  for(const s of [-1,1]) {
    plate(-.55,2.35,.7*s,1.46,.062,.095,frame);
    plate(-.53,1.49,.706*s,1.3,.118,.072,signal);
    plate(-.60,1.71,.736*s,.28,.04,.05,hull);
    plate(-.25,1.92,.724*s,.046,.56,.03,frame);
    beam(-1.07,1.56,1.09*s,.99,.09,.67,frame);
    k.pbox('emis',.05,.08,.30,[-1.57,1.56,1.1*s],undefined,signal);
    k.cyl('light',.37,.37,.075,[-1.05,.78,1.295*s],cross,frame);
    k.cyl('light',.208,.208,.085,[-1.05,.78,1.316*s],cross,hull);
    for(let i=0;i<16;i++) {
      const a=tau*i/16;
      k.pbox('dark',.086,.162,.38,[-1.05+.773*Math.cos(a),.78+.773*Math.sin(a),s*1.08],[0,0,a]);
    }
    for(let i=0;i<5;i++)plate(.72+i*.173,1.44,.60*s,.077,.31,.045,frame,[0,0,-.24]);
    plate(-2.71,.85,.26*s,1.19,.058,.072,dark,[0,.07*s,.08]);
  }
  // 牵引架、万向传动轴和底部拾禾器
  k.cyl('dark',.17,.17,.32,[-2.16,.68,0]);
  k.cyl('light',.094,.094,2.35,[-3.3,.70,0],[0,0,Math.PI/2],signal);
  beam(-5.98,.85,0,3.96,.45,2.01,frame);
  k.cyl('dark',.32,.32,w*2,[pickup,.46,0],cross);
  for(let i=0;i<24;i++){
    const z=((i+.5)/12-1)*w;
    plate(pickup+.20,.32,z,.80,.09,.056,hull,[0,0,-.34]);
    plate(pickup+.11,.68,z,.47,.18,.086,signal,[0,0,-.23]);
  }
  for(const s of [-1,1]){
    beam(-3.35,.78,.42*s,2.5,.20,.17,frame,[0,.36*s,0]);
    beam(pickup,.52,w*s,1.14,.6,.12,signal);
    k.cyl('light',.21,.21,.11,[pickup,.45,(w+.07)*s],cross,dark);
    // 双联轮组，轮毂和成对的胎块
    for(const x of [-5.88,-7.09]){
      const z=1.24*s, y=.56;
      k.cyl('dark',.53,.53,.43,[x,y,z],cross,null,20);
      k.cyl('light',.30,.30,.47,[x,y,z],cross,hull);
      k.cyl('dark',.19,.19,.5,[x,y,z],cross);
      k.cyl('light',.084,.084,.53,[x,y,z],cross,signal);
      for(let j=0;j<18;j++){
        const a=j*tau/18;
        k.pbox('dark',.066,.13,.44,[x+.53*Math.cos(a),y+.53*Math.sin(a),z],[0,0,a]);
      }
    }
    beam(-6.49,1.16,1.31*s,2.65,.115,.5,frame);
  }
  // 压室上罩、检修肋、绳箱、红白警示条和后导轨
  beam(-6.22,1.85,0,3.60,1.56,2.3,dark);
  beam(-5.65,2.04,0,2.30,1.46,2.53,hull);
  beam(-4.55,1.73,0,.75,1.51,2.49,hull,[0,0,-.34]);
  beam(-6.12,2.77,0,1.83,.14,2.46,frame);
  for(let i=0;i<7;i++)plate(-6.84+i*.235,2.86,0,.115,.07,1.94,hull);
  for(const s of [-1,1]){
    beam(-6.62,2.03,1.28*s,.37,1.44,.18,signal);
    plate(-5.41,1.58,1.28*s,1.81,.26,.07,frame);
    plate(-5.54,2.18,1.285*s,1.22,.56,.07,dark);
    for(let j=0;j<6;j++)plate(-5.99+j*.18,2.18,1.337*s,.079,.45,.055,frame,[0,0,-.22]);
    beam(-7.46,1.96,s*1.14,1.18,1.23,.26,frame);
    for(let j=0;j<4;j++)plate(-7.94+.23*j,2.27,s*1.28,.14,.37,.044,j%2?signal:hull,[0,0,-.28]);
    beam(-8.78,1.07,.96*s,2.66,.16,.17,frame);
    plate(-9.93,1.18,.96*s,.34,.15,.19,signal);
    k.pbox('emis',.08,.14,.27,[-8.09,2.39,1.12*s],undefined,mint);
    k.pbox('emis',.15,.07,.12,[pickup+.31,.86,w*s],undefined,mint);
  }
  for(let i=0;i<8;i++) k.cyl('light',.081,.081,1.82,[-8.11-i*.257,1.08,0],cross,hull,9);
  for(let i=0;i<3;i++) {
    const z=(i-1)*.63;
    k.cyl('light',.265,.265,.47,[-7.50,2.6,z],cross,signal);
    k.cyl('dark',.11,.11,.50,[-7.50,2.6,z],cross);
    beam(-7.93,2.66,z,.11,.29,.061,hull);
  }
  return k.build();
}

export function strawKit() {
  const k=new Kit(),strap='#2c5153';
  k.box('light',2.18,1.10,1.72,[0,1.735,0],undefined,'#c9974e',.07);
  // 固定的短纤维、端面压纹和捆绳
  for(let i=0;i<125;i++){
    const x=Math.sin(i*71.3)*.89,y=1.27+(i*137%103)/110,z=Math.sin(i*21.7)*.76;
    const c=['#e7c67b','#b68445','#f7d886','#99703e'][i%4];
    const s=i%2?-1:1;
    k.pbox('light',.27,.022,.028,[x,y,s*.864],[0,0,.12*Math.sin(i)],c);
    k.pbox('light',.27,.022,.028,[x,2.29,z],[0,Math.cos(i)*.2,0],c);
    k.pbox('light',.018,.02,.162,[-1.092,y,z],[.15*Math.sin(i),0,0],c);
  }
  for(const z of [-.6,0,.6]){
    k.pbox('light',2.21,.026,.068,[0,2.316,z],undefined,strap);
    for(const s of [-1,1]) k.pbox('light',.035,1.14,.068,[s*1.107,1.75,z],undefined,strap);
  }
  return k.build();
}
