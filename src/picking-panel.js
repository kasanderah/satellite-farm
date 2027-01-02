import { plotAddress } from './framework-b.js';
import { L, previewPick, commitPick, warehouseStacks, worldDay, economy } from './_shared.js';
import { sorterArt, lotIcon } from './picking-art.js';
const $=id=>document.getElementById(id);
const money=n=>Math.round(n).toLocaleString('en-US');
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:3});
const q=n=>Number.isFinite(n)?n.toFixed(2):'—';
const stamp=d=>Number.isFinite(d)?Math.floor(d+1e-9)+' 日':'时间未知';

export function installPicking({clock,save,refresh}){
  const panel=$('picking'),stock=$('pk-stock'),lots=$('pk-lots'),slider=$('pk-range');
  const exact=$('pk-exact');
  const sell=$('pk-sell'),supply=$('pk-supply'),goal=$('pk-goal');
  const sorts=[...panel.querySelectorAll('[data-sort]')];
  let req,plan,confirm='',receipt='';
  const source=l=>l.i!=null&&l.j!=null&&Number.isInteger(l.i)&&Number.isInteger(l.j)?
    plotAddress(l.i,l.j,L.HUBX*L.PER+Math.floor(L.PER/2),L.HUBZ*L.PER+Math.floor(L.PER/2)).code:l.crop==='greens'?'叶菜架 · '+(l.tray===0?'上层':'下层'):l.crop==='grub'||l.crop==='bsf'?'蛋白培育':'加工车间';
  function batches(){
    const before=lots.scrollTop;
    lots.replaceChildren(...plan.rows.map(r=>{
      const l=r.lot;
      const b=document.createElement('button');
      b.dataset.lot=l.id;
      const pinned=req.lead===l.id;
      b.setAttribute('aria-pressed',String(pinned));
      b.title=pinned?'取消指定':'优先从这批留料，其余按上方顺序';
      const old=(l.coldAt!=null?' · 冷链':'')+(r.stale?' · 已过上柜期':'');
      const arrived=l.receivedAt!=null?' · '+stamp(l.receivedAt)+'到仓':'';
      const from=Number.isInteger(l.sourceId)?' ← #'+l.sourceId:'';
      b.innerHTML=`<span>${lotIcon(r)}${pinned?'已指定':'#'+l.id}</span>
        <span><span class="pk-code">${source(l)}${from} · ${stamp(l.t)}${arrived}${old}</span>
          <span>${fmt(l.liters)} ${String(plan.unit).replace(/[<>&]/g,'')}　${Number.isFinite(l.quality)?'品质 '+q(l.quality):'牌价 '+money(l.listPrice)}</span>
          <i style="--kept:${100*r.keep/l.liters}%"></i></span>
        <span><b>留 ${fmt(r.keep)}</b><em>售 ${fmt(r.sell)}</em></span>`;
      b.onclick=()=>{change({lead:pinned?null:l.id});lots.scrollTop=0;};
      return b;
    }));
    lots.scrollTop=before;
  }
  function result(){
    const p=plan;
    if(p.selected){
      const diff=p.gain?'比等比留料'+(p.gain>0?'多 ':'少 ')+money(Math.abs(p.gain)):'与等比留料相同';
      return (p.offer?'鲜薯补给':'冻干口粮')+' · 品质 '+q(p.selected.quality)+'，加价 '+money(p.selected.bonus)+'，'+diff+'。'+
        (p.offer?(p.offer.filled?'本班已交。留仓后可等换单。':'交补给不卖余货。'):'按这一批做口粮估算。制粉不享受品质加价。');
    }
    const use=p.purpose;
    if(use){
      const need=use.qty-p.target;
      return (need>1e-8?'留仓量离一批'+use.name+'还差 '+fmt(need)+' '+p.unit+'。':
        '可供 '+Math.floor((p.target+1e-8)/use.qty)+' 批'+use.name+'。')+
        (p.crop==='tuber'?'留足 80 L 可在这里挑批交付，每班一单。':'加工领用仍按入仓顺序。');
    }
    if(p.crop==='cabbage'||p.crop==='greens')return '采后普通 4 日，冷链甘蓝 14 日。可点批次优先留用，回仓库上柜。';
    if(p.crop==='soy-meal')return '豆粕可在培育层转成饲料。出售前留意已经排好的领料单。';
    return '仅列在仓可用库存。已装入联供舱的货物不参与拣选。';
  }
  function paint(){
    plan=previewPick(req);
    const empty=!plan;
    $('pk-empty').hidden=!empty;$('pk-main').hidden=empty;
    $('pk-cash').textContent='余额 '+money(economy.revenue);
    $('pk-day').textContent='第 '+stamp(worldDay);
    sell.hidden=supply.hidden=$('pk-cancel').hidden=true;
    if(empty){
      $('pk-notice').textContent=receipt||'等待下一批收成';
      $('pk-note').textContent='按 Esc 或 I 返回。';return;
    }
    const p=plan,unit=' '+p.unit;
    $('pk-name').textContent=p.name+'　'+fmt(p.total)+unit;
    $('pk-count').textContent=p.rows.length+' 批 · 牌价 '+money(p.value);
    $('pk-use').textContent=p.purpose?p.purpose.name+' / '+p.purpose.qty+unit:'按库存留量';
    for(const b of sorts){
      b.setAttribute('aria-pressed',String(b.dataset.sort===req.mode));
      b.disabled=p.rows.every(r=>!Number.isFinite(r.lot.quality))&&b.dataset.sort!=='fifo';
    }
    batches();
    $('pk-tip').textContent=req.lead!=null?'已把 #'+req.lead+' 放到最前。再点一次取消指定。':'点任一批次，优先从这批留料。青色留仓，铜色可售。';
    $('pk-art').innerHTML=sorterArt(p);
    $('pk-keep').textContent='留 '+fmt(p.target)+unit;
    $('pk-cut').textContent='售 '+fmt(p.total-p.target)+unit;
    slider.max=p.total;slider.value=p.target;
    exact.max=p.total;
    if(document.activeElement!==exact||exact.valueAsNumber!==p.target)exact.value=p.target;
    goal.hidden=!p.purpose;
    if(p.purpose)goal.textContent='留一批 · '+fmt(p.purpose.qty)+unit;
    $('pk-result').textContent=result();
    const offer=p.offer?.ready;
    supply.hidden=!offer||confirm==='sell';
    if(offer)supply.textContent=(confirm==='supply'?'确认交付':'仅交补给')+'　+'+money(p.offer.price);
    sell.hidden=confirm==='supply';
    supply.disabled=false;
    sell.disabled=!p.canSell;
    sell.textContent=(confirm==='sell'?'确认出售':p.target>0?'卖余货':'全卖')+'　+'+money(p.pay);
    $('pk-cancel').hidden=!confirm;
    $('pk-notice').textContent=confirm==='supply'?'交付选中的 '+fmt(p.target)+unit+'，其余不卖':
      confirm==='sell'?'本次卖出 '+fmt(p.total-p.target)+unit+'，留仓 '+fmt(p.target)+unit:receipt||'当前为试排，库存未动';
    $('pk-note').textContent=confirm?'确认后立即结算。调整批次或数量会取消确认。':'不锁库存，不改变原有领料顺序。按 I 或 Esc 返回。';
  }
  function change(data){
    req={...req,...data};confirm='';receipt='';paint();
  }
  function list(key){
    const stacks=warehouseStacks();
    req={key:stacks.some(g=>g.key===key)?key:stacks[0]?.key,mode:'fifo'};
    stock.replaceChildren(...stacks.map(g=>{
      const b=document.createElement('button');
      b.dataset.group=g.key;b.textContent=g.name+'　'+fmt(g.liters)+' '+g.unit;
      b.setAttribute('aria-pressed',String(g.key===req.key));
      b.onclick=()=>{confirm='';receipt='';list(g.key);};
      return b;
    }));
    stock.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    lots.scrollTop=0;paint();
  }
  function apply(op){
    if(!plan)return;
    if(confirm!==op){confirm=op;receipt='';paint();return;}
    const result=commitPick(req,plan.token,op);
    confirm='';
    receipt=result.ok?(op==='sell'?'拣货直售':'本班补给已交')+'　+'+money(result.pay):'库存或班次已变化，请重新拣货';
    if(result.ok){save();refresh();}
    list(req.key);
  }
  function open(key){
    if(document.querySelector('dialog[open]'))return;
    clock();confirm='';receipt='';
    panel.showModal();list(key);
  }
  function close(){if(panel.open){clock();panel.close();refresh();}}
  for(const b of sorts)b.onclick=()=>{change({mode:b.dataset.sort,lead:null});lots.scrollTop=0;};
  exact.oninput=()=>{
    const amount=exact.valueAsNumber;
    if(!Number.isFinite(amount)||!exact.validity.valid){
      confirm='';sell.disabled=true;supply.disabled=true;
      $('pk-notice').textContent='请输入 0 至 '+fmt(plan.total)+' 之间的留仓量';
      return;
    }
    change({amount});
  };
  exact.onchange=()=>{if(!Number.isFinite(exact.valueAsNumber)||!exact.validity.valid)change({});};
  slider.oninput=()=>{
    const raw=Number(slider.value), unit=plan.unit==='L'?1:1000;
    change({amount:raw>=plan.total?plan.total:Math.min(plan.total,Math.round(raw*unit)/unit)});
  };
  $('pk-none').onclick=()=>change({amount:0});
  $('pk-all').onclick=()=>change({amount:plan.total});
  goal.onclick=()=>change({amount:null});
  sell.onclick=()=>apply('sell');
  supply.onclick=()=>apply('supply');
  $('pk-cancel').onclick=()=>{confirm='';paint();};
  $('pk-close').onclick=close;
  panel.oncancel=e=>{e.preventDefault();close();};
  return {open,close};
}
