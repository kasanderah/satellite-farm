// 双层叶菜架。灯条、托盘、歧管与弯曲叶面全部由尺寸和株序生成。
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const TAU=2*Math.PI;
const bins=[3.08,.72];
const beds=Array.from({length:24},(_,k)=>[-4.08+k%8*1.01,.98-Math.floor(k/8)*.98]);
const ink=0x192c36,frame=0x465e68,frost=0xc6d4d1,iron=0x728c92,ochre=0xee8c42,mint=0x408c88;

function rosette(){
  const xyz=[],colors=[],faces=[];
  for(let i=0;i<11;i++){
    const angle=i*2.39996, a=Math.sin(angle), b=Math.cos(angle);
    const base=xyz.length/3, k=i/10;
    for(let j=0;j<=16;j++){
      const t=j/16, u=t*(.61-.45*k);
      const r=u*(1-.4*k*t);
      for(let m=-4;m<=4;m++){
        const f=m===0?0:Math.sign(m)*[0,.064,.45,.82,1][Math.abs(m)];
        const wr=Math.sin(18*t+2.5*f+i)*f*f*t*(1-t**6);
        const v=f*Math.pow(Math.sin(Math.PI*t**1.42),.42)*(.22-.073*k)*(1+.13*wr);
        const y=t*(.32+.47*k)+Math.sin(t*3.14)*(.115-.07*k)+.089*f*f*Math.sin(Math.PI*t)+.04*wr;
        xyz.push(r*a+v*b,y,r*b-v*a);
        const c=new T.Color(0x245548).lerp(new T.Color(i%2?0x95c451:0x62ad52),.17+t*.55+k*.25);
        if(m===0)c.lerp(new T.Color(0xe3f6c2),.83*(1-.65*t));
        if(t<.41)c.lerp(new T.Color(0xdef1bd),(.41-t)*1.82);
        c.multiplyScalar(.58+.46*t+.13*k+.13*wr);
        colors.push(c.r,c.g,c.b);
        if(j&&m>-4){
          const n=base+j*9+m+4;
          faces.push(n-10,n-1,n,n-10,n,n-9);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(faces);g.computeVertexNormals();
  return g;
}

function buildModel(){
  const group=new T.Group(),parts=new Map();
  const lit=[0,1].map(()=>new T.MeshBasicMaterial());
  const led=new T.MeshBasicMaterial({color:0xaaf4e5});
  function add(g,x,y,z,c,rx=0,ry=0,rz=0){
    if(!parts.has(c))parts.set(c,[]);
    if(g.index)g=g.toNonIndexed();
    parts.get(c).push(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z));
  }
  const box=(x,y,z,w,h,d,c,rz=0)=>add(new T.BoxGeometry(w,h,d),x,y,z,c,0,0,rz);
  const cyl=(x,y,z,r,h,c,axis='y')=>add(new T.CylinderGeometry(r,r,h,20),x,y,z,c,axis==='z'?TAU/4:0,0,axis==='x'?TAU/4:0);
  const plate=(x,y,z,w,h,s,bg,fg)=>{
    const canvas=document.createElement('canvas');
    canvas.width=384;canvas.height=96;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,384,96);
    ctx.fillStyle=fg;ctx.font='bold 72px monospace';ctx.textAlign='center';ctx.fillText(s,192,74);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    m.position.set(x,y,z);group.add(m);
  };
  // 检修走台、计量尺、底部回液管。
  box(0,.04,0,10.82,.24,4.32,ink);
  for(let i=0;i<10;i++)box(-4.85+i*1.077,.171,0,1.059,.03,4.2,frame);
  for(const s of [-1,1]){
    box(0,.191,s*2.03,10.58,.012,.048,ochre);
    box(s*5.23,.191,0,.043,.012,4.08,ochre);
    for(let i=0;i<6;i++)box(-4.7+i*1.86,.025,s*2.16,.71,.097,.03,iron);
  }
  for(let i=0;i<55;i++)box(-4.45+i*.146,.19,1.91,.017,.024,i%5===0?.21:.07,frost);
  for(const x of [-4.72,3.66]){
    for(const z of [-1.57,1.57]){
      box(x,2.88,z,.176,5.4,.18,iron);
      box(x,2.82,z+.092,.05,5.3,.02,ink);
      box(x,.32,z,.32,.29,.33,frame);
      box(x,5.41,z,.28,.25,.27,ochre);
      for(let y=.55;y<5.37;y+=.59)box(x,y,z,.218,.046,.234,frost);
    }
    for(let i=0;i<2;i++)box(x,1.56+2.35*i,0,.12,.12,3.22,iron);
  }
  for(const y of [.35,.54])cyl(-.3,y,-.58,.077,9.5,y>.4?mint:iron,'x');
  for(let i=0;i<2;i++){
    const y=bins[i];
    box(-.52,y-.055,0,8.35,.26,3.08,ink);
    for(const s of [-1,1]){
      box(-.52,y,s*1.54,8.23,.22,.06,frost);
      box(-.52,y-.14,s*1.54,8.25,.09,.07,frame);
      box(-.52,y+2.036,s*1.54,8.27,.12,.095,iron);
    }
    for(let j=-1;j<=1;j++){
      box(-.52,y+.066,j*.98,8,.128,.92,iron);
      box(-.52,y+.121,j*.98,7.95,.025,.85,frost);
    }
    for(const [x,z] of beds){
      cyl(x,y+.149,z,.254,.03,frame);
      cyl(x,y+.17,z,.203,.036,ink);
    }
    for(let j=0;j<8;j++){
      const x=-4.08+1.01*j;
      box(x,y,1.586,.9,.12,.024,iron);
      box(x-.27,y,1.602,.18,.076,.013,ink);
      for(let v=0;v<3;v++)box(x+.21+v*.056,y,1.6,.022,.089,.02,frame);
    }
    plate(-4.069,y+.01,1.626,.96,.23,i?'B  02':'A  01','#17282e','#c5e9df');
    // 贯通灯条与电源侧汇流排。
    for(let j=-2;j<=2;j++){
      const z=j*.686;
      box(-.53,y+2.005,z,8.27,.104,.194,frame);
      box(-.53,y+1.931,z,7.96,.062,.151,lit[i]);
      box(-.53,y+2.062,z,7.93,.026,.082,iron);
      for(const x of [-4.5,3.45])box(x,y+2,z,.17,.15,.223,frost);
    }
    for(const x of [-4.1,-1.64,1.24,3.16])box(x,y+2.11,0,.12,.092,3.25,frost);
    box(-.53,y+1.99,1.6,7.94,.06,.028,lit[i]);
    box(3.68,y+1.8,1.672,.245,.46,.092,ink);
    for(let j=0;j<3;j++)box(3.68,y+1.69+j*.109,1.73,.146,.068,.012,lit[i]);
    cyl(-4.99,y+.086,-.2,.094,1.2,iron,'x');
    cyl(-4.976,y+.14,.18,.12,.297,ochre);
    box(3.99,y+.21,.54,.67,.17,.21,mint);
  }
  for(const z of [-.94,.18]){
    cyl(-4.99,2.74,z,.095,4.94,z<0?iron:mint);
    for(let y=.47;y<5.31;y+=.75)cyl(-4.99,y,z,.126,.084,frost);
  }
  // 右侧驱动柜、回路仪表与排风机。
  box(4.53,2.58,0,1.29,4.72,2.83,ink);
  for(let i=0;i<2;i++){
    const y=1.4+i*2.31;
    box(4.55,y,1.425,1.11,2.2,.092,iron);
    box(5.187,y,-.05,.08,2.21,2.61,frame);
    box(4.08,y,1.49,.07,1.99,.03,ochre);
    for(let j=0;j<8;j++)box(4.63,y-.88+j*.082,1.489,.78,.042,.034,ink);
    for(let j=0;j<11;j++)box(5.241,y-.88+j*.142,-.15,.06,.078,1.93,ink);
    box(4.65,y+.466,1.49,.77,.81,.093,ink);
    for(let j=0;j<4;j++)box(4.47+.034*j,y+.228+.118*j,1.543,.207+.068*j,.047,.017,j===3?ochre:lit[1-i]);
    cyl(4.87,y+.273,1.535,.081,.104,iron,'z');
  }
  plate(4.56,4.768,1.52,1.06,.25,'L / 02','#ebac66','#16242b');
  for(let j=0;j<2;j++){
    const z=-.69+1.35*j;
    cyl(4.54,4.982,z,.558,.188,frame);
    cyl(4.54,5.086,z,.474,.035,ink);
    for(let q=1;q<5;q++)add(new T.TorusGeometry(.102*q,.014,6,28),4.54,5.12,z,iron,TAU/4);
    for(let m=0;m<4;m++)add(new T.BoxGeometry(.869,.027,.025),4.54,5.142,z,iron,0,m*TAU/8);
    cyl(4.54,5.16,z,.1,.052,ochre);
  }
  box(5.08,5.16,1.13,.076,.5,.074,ink);
  cyl(5.08,5.488,1.13,.093,.21,led);
  for(const [color,geos] of parts){
    const mat=color.isMaterial?color:new T.MeshStandardMaterial({color,metalness:.21,roughness:.62});
    const mesh=new T.Mesh(mergeGeometries(geos),mat);
    for(const g of geos)g.dispose();
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  const leaf=rosette(), dummy=new T.Object3D();
  const plants=bins.map(()=>{
    const p=new T.InstancedMesh(leaf,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82}),beds.length);
    p.frustumCulled=false;p.receiveShadow=true;p.castShadow=true;group.add(p);return p;
  });
  const lamps=bins.map(y=>[-2.62,1.57].map(x=>{
    const lamp=new T.PointLight(0xd0fff4,0,3.3,1.65);
    lamp.position.set(x,y+1.71,.25);group.add(lamp);return lamp;
  }));
  function light(rows){
    for(const {i,power,progress,due} of rows){
      lit[i].color.setHex(!power?0x314551:power<1?0x68c7c4:0xe3fff2);
      for(const lamp of lamps[i])lamp.intensity=power*7.3;
      const crop=plants[i];
      crop.visible=due!==null;
      if(!crop.visible)continue;
      beds.forEach(([x,z],k)=>{
        const s=(.31+.837*Math.sqrt(progress))*(.98+.098*Math.sin(33*k+i*7));
        dummy.position.set(x,bins[i]+.182,z);
        dummy.rotation.y=k*2.392+i;
        dummy.scale.set(s,s*(.85+.75*progress),s);
        dummy.updateMatrix();
        crop.setMatrixAt(k,dummy.matrix);
      });
      crop.instanceMatrix.needsUpdate=true;
    }
  }
  return {group,light};
}

export function makeRack(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-10,10,6,-6,.1,100);
  const model=buildModel();
  scene.add(model.group,new T.HemisphereLight(0xe3f7ff,0x6a8897,1.57));
  const key=new T.DirectionalLight(0xfff4d9,2.09);
  key.position.set(-6,11,5);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:33});
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.016;
  const rim=new T.DirectionalLight(0xc1edff,2.24);
  rim.position.set(4,6,-6);scene.add(key,rim);
  let yaw,pitch,drag,dirty=true,w,h,last,focus;
  function reset(level=null){focus=level;yaw=level===null ? .39 : .25;pitch=level===null ? .205 : .194;dirty=true;}
  reset();
  canvas.onpointerdown=e=>{
    drag={x:e.clientX,y:e.clientY,yaw,pitch};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    yaw=drag.yaw-(e.clientX-drag.x)*.008;
    pitch=Math.max(.032,Math.min(1.42,drag.pitch+(e.clientY-drag.y)*.006));
    dirty=true;
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  function draw(rows){
    const x=canvas.clientWidth,y=canvas.clientHeight;
    if(!x||!y)return;
    if(x!==w||y!==h){w=x;h=y;renderer.setSize(w,h,false);dirty=true;}
    const tag=rows.map(t=>[t.due,t.power,t.progress.toFixed(4)]).join('/');
    if(tag!==last){model.light(rows);dirty=true;last=tag;}
    if(!dirty)return;
    dirty=false;
    const a=w/h, s=Math.abs(Math.sin(yaw)), c=Math.abs(Math.cos(yaw));
    const half=focus===null?Math.max((5.48*c+2.21*s+.46)/a,(5.47*s+2.21*c)*Math.sin(pitch)+2.82*Math.cos(pitch)+.26):Math.max(1.21,2.18/a);
    const mid=focus===null?2.77:bins[focus]+.97;
    camera.left=-a*half;camera.right=a*half;
    camera.top=half;camera.bottom=-half;
    camera.position.set(24*Math.sin(yaw)*Math.cos(pitch),mid+24*Math.sin(pitch),24*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(0,mid,0);camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  return {draw,reset};
}

// 环面远景只保留排架、走道、端部机柜和灯路，避免远距离逐株绘制。
export function deckRack(){
  const group=new T.Group(), top=new T.MeshBasicMaterial(), bottom=new T.MeshBasicMaterial();
  const layers=new Map();
  function slab(c,x,y,z,w,h,d){
    if(!layers.has(c))layers.set(c,[]);
    layers.get(c).push(new T.BoxGeometry(w,h,d).translate(x,y,z));
  }
  slab(ink,0,.21,0,146,.4,122);
  for(let i=-2;i<=2;i++){
    const z=i*23;
    slab(frame,0,.88,z,127,1,14);
    for(const x of [-62,-31,0,31,62])slab(iron,x,5,z,1.1,9,13);
    for(const x of [-67,67])slab(ochre,x,4.7,z,6,8.7,14);
    for(const [k,lamp] of [top,bottom].entries()){
      const y=k===0?6.1:1.7;
      slab(frost,0,y,z,125,.5,12);
      for(const offset of [-4,0,4])slab(lamp,0,y+3.47,z+offset,125,.42,1.49);
    }
  }
  for(const [c,parts] of layers){
    const m=new T.Mesh(mergeGeometries(parts),c.isMaterial?c:new T.MeshLambertMaterial({color:c}));
    for(const g of parts)g.dispose();
    m.frustumCulled=false;group.add(m);
  }
  return {group,paint(rows){for(const r of rows)[top,bottom][r.i].color.setHex(r.power===1?0xc1ffdc:r.power?0x79c8c1:0x465963);}};
}
