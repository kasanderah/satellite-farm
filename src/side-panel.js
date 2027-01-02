import { coldPanel } from './cold-panel.js';
import { sideView, SITE_SPEED } from './side-view.js';
import { productById } from './products.js';
import { HAUL } from './haul.js';
const $=id=>document.getElementById(id);
const two=n=>String(n).padStart(2,'0');
const stamp=d=>{
  const min=Math.floor(1440*d+1e-6);
  return Math.floor(min/1440)+' 日 '+two(Math.floor(min/60)%24)+':'+two(min%60);
};

export function sidePanel({read,enter,aim,leave,advance,save,back}){
  const panel=$('side-eye');
  const views=[...panel.querySelectorAll('[data-lens]')];
  let running=false,lens=0,lotId=null,message='',location='';
  let coverSlot=null;
  const cold=coldPanel($('se-cold'),i=>{
    coverSlot=i;
    save();change(1);
  });
  function display(){
    const {board:b,day}=read();
    const v=sideView(b,day);
    if(!v||v.lot.id!==lotId){close(false);return;}
    const {slot,lot,loaded,done}=v;
    if(done)running=false;
    cold.paint(b,day,!done);
    aim(lens,lens===1 && done ? coverSlot??slot : slot);
    $('se-title').textContent=productById(lot.crop).nameZh+'　/　'+two(slot+1)+' 号厢';
    $('se-time').textContent=stamp(day)+'　·　'+(running?SITE_SPEED+'×':'暂停');
    $('se-bay').textContent=location+'　·　'+(done?($('se-cold').hidden?'装好待发':stamp(v.close)+' 自动回仓'):'停车侧卸');
    $('se-gauge').value=v.fill;
    $('se-qty').textContent=loaded+' / '+lot.liters+' L';
    $('se-memo').textContent=message || (done ? (slot?'两厢已满。':'可等下一厢。')+stamp(v.close)+' 自动回仓。':
      '按世界钟推进，'+stamp(lot.t+HAUL.side)+' 装好暂停。');
    $('se-play').hidden=done;
    $('se-play').textContent=running?'暂停侧卸':'继续侧卸　›';
    $('se-wait').hidden=!done || !!slot;
    $('se-return').textContent=done?'回台发车　T':'回值班台　T';
  }
  function open(plot){
    const {board,day}=read(),v=sideView(board,day);
    if(!v || !enter(v.lot))return false;
    location=plot||('F-'+v.lot.i+'-'+two(v.lot.j));
    running=false;message='';lotId=v.lot.id;lens=0;
    coverSlot=v.done && board.bins.some(l=>l.coldAt!=null)?board.bins.findIndex(l=>l.coldAt!=null):null;
    document.body.classList.add('side-inspect');
    panel.showModal();
    change(0);
    return true;
  }
  function close(wait){
    if(!panel.open)return;
    running=false;lotId=null;
    cold.reset();panel.close();
    document.body.classList.remove('side-inspect');
    leave();
    save();
    back(wait);
  }
  function toggle(){
    if($('se-play').hidden)return;
    message='';
    running=!running;
    if(!running)save();
    display();
  }
  function change(i){
    lens=i;
    views.forEach((btn,k)=>btn.setAttribute('aria-pressed',String(i===k)));
    display();
  }
  function frame(dt){
    if(!panel.open)return;
    if(running && dt>0 && !document.hidden){
      const stop=advance(Math.min(.25,dt)*SITE_SPEED);
      if(stop){running=false;message=stop==='ready'?'':stop;save();}
    }
    display();
  }
  function key(e){
    if(!panel.open)return false;
    if(!e.repeat && !e.altKey && !e.metaKey && !e.ctrlKey){
      if(e.code==='KeyT')close(false);
      if(e.code==='KeyP')toggle();
      if(/^Digit[123]$/.test(e.code))change(Number(e.code.at(-1))-1);
    }
    return true;
  }
  panel.oncancel=e=>{e.preventDefault();close(false);};
  document.addEventListener('visibilitychange',()=>{
    if(panel.open && document.hidden){running=false;save();}
  });
  views.forEach((btn,i)=>btn.onclick=()=>change(i));
  $('se-return').onclick=()=>close(false);
  $('se-play').onclick=toggle;
  $('se-wait').onclick=()=>close(true);
  return {open,frame,key};
}
