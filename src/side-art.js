import * as THREE from 'three';
import { Kit } from './prefabs.js';
import { BAY_X, sideView, sideAnchor } from './side-view.js';

const PI=Math.PI;
const steel='#536673',black='#1e2e38',rubber='#202429',silver='#b9c8c7',paper='#e2e3d5',
  teal='#318a86',mint='#88c3b4',orange='#d38543',glass='#163c4d',warm='#ffb35e';
const sides=[-1,1],zero=[0,0,0];
const box=(k,x,y,z,w,h,d,c=steel,r=zero,m='light')=>k.pbox(m,w,h,d,[x,y,z],r,c);
const skin=(k,x,y,z,w,h,d,c)=>k.box('light',w,h,d,[x,y,z],zero,c,.07);
const lamp=(k,x,y,z,w,h,d,c)=>box(k,x,y,z,w,h,d,c,zero,'emis');
function wheel(k,x,z,r,s){
  const y=r;
  const axle=(p,b,w,c,m='dark')=>k.cyl(m,b,b,w,[x,y,z+s*p],[PI/2,0,0],c,28);
  axle(0,r*.957,.52,rubber);
  axle(.25,r*.73,.08,black);
  axle(.29,r*.57,.05,steel);
  axle(.32,r*.47,.07,silver,'light');
  axle(.356,r*.34,.05,black);
  axle(.397,r*.20,.085,orange,'light');
  for(let i=0;i<24;i++){
    const a=i*PI/12;
    box(k,x+.968*r*Math.sin(a),y+.968*r*Math.cos(a),z,.134*r,.063*r,.55,'#313739',[0,0,-a],'dark');
    if(i%3===0)box(k,x+.39*r*Math.sin(a),y+.39*r*Math.cos(a),z+s*.364,.059,.059,.052,paper);
  }
}

function trailer(){
  const k=new Kit();
  // 低置驾驶室、独立动力箱与牵引铰点。
  skin(k,-5.32,1.08,0,5.88,.62,2.36,black);
  skin(k,-6.62,1.78,0,3.28,.95,2.64,teal);
  skin(k,-6.58,2.67,0,2.78,1.43,2.54,black);
  box(k,-6.66,2.72,0,2.54,1.07,2.59,glass,zero,'glass');
  box(k,-8.04,2.72,0,.10,1.23,2.44,glass,[0,0,-.22],'glass');
  skin(k,-6.57,3.47,0,3.29,.22,2.87,paper);
  skin(k,-6.22,3.61,0,1.54,.16,1.79,steel);
  skin(k,-4.23,1.98,0,1.69,1.22,2.50,silver);
  box(k,-8.29,.95,0,.25,.39,2.94,steel);
  lamp(k,-8.424,1.12,0,.03,.10,1.78,'#c6f5ed');
  box(k,-2.04,1.03,0,2.1,.28,.75,orange);
  k.cyl('dark',.35,.35,.68,[-2.51,1.05,0],zero,black);
  // 箱梁与双厢。上沿开口，近看能看见料面和内壁。
  box(k,2.42,1.03,0,9.64,.49,2.31,black);
  box(k,2.42,1.35,0,9.7,.2,3.13,steel);
  for(const s of sides){
    const z=s*1.31;
    for(const x of [-7.72,-6.19,-5.23])box(k,x,2.75,z,.112,1.29,.116,paper,[0,0,x===-7.72?-.20:0]);
    box(k,-6.48,2.13,z,3.11,.14,.12,silver);
    box(k,-6.47,1.83,z,1.30,.39,.08,teal);
    box(k,-5.79,1.95,s*1.39,.30,.065,.11,black);
    for(let i=0;i<5;i++)box(k,-4.2,1.69+i*.165,s*1.258,1.2,.091,.04,black);
    for(let i=0;i<3;i++)box(k,-5.77,.52+i*.28,s*(1.43-i*.06),.98,.075,.32,steel);
    box(k,-7.55,3.48,s*1.63,.18,.1,.63,black);
    box(k,-7.57,3.19,s*1.86,.2,.58,.2,silver);
    lamp(k,-7.84,3.52,s*1.14,.53,.075,.14,'#bcfff1');
    lamp(k,-8.28,1.73,s*1.01,.15,.28,.44,'#fff1c9');
    lamp(k,-5.5,3.70,s*1.09,.25,.23,.25,warm);
    for(const x of [-7.05,-4.14]){
      wheel(k,x,s*1.22,x===-7.05?.785:.895,s);
      box(k,x,x===-7.05?1.62:1.846,s*1.41,1.81,.123,.43,black);
    }
    for(const x of [-.98,.62,4.63,6.23])wheel(k,x,s*1.25,.745,s);
    box(k,2.58,1.12,s*1.39,2.37,.56,.34,steel);
    for(let i=0;i<8;i++)box(k,1.56+i*.292,1.12,s*1.58,.144,.52,.045,i%2?black:orange,[0,0,-.31]);
    box(k,2.46,1.56,s*1.60,9.6,.13,.18,black);
    for(let i=0;i<12;i++)lamp(k,-1.86+i*.78,1.57,s*1.697,.25,.042,.025,i%3?'#98c9b5':warm);
    lamp(k,7.2,1.43,s*1.21,.19,.26,.35,'#ef7344');
  }
  for(const [i,x] of BAY_X.entries()){
    box(k,x,1.66,0,4.17,.24,2.9,black);
    for(const s of sides){
      box(k,x,2.57,s*1.51,4.24,1.87,.125,i?steel:teal);
      box(k,x+s*2.059,2.57,0,.137,1.87,3.06,steel);
      box(k,x,3.54,s*1.52,4.4,.13,.23,silver);
      box(k,x+s*2.1,3.54,0,.17,.14,3.24,silver);
      box(k,x,2,s*1.59,4.21,.23,.08,black);
      for(let j=0;j<=6;j++){
        const p=x-2.04+j*.68;
        box(k,p,2.57,s*1.60,.101,1.84,.12,silver);
        box(k,p,2.02,s*1.63,.16,.32,.12,steel);
      }
      // 分厢编号采用实体色块，远近机位共用。
      box(k,x,2.8,s*1.687,1.52,.93,.074,black);
      const digit=(cx,n)=>{
        const strokes=['abcdef','bc','abdeg'][n];
        for(const [id,dx,dy,w,h] of [['a',0,.29,.30,.06],['b',.14,.15,.06,.25],['c',.14,-.15,.06,.25],
          ['d',0,-.29,.30,.06],['e',-.14,-.15,.06,.25],['f',-.14,.15,.06,.25],['g',0,0,.30,.06]])
          if(strokes.includes(id))box(k,cx+dx*s,2.8+dy,s*1.737,w,h,.039,paper);
      };
      digit(x-.29*s,0);digit(x+.23*s,i+1);
      for(const p of [-1.68,1.68])box(k,x+p,3.04,s*1.58,.46,.14,.07,orange);
    }
  }
  return k.build();
}

// 田边接料斗连接斜带，出料口与当前厢同轴。只在装卸时出现。
function elevator(){
  const k=new Kit();
  skin(k,0,1.14,-5.6,3.65,1.38,2.82,teal);
  skin(k,0,2.06,-5.6,4.11,.65,3.06,paper);
  box(k,0,2.42,-5.6,3.93,.13,2.85,black);
  box(k,0,2.59,-5.6,3.8,.32,2.79,orange);
  for(const s of sides){
    box(k,0,2.84,-5.6+s*1.45,4.22,.64,.18,steel);
    box(k,s*2.02,2.84,-5.6,.18,.64,3.08,steel);
    for(const x of [-1.25,1.25])wheel(k,x,-5.6+s*1.36,.67,s);
    for(const z of [-6.8,-4.4]){
      box(k,s*1.91,1.24,z,.17,2.44,.21,steel);
      box(k,s*1.91,.095,z,.57,.16,.55,black);
    }
    box(k,s*.70,4.05,-2.42,.15,.56,5.64,orange,[-.47,0,0]);
    box(k,s*.70,4.36,-2.56,.16,.08,5.64,silver,[-.47,0,0]);
    box(k,s*.697,3.4,-3.68,.18,3.46,.18,steel);
    lamp(k,s*.66,5.57,.02,.18,.15,.21,warm);
  }
  box(k,0,4.024,-2.42,1.32,.23,5.64,black,[-.47,0,0]);
  for(let j=0;j<15;j++)box(k,0,3.04+j*.157,-4.79+j*.31,1.27,.08,.062,silver,[-.47,0,0]);
  skin(k,0,5.25,-.04,1.55,.63,.99,teal);
  box(k,0,4.87,.03,1.23,.4,.75,steel);
  lamp(k,0,5.27,.469,1.25,.079,.02,'#affff4');
  return k.build();
}
const cargo={
  tuber:['#c09056',.123,.77],lastika:['#a87350',.138,.74],feed_barley:['#e4b35f',.064,.48],
  soy:['#c7b071',.073,.82],cabbage:['#76a85d',.193,.90]
};
function mount(kit,materials,parent){
  const g=new THREE.Group();
  for(const [id,geo] of Object.entries(kit)){
    if(!geo)continue;
    const m=new THREE.Mesh(geo,materials[id]);
    m.castShadow=m.receiveShadow=id!=='emis';
    g.add(m);
  }
  parent.add(g);
  return g;
}

// 表面与短程料流采用同一个实例池。粒径仅用于示意，无逐粒库存。
function contents(parent,curved){
  const size=600;
  const paint=curved(new THREE.MeshStandardMaterial({roughness:.85}));
  const bed=new THREE.Mesh(new THREE.BoxGeometry(3.95,1,2.84),paint);
  const grains=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),paint,size);
  grains.frustumCulled=false;
  bed.receiveShadow=grains.receiveShadow=true;
  parent.add(bed,grains);
  const place=new THREE.Object3D();
  const tint=new THREE.Color();
  let seed=421;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const jitter=Array.from({length:size},(_,j)=>{
    tint.setScalar(.59+.55*rand());grains.setColorAt(j,tint);
    return [rand(),rand(),rand(),rand()];
  });
  let cache='';
  return (lot,slot,fill,elapsed)=>{
    bed.visible=grains.visible=!!lot && fill>0;
    if(!lot){cache='';return;}
    const k=lot.id+'/'+lot.crop+'/'+elapsed;
    if(cache===k)return;
    cache=k;
    const [col,r,squash]=cargo[lot.crop];
    paint.color.set(col);
    const cx=BAY_X[slot],top=1.79+fill*(1.56-.4*r);
    bed.position.set(cx,(1.73+top)*.5,0);
    bed.scale.y=top-1.73;
    let count=0;
    function scatter(x,y,z,a,b){
      const scale=r*(.87+.24*b);
      place.position.set(x,y,z);
      place.rotation.set(.32*b,a*6.28,.21*a);
      place.scale.set(scale*1.2,scale*squash,scale);
      place.updateMatrix();
      grains.setMatrixAt(count++,place.matrix);
    }
    const nx=lot.crop==='cabbage'?10:25,nz=lot.crop==='cabbage'?8:19;
    for(let i=0;i<nx*nz;i++){
      const [a,b,c,e]=jitter[i];
      const x=((i%nx+.32+.36*a)/nx-.5)*3.85,z=((Math.floor(i/nx)+.38+.24*b)/nz-.5)*2.76;
      scatter(cx+x,top+r*.6*c+.094*Math.max(0,1-x*x*.26-z*z*.53),z,a,e);
    }
    if(elapsed>.05 && elapsed<.95){
      const n=lot.crop==='cabbage'?9:96;
      for(let i=0;i<n;i++){
        const [a,b,c,e]=jitter[size-1-i];
        const u=(a+elapsed*15)%1;
        scatter(cx+(b-.5)*(.8+u*.36),4.73-(4.73-top)*u*u,(c-.5)*(.5+u*.38),c+u,e);
      }
    }
    grains.count=count;
    grains.instanceMatrix.needsUpdate=true;
  };
}


// 前沿卷收的保温帘，后沿是回风箱。合拢是操作反馈，不能推进农场时间。
function coldHood(parent,materials){
  const ice='#b2d1d6',blue='#387a90',cyan='#83efff';
  const kit=new Kit();
  for(const s of sides){
    box(kit,0,.018,s*1.59,4.4,.105,.24,black);
    box(kit,s*2.105,.105,0,.185,.28,3.34,ice);
    box(kit,s*2.015,.19,0,.045,.065,3.18,black);
    box(kit,0,.123,s*1.62,4.37,.13,.115,blue);
    lamp(kit,0,.119,s*1.685,2.08,.034,.022,cyan);
    for(const x of [-1.82,1.82]){
      box(kit,x,-.065,s*1.68,.21,.52,.09,steel);
      box(kit,x,-.085,s*1.741,.115,.21,.05,orange);
    }
    for(let i=0;i<6;i++)box(kit,s*2.11,.25,.12+i*.2,.14,.02,.085,i%2?black:orange);
  }
  // 风机舱、两排翅片与可更换的压缩机芯。
  skin(kit,0,.285,-.97,4.08,.48,1.3,ice);
  skin(kit,0,.27,-.28,3.87,.32,.16,blue);
  box(kit,0,.252,-.19,3.51,.2,.035,black);
  for(let i=0;i<31;i++)box(kit,-1.68+i*.112,.25,-.164,.022,.171,.02,silver,[0,.25,0]);
  skin(kit,0,.535,-.975,.62,.26,1.19,steel);
  box(kit,0,.68,-1.09,.48,.04,.65,black);
  for(let i=0;i<5;i++)box(kit,0,.706,-1.33+i*.125,.41,.036,.04,blue);
  lamp(kit,0,.68,-.6,.37,.048,.083,cyan);
  for(const s of sides){
    const x=s*.973;
    kit.cyl('light',.577,.577,.083,[x,.552,-.96],zero,steel,40);
    kit.cyl('dark',.514,.514,.018,[x,.601,-.96],zero,black,40);
    for(let j=0;j<9;j++){
      const a=2*PI*j/9;
      box(kit,x+.294*Math.sin(a),.634,-.96+.294*Math.cos(a),.144,.043,.358,ice,[.15,a+.28,0]);
    }
    kit.cyl('light',.148,.148,.116,[x,.652,-.96],zero,blue,24);
    kit.cyl('light',.075,.075,.022,[x,.719,-.96],zero,orange,16);
    for(let j=-3;j<=3;j++){
      const dz=j*.134;
      box(kit,x,.757,-.96+dz,2*Math.sqrt(.539**2-dz**2),.022,.02,steel);
    }
    box(kit,s*1.789,.56,-.963,.284,.076,1.094,blue);
    for(let i=0;i<9;i++)box(kit,s*1.789,.604,-1.38+i*.105,.22,.025,.047,black);
  }
  const g=mount(kit.build(),materials,parent);
  const sheet=new Kit();
  box(sheet,0,0,0,4.012,.13,1.85,ice);
  for(let i=0;i<14;i++){
    const z=-.852+i*.131;
    box(sheet,0,.073,z,3.97,.025,.014,steel);
    for(const s of sides)box(sheet,s*1.57,.081,z+.057,.203,.017,.118,blue);
  }
  box(sheet,0,.079,0,.88,.038,.87,blue);
  for(let i=0;i<3;i++)box(sheet,0,.11,0,.65,.017,.052,paper,[0,i*PI/3,0]);
  const curtain=mount(sheet.build(),materials,g);
  const rail=new Kit();
  box(rail,0,0,0,4.05,.18,.12,steel);
  lamp(rail,0,.1,0,1.26,.036,.076,cyan);
  const end=mount(rail.build(),materials,g);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let tag=null,at;
  return board=>{
    const slot=board.bins.findIndex(l=>l.coldAt!=null);
    g.visible=slot>=0;
    if(slot<0){tag=null;return;}
    const id=board.bins[slot].id;
    if(id!==tag){
      tag=id;at=performance.now();
    }
    g.position.set(BAY_X[slot],3.6,0);
    const t=reduce.matches?1:Math.min(1,(performance.now()-at)/1280);
    const p=.034+.966*t*t*(3-2*t);
    curtain.scale.z=p;
    curtain.position.set(0,.08,1.53-.925*p);
    end.position.set(0,.121,1.53-1.85*p);
  };
}

export function sideStation(scene,materials,curved){
  let root,loader,heaps,light,hood;
  function build(){
    root=new THREE.Group();
    root.name='field-transfer';
    mount(trailer(),materials,root);
    loader=mount(elevator(),materials,root);
    heaps=BAY_X.map(()=>contents(root,curved));
    light=new THREE.PointLight('#ffdfa8',0,22,2);
    light.position.set(-1.9,7.3,4.4);
    root.add(light);
    scene.add(root);
  }
  return (board,day,field,length,night,show)=>{
    const v=field && show?sideView(board,day):null;
    if(!v){if(root)root.visible=false;return;}
    if(!root)build();
    const p=sideAnchor(field,length);
    root.visible=true;
    root.position.set(p.x,.03,p.z);
    light.intensity=62+night*196;
    if(!hood && board.bins.some(l=>l.coldAt!=null))hood=coldHood(root,materials);
    hood?.(board);
    loader.visible=!v.done;
    loader.position.x=BAY_X[v.slot];
    for(const [i,draw] of heaps.entries())draw(board.bins[i],i,i===v.slot?v.fill:1,i===v.slot?v.elapsed:1);
  };
}
