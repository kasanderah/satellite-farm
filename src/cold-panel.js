import { COLD, FRESH } from './fresh.js';
import { coldWatch, chillHaul } from './_shared.js';

const fmt=n=>n.toLocaleString('en-US');
const name=i=>'0'+(i+1)+' 厢';
function stamp(t){
  const m=Math.floor(t*1440+1e-6),pad=n=>String(n).padStart(2,'0');
  return Math.floor(m/1440)+' 日 '+pad(Math.floor(m/60)%24)+':'+pad(m%60);
}
// 两个入口共用报价。只在明确确认后扣费，任何时间推进或退出都清除上次选择。
export function coldPanel(node,commit){
  let last='',confirm=null;
  const rows=document.createElement('div'),title=document.createElement('b'),note=document.createElement('small');
  const buttons=[0,1].map(i=>{
    const el=document.createElement('button');
    el.type='button';el.dataset.cold=i;
    rows.append(el);
    return el;
  });
  node.append(title,rows,note);
  function reset(){
    confirm=null;last='';node.hidden=true;
  }
  function paint(b,t,disabled=false){
    if(!b.ready||disabled||!b.bins.some(l=>l.crop==='cabbage')){reset();return;}
    const key=b.bins.map(l=>l.id+'/'+l.coldAt).join(',')+'@'+t;
    if(key===last)return;
    if(last && last!==key)confirm=null;
    last=key;
    const q=coldWatch();
    if(!q){reset();return;}
    const active=q.active>=0;
    node.hidden=false;
    rows.hidden=active;
    title.textContent=active ? name(q.active)+'冷罩已锁定　·　'+stamp(q.rows.find(r=>r.i===q.active).until)+' 前上柜':
      '随车冷罩　/　每趟一厢　−'+fmt(COLD.fee)+'　·　上柜期从采后 '+FRESH.window+' 日延至 '+COLD.window+' 日';
    for(const el of buttons)el.hidden=true;
    for(const r of q.rows){
      const btn=buttons[r.i];
      const armed=confirm===r.id;
      btn.hidden=active;
      btn.disabled=!!r.reason;
      btn.classList.toggle('worth',!r.reason && r.delta>0);
      btn.setAttribute('aria-pressed',String(armed));
      const diff=(r.delta===0?'持平':(r.delta>0?'多收 ':'少收 ')+fmt(Math.abs(r.delta)));
      btn.textContent=r.reason?name(r.i)+' · '+r.reason:armed?'确认装 '+name(r.i)+'　−'+fmt(COLD.fee):
        '装 '+name(r.i)+'　'+diff;
      btn.title=r.reason||('预计'+(r.when?stamp(r.when.at)+' 上柜':'无法及时上柜')+'，扣冷藏费后比常温'+diff);
      btn.onclick=()=>{
        if(armed){
          reset();
          if(chillHaul(r.id))commit(r.i);
        }else{
          confirm=r.id;last='';paint(b,t);
        }
      };
    }
    const chosen=q.rows.find(r=>r.id===confirm);
    const plan=chosen?.plan??q.current;
    const order=plan.orders.map(o=>{
      const i=b.bins.findIndex(l=>l.id===o.id);
      return (i<0?'在库 #'+o.id:name(i))+' '+stamp(o.at);
    }).join(' → ');
    const extra=active?'已付 '+fmt(COLD.fee)+' · ':chosen?'确认后不能换厢，直售不加价。':'扣费后与常温比。';
    note.textContent=extra+'现在整车回仓，只排甘蓝，'+(active||chosen?'预计':'常温')+'可上 '+plan.orders.length+' 批'+(order?'　'+order:'。');
  }
  return {paint,reset};
}
