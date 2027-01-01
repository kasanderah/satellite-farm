// 加工车间正交检视。尺寸是示意比例，机架、工件、管线和灯带均由参数构建。
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function makeWorkshop(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-10,10,6,-6,.1,100);
  const polar=Math.PI/2, tau=Math.PI*2;
  const metal=0x789095, white=0xe1e6df, orange=0xe46d35, cream=0xdcb771;
  const coal=0x273840, dark=0x14242e, steel=0x47616d, silver=0xb0c1c0, teal=0x327e83;
  const mats=new Map(), bins=new Map();
  const work=new T.Group(), rotor=new T.Group(), belt=new T.Group(), press=new T.Group();
  rotor.position.set(-.63,2.12,.28);
  const dial=new T.MeshBasicMaterial({color:0x617978}), stripe=new T.MeshBasicMaterial({color:0x8ce6d1});
  function add(geo,c,x,y,z,rx=0,ry=0,rz=0,g=work){
    if (!bins.has(g)) bins.set(g,new Map());
    const meshes=bins.get(g);
    if (!meshes.has(c)) meshes.set(c,[]);
    if (geo.index) geo=geo.toNonIndexed();
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    meshes.get(c).push(geo);
  }
  const box=(x,y,z,w,h,d,c,group,rx=0,ry=0,rz=0)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz,group);
  const cyl=(x,y,z,r,h,c,axis='y',group,base=r,n=32)=>add(new T.CylinderGeometry(r,base,h,n),c,x,y,z,axis==='z'?polar:0,0,axis==='x'?polar:0,group);
  function tube(points,r,c){
    const nodes=points.map(p=>new T.Vector3(...p));
    for(let i=1;i<nodes.length;i++){
      const prev=nodes[i-1], end=nodes[i];
      const delta=end.clone().sub(prev), mid=end.clone().lerp(prev,.5);
      const geo=new T.CylinderGeometry(r,r,delta.length(),12);
      geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));
      add(geo,c,mid.x,mid.y,mid.z);
      if(i<nodes.length-1) add(new T.SphereGeometry(r,12,8),c,end.x,end.y,end.z);
    }
  }
  // 分块托架、作业边线、地脚与检修护栏。
  box(0,-.21,0,14.8,.38,5.9,dark);
  for(let i=0;i<10;i++)for(let j=0;j<4;j++)box(-6.66+i*1.48,.01,-2.22+j*1.48,1.45,.06,1.45,steel);
  for(const z of [-2.93,2.93]){
    box(0,-.05,z,14.8,.22,.1,metal);
    box(0,.05,z*.9,14.3,.018,.045,cream);
    for(let j=0;j<10;j++){
      const x=-6.65+j*1.48;
      box(x,-.21,z,.92,.23,.13,coal);
      box(x,-.05,z*1.023,.39,.075,.014,j%3?white:orange);
      box(x,-.46,z*.79,.72,.14,.67,coal);
    }
  }
  for(let j=0;j<20;j++) box(-6.8+j*.715,.057,2.73,.15,.01,.22,orange,work,0,.45);
  for(const x of [-6.8,-4,-2,0,2,4,6.8]){
    cyl(x,.58,-2.65,.043,1.05,cream);
    box(x,.1,-2.65,.23,.17,.22,coal);
  }
  for(const y of [.8,1.1])cyl(0,y,-2.65,.045,13.65,cream,'x');
  // 左侧给料斗与观察窗。
  const hx=-5.42;
  for(const x of [hx-1,hx+1]) for(const z of [-.8,1.21]){
    box(x,.23,z,.45,.42,.45,coal);
    box(x,1.5,z,.158,2.8,.158,silver);
    box(x,.54,z,.195,.24,.195,orange);
  }
  cyl(hx,2.15,.2,1.22,1.42,metal,'y',work,.32);
  cyl(hx,1.24,.2,.32,.50,coal);
  cyl(hx,3.55,.2,1.18,1.43,white);
  for(const y of [2.84,4.26,4.4])cyl(hx,y,.2,1.255,.1,steel);
  cyl(hx,3.93,.2,1.21,.28,orange);
  cyl(hx,4.36,.2,1.13,.28,metal,'y',work,1.21);
  cyl(hx,4.57,.2,.42,.21,coal);
  cyl(hx,4.7,.2,.48,.09,silver);
  for(let j=0;j<12;j++){
    const a=tau*j/12;
    cyl(hx+1.16*Math.cos(a),4.47,.2+1.16*Math.sin(a),.046,.08,silver);
  }
  box(hx,3.32,1.377,.46,.68,.072,coal);
  for(let i=0;i<5;i++) box(hx,3.1+.11*i,1.43,.3,.053,.024,i<3?dial:metal);
  tube([[hx,1.21,.2],[-3.71,1.21,.2],[-3.71,2.14,.2],[-2.4,2.14,.2]],.237,silver);
  for(const x of [-4.9,-4.1])cyl(x,1.21,.2,.31,.13,steel,'x');
  for(let i=0;i<2;i++) {
    const z=-1.24+i*.32;
    tube([[hx,3.98,-.65],[hx,4.08,z],[-3.38,4.08,z],[-3.38,2.17,z],[-3.38,2.17,.27]],.076,i?orange:silver);
  }
  // 中段滚筒，轴承和外部支架保持静止。
  box(-.63,.24,.2,5.08,.41,3.18,coal);
  for(const x of [-2.45,1.19]){
    box(x,.98,.28,.33,1.41,2.54,metal);
    box(x,.62,.28,.42,.27,2.71,orange);
    cyl(x,2.12,.28,1.3,.26,steel,'x');
    cyl(x+(x<0?-.17:.17),2.12,.28,1.19,.13,silver,'x');
    cyl(x+(x<0?-.3:.3),2.12,.28,.72,.18,coal,'x');
  }
  cyl(0,0,0,1.196,3.46,white,'x',rotor,1.196,56);
  for (const x of [-1.52,-1.25,-.52,.52,1.25,1.52]) cyl(x,0,0,1.226,.055,metal,'x',rotor);
  for(const x of [-1.03,1.03])cyl(x,0,0,1.218,.3,orange,'x',rotor);
  for(let i=0;i<12;i++){
    const a=i*tau/12,s=Math.sin(a),c=Math.cos(a);
    box(0,1.199*c,1.199*s,.99,.036,.045,metal,rotor,a);
    for (const x of [-1.38,1.38])box(x,1.206*c,1.206*s,.145,.036,.103,coal,rotor,a);
  }
  for(const y of [.71,1.14])tube([[-2.87,.31,1.86],[-2.87,y,1.86],[1.61,y,1.86],[1.61,.31,1.86]],.041,cream);
  for(const x of [-1.75,-.63,.49])cyl(x,.64,1.86,.043,1.00,cream);
  box(-.67,.55,1.87,1.21,.54,.081,coal);
  box(-.67,.65,1.92,.9,.064,.012,stripe);
  for(let i=0;i<8;i++)box(-1.05+i*.111,.46,1.92,.065,.107,.012,silver);
  // 背面的两只压力罐和循环回路。
  for(const x of [-1.84,-.18]){
    cyl(x,2,-1.69,.64,3.86,teal);
    for(const y of [.43,2.03,3.66])cyl(x,y,-1.69,.685,.115,silver);
    cyl(x,4.07,-1.69,.27,.32,metal,'y',work,.64);
    cyl(x,4.3,-1.69,.22,.21,coal);
    tube([[x,4.32,-1.69],[x,4.62,-1.69],[1.93,4.62,-1.69],[1.93,1.7,-1.69],[1.93,1.7,0]],.079,silver);
  }
  for(const x of [-.43,1.29,1.93])cyl(x,4.62,-1.69,.123,.074,orange,'x');
  // 右侧灌装门架与成品输送带。
  box(2.61,1.84,-.28,1.88,3.62,1.87,coal);
  for(const x of [1.86,3.4]){
    box(x,2.03,.42,.29,3.88,2.19,white);
    box(x,3.62,.43,.32,.26,2.22,orange);
    box(x,1.67,1.57,.15,2.19,.15,steel);
  }
  box(2.62,3.93,.42,1.93,.29,2.18,metal);
  box(2.63,3.26,1.45,1.21,1.03,.16,steel);
  box(2.63,3.3,1.56,.96,.64,.079,dark);
  box(2.63,3.43,1.61,.8,.145,.034,dial);
  for(let i=0;i<7;i++)box(2.29+.11*i,3.14,1.61,.06,.14,.022,i===6?orange:silver);
  cyl(2.75,2.26,.67,.236,1,silver);
  cyl(2.75,1.73,.67,.32,.23,orange);
  cyl(3.36,4.56,-.25,.078,1,dark);
  for(let j=0;j<3;j++)cyl(3.36,4.72-j*.15,-.25,.13,.131,j===0?dial:steel);
  for(let j=0;j<7;j++)box(2.61,4.12,-.35+j*.159,1.02,.09,.084,coal);
  for (let i=0;i<2;i++){
    box(5.22,.88,.18+i*1.53,3.98,.24,.125,silver);
    for(const x of [3.98,5.19,6.65]){
      box(x,.47,.24+i*1.43,.171,.85,.16,steel);
      box(x,.12,.24+i*1.43,.31,.22,.31,coal);
    }
  }
  for(let i=0;i<17;i++)cyl(3.36+.232*i,.88,.93,.116,1.5,coal,'z');
  // 榨油工序两种出货容器。压粕箱靠近卸料口，外侧为带液位窗的集油桶。
  box(4.32,1.39,.93,1.31,.80,1.24,teal,press);
  for(const y of [1.05,1.73])box(4.32,y,.93,1.39,.1,1.28,silver,press);
  for(let j=0;j<6;j++)box(3.82+j*.2,1.39,1.57,.06,.5,.06,steel,press);
  box(4.32,1.82,.93,1.10,.11,1.01,cream,press);
  for(const x of [5.57,6.55]){
    cyl(x,1.69,.92,.448,1.38,white,'y',press);
    for(const h of [1.05,1.26,2.13,2.37])cyl(x,h,.92,.47,.075,steel,'y',press);
    cyl(x,2.43,.92,.36,.06,metal,'y',press);
    cyl(x+.15,2.50,.95,.12,.10,orange,'y',press);
    box(x,1.70,1.369,.25,.78,.05,coal,press);
    box(x,1.61,1.40,.13,.52,.02,0xf4ac35,press);
    for(let i=0;i<4;i++)box(x+.05,1.43+i*.17,1.417,.083,.02,.014,white,press);
  }
  for(let i=0;i<3;i++){
    const x=3.49+1.2*i;
    box(x,1.353,.92,1.02,.706,1.03,metal,belt);
    box(x,1.716,.92,1.065,.091,1.095,white,belt);
    for(const a of [-.38,.38])box(x+a,1.413,.92,.084,.72,1.11,coal,belt);
    box(x,1.31,1.448,.42,.15,.05,stripe,belt);
  }
  box(5.01,1.46,-1.54,2.35,2.77,1.41,white);
  box(5.01,1.51,-.8,2.24,2.49,.09,metal);
  for(let i=0;i<11;i++)box(5,1.27+.117*i,-.734,1.84,.072,.082,coal);
  for(const x of [4.47,5.56]){
    cyl(x,2.925,-1.52,.474,.15,coal);
    for(let j=1;j<=3;j++)add(new T.TorusGeometry(.117*j,.02,6,26),silver,x,3.003,-1.52,polar);
    for(let j=0;j<3;j++)box(x,3.036,-1.52,.829,.025,.025,silver,work,0,Math.PI*j/3);
    cyl(x,3.034,-1.52,.111,.039,orange);
  }
  tube([[5.75,2.81,-2],[5.75,3.58,-2],[2.45,3.58,-2],[2.45,3.58,-.38]],.124,orange);
  // 固定件按材质合批，转子和输送组件分别保留自己的局部坐标。
  for(const [group,meshes] of bins) {
    for (const [color,parts] of meshes){
      if(!mats.has(color))mats.set(color,color.isMaterial ? color : new T.MeshStandardMaterial({color,roughness:.68,metalness:.12}));
      const merged=mergeGeometries(parts);
      for(const p of parts)p.dispose();
      const m=new T.Mesh(merged,mats.get(color));
      m.castShadow=m.receiveShadow=true;
      group.add(m);
    }
    scene.add(group);
  }
  bins.clear();
  scene.add(new T.HemisphereLight(0xe2f2ff,0x8196ae,1.65));
  const key=new T.DirectionalLight(0xfff1dc,2.5);
  key.position.set(-5,12,6);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.2,far:35});
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.016;
  scene.add(key);
  const rim=new T.DirectionalLight(0xc3edff,2.1);
  rim.position.set(3,6,-10);
  scene.add(rim);
  let yaw=.51, pitch=.46, drag=null, w=0,h=0,dirty=true,last=-1;
  canvas.onpointerdown=e=>{
    drag={x:e.clientX,y:e.clientY,yaw,pitch};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    yaw=drag.yaw-(e.clientX-drag.x)*.008;
    pitch=Math.max(.14,Math.min(1.47,drag.pitch+(e.clientY-drag.y)*.008));
    dirty=true;
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  const reset=()=>{yaw=.51;pitch=.46;dirty=true;};
  function draw(job, state, day, next, selected){
    const x=canvas.clientWidth,y=canvas.clientHeight;
    if(!x||!y)return;
    if(x!==w||y!==h){
      w=x;h=y;
      renderer.setSize(w,h,false);
      dirty=true;
    }
    const progress=job?Math.max(0,Math.min(1,(day-job.startedAt)/(job.doneAt-job.startedAt))):0;
    const stamp=[job?.recipe,state,progress,next,selected].join('/');
    if(stamp===last&&!dirty)return;
    last=stamp;dirty=false;
    const a=w/h;
    const half=Math.max(8.82/a,(Math.abs(Math.sin(yaw))*5.85+Math.abs(Math.cos(yaw))*2.73)*Math.sin(pitch)+2.25*Math.cos(pitch)+.92+Math.max(0,Math.abs(Math.sin(yaw))-.55)*.87);
    camera.left=-a*half;camera.right=a*half;
    camera.top=half;camera.bottom=-half;
    camera.position.set(23*Math.sin(yaw)*Math.cos(pitch),2+23*Math.sin(pitch),23*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(0,2,0);
    camera.updateProjectionMatrix();
    dial.color.setHex(job?0x76ffd0:next?0xffb752:state==='ready'?0x91c6d1:0x45575c);
    stripe.color.setHex(job?.recipe==='soy-press'?0xe2b360:job?.recipe==='lastika-dry'?0x77d4fa:job?.recipe==='barley-feed'?0xffc969:0x91ead7);
    rotor.rotation.x=-progress*tau*4;
    // 每个工序往复定位，避免空箱在端头跳回。
    belt.position.x=-.18+.55*Math.sin(progress*4*tau-Math.PI/2);
    press.visible=(job?job.recipe:selected)==='soy-press';
    press.position.x=job?-.08+.08*Math.cos(progress*tau*3):0;
    belt.visible=!!job&&!press.visible;
    renderer.render(scene,camera);
  }
  return {draw,reset};
}
