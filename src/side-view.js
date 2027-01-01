import { HAUL } from './haul.js';
import { DAY_SECONDS } from './world-clock.js';

// 案头库存按整批登记，车边的在厢量只用于观察。没有第二份可销售库存。
export const BAY_X=[.18,4.68];
export const SITE_SPEED=24;
export const atSide=b=>!!b?.bins.length && (b.phase==='load'||b.phase==='choose');
export function sideView(b,day){
  if(!atSide(b))return null;
  const slot=b.bins.length-1;
  const lot=b.bins[slot];
  const elapsed=Math.max(0,Math.min(1,(day-lot.t)/HAUL.side));
  const done=b.phase==='choose';
  // 开闸前接驳，结束前最后一批过秤。装料段与动画读取同一个世界时间。
  const fill=done?1:Math.max(0,Math.min(1,(elapsed-.05)/.9));
  return {slot,lot,elapsed,fill,done,loaded:Math.floor(fill*lot.liters+1e-8),
    seconds:done?0:Math.max(0,(b.due-day)*DAY_SECONDS),close:b.close};
}

export function sideAnchor(field,length){
  return {x:field.x0+length*.5,z:field.z0+Math.min(16,length*.25)};
}

export function sidePose(anchor,index,slot,aspect){
  const bay=BAY_X[slot];
  const [tx,ty,tz,yaw,pitch,d]=[
    [-.1,2,-.65,-.53,.38,24],
    [bay,2.65,-1.05,.43,.78,14],
    [-3.4,1.85,0,-.96,.17,16]
  ][index];
  const span=d*Math.max(1,1.56/Math.max(.55,aspect));
  const lx=anchor.x+tx,lz=anchor.z+tz;
  return {lx,ly:ty,lz,x:lx+Math.sin(yaw)*Math.cos(pitch)*span,y:ty+Math.sin(pitch)*span,
    z:lz+Math.cos(yaw)*Math.cos(pitch)*span,fov:33,near:.16};
}
