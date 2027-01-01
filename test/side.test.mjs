import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyHaul,assignHaul,catchHarvest,sendHaul,haulBoard,settleHaul,HAUL } from '../src/haul.js';
import { sideView,sidePose,sideAnchor,atSide,SITE_SPEED } from '../src/side-view.js';
import { Scene } from 'three';
import { sideStation } from '../src/side-art.js';
import { DAY_SECONDS } from '../src/world-clock.js';

const lot=(id,t=4)=>({id,t,crop:'tuber',liters:80,listPrice:8000});
const batch=()=>{
  const s=emptyHaul();
  assignHaul(s,'all');
  catchHarvest(s,lot(1));
  return s;
};

test('空车、在途、签收以后不占用田边交接位',()=>{
  const s=emptyHaul();
  assert.equal(atSide(haulBoard(s,3)),false);
  assignHaul(s,'all');
  assert.equal(sideView(haulBoard(s,3),3),null);
  catchHarvest(s,lot(1));
  assert.ok(atSide(haulBoard(s,4)));
  sendHaul(s,'store',4.25);
  assert.equal(sideView(haulBoard(s,4.25),4.25),null);
  assert.equal(settleHaul(s,5).unload[0].liters,80);
  assert.equal(sideView(haulBoard(s,5),5),null);
});

test('侧卸进度读世界时间，暂停、回读与重绘都不改变整批库存',()=>{
  const s=batch(),before=structuredClone(s);
  let count=0;
  for(let i=0;i<=100;i++){
    const day=4+i/400;
    const view=sideView(haulBoard(s,day),day);
    assert.ok(view.loaded>=count && view.loaded<=80);
    count=view.loaded;
    assert.equal(view.done,i===100);
    if(i===50)assert.equal(view.loaded,40);
    const other=JSON.parse(JSON.stringify(s));
    assert.deepEqual(sideView(haulBoard(other,day),day),view);
  }
  assert.equal(count,80);
  assert.deepEqual(s,before);
  assert.equal(HAUL.side*DAY_SECONDS/SITE_SPEED,7.5);
});

test('第二厢开始时单独计量，第一厢保持已装，装卸期间不能提前发车',()=>{
  const s=batch();
  assert.equal(catchHarvest(s,lot(2,4.125)),false);
  assert.equal(catchHarvest(s,{...lot(3,5),crop:'soy',liters:120}),true);
  const b=haulBoard(s,5.125);
  assert.equal(sideView(b,5.125).slot,1);
  assert.equal(sideView(b,5.125).loaded,60);
  assert.equal(b.liters,200);
  assert.equal(sendHaul(s,'hub',5.125),false);
  assert.ok(sendHaul(s,'hub',5.25));
  assert.equal(sideView(haulBoard(s,5.25),5.25),null);
});

test('机位锚定当前地块，厢顶跟随接料厢，窄窗退远',()=>{
  const origin=sideAnchor({x0:20,z0:-70},80);
  assert.deepEqual(origin,{x:60,z:-54});
  const p=sidePose(origin,1,0,1.6),q=sidePose(origin,1,1,1.6);
  assert.ok(Math.abs(q.lx-p.lx-4.5)<1e-9);
  for(let i=0;i<3;i++){
    const a=sidePose(origin,i,1,1.6),b=sidePose(origin,i,1,.55);
    assert.ok(b.y>a.y && a.y>a.ly && a.near>0);
    assert.equal(a.lx,b.lx);
  }
});

test('五种载荷复用同一台挂车，暂停再进的料堆可复现，离站隐藏',()=>{
  const scene=new Scene(),draw=sideStation(scene,{},x=>x);
  const s=batch(),field={x0:0,z0:0};
  const show=(day,on=true)=>draw(haulBoard(s,day),day,field,80,.8,on);
  show(4,false);
  assert.equal(scene.children.length,0);
  show(4.1);
  const root=scene.getObjectByName('field-transfer');
  const [one,two]=root.children.filter(m=>m.isInstancedMesh);
  const pos=one.instanceMatrix.array.slice();
  const colors=new Set();
  for(const crop of ['tuber','lastika','cabbage','soy','feed_barley']){
    s.bins[0].crop=crop;
    show(4.2);
    assert.ok(one.visible && !two.visible);
    assert.ok(one.count>0 && one.count<=one.instanceMatrix.count);
    colors.add(one.material.color.getHex());
  }
  assert.equal(colors.size,5);
  s.bins[0].crop='tuber';
  show(4.1);
  assert.deepEqual(one.instanceMatrix.array,pos);
  catchHarvest(s,{...lot(2,5),crop:'cabbage'});
  show(5.1);
  assert.ok(one.visible && two.visible);
  assert.notEqual(one.material.color.getHex(),two.material.color.getHex());
  assert.equal(scene.children.length,1);
  sendHaul(s,'store',5.25);
  show(5.25);
  assert.ok(!root.visible);
});
