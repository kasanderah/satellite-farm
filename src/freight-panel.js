import { freightWatch, reserveFreight, cancelFreight, millWatch, cultureWatch, cultureDuty, tanks } from './_shared.js';
import { FREIGHT_DAYS, routes } from './freight.js';
import { recipeById } from './products.js';

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const qty = n => String(+n.toFixed(3));
const days = n => (Math.ceil(n*10) / 10).toFixed(1);
const trip = cycle => String(cycle + 1).padStart(3,'0');
const ready = item => item.missing <= 1e-8;

// 货船侧视图。四个系留座为一排，同一种货用两座，灯色表示实际装舱比例。
function vessel(chosen) {
  const racks = Array.from({length:4},(_,i)=>{
    const load = chosen?.items[Math.floor(i/2)];
    const lit = load ? Math.min(1,Math.max(0,load.loaded/load.need*2-i%2)) : 0;
    return `<g transform="translate(${79+i*36} 27)">
      <path d="M0 6l5-6h22l5 6v27l-5 6H5l-5-6z" fill="#263339"/>
      <path d="M5 4h22v31H5zM9 5v29m14-29v29M4 13h24M4 25h24" opacity=".5"/>
      <path d="M5 39h22v5H5zM5 0v-4h22v4"/>
      <rect x="6" y="16" width="20" height="6" fill="#111c22" stroke="none"/>
      <rect x="6" y="16" width="${lit*20}" height="6" fill="#94efd5" stroke="none"/>
    </g>`;
  }).join('');
  const scale = Array.from({length:27},(_,i)=>'<path d="M'+(21+10*i)+' 84v-'+(i%5?3:7)+'"/>').join('');
  return `<svg class="freight-ship" viewBox="0 0 310 94" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true">
    <g opacity=".45" stroke-width=".75"><path d="M1 46h308M21 6v79h260V6M21 9h260" stroke-dasharray="7 4"/>${scale}
    <path d="M13 15V6h9m259 0h9v9M13 76v9h9m259 0h9v-9"/></g>
    <path d="M32 34l12 4v8H32zm0 25l12-4v-8H32zM44 33h8v27h-8zM52 29l7-7h11v49H59l-7-7z" fill="#23333a"/>
    <path d="M70 25h160v43H70z" fill="#132127"/>
    <path d="M57 26h12m-12 5h12M57 62h12m-12 5h12M59 35v21h7V35zM73 20h155m-155 53h155"/>
    ${racks}
    <path d="M224 26h15l10 5h12l14 11v9l-14 11h-12l-10 5h-15z" fill="#2c3e43"/>
    <path d="M228 32h8v29h-8zm13 3h17l9 7h-26zm0 23h17l9-7h-26zM275 43h7v7h-7M247 31l-6-16h-6"/>
    <path d="M249 37h7l4 3h-11zM249 56h7l4-3h-11z" stroke="none" fill="#a0edd9"/>
    <path d="M7 40h20m-10 6h10m-24 6h24" stroke="#d69061" stroke-dasharray="5 3"/>
  </svg>`;
}

function hint(route, item, remaining) {
  if (route.active && ready(item)) return '已装齐';
  if (item.available >= item.need - 1e-8) return '现货齐';
  if (item.crop === 'grub') {
    const assigned=cultureDuty().slot;
    const guard=assigned==null?null:cultureWatch(tanks[assigned]);
    if (guard?.id==='grub' && guard.days-guard.day<remaining-1e-9)
      return days(guard.days-guard.day)+' 日后自动收获';
    const runs = tanks.map(cultureWatch).filter(w=>w?.id==='grub');
    const left = runs.length ? Math.min(...runs.map(w=>w.days-w.day)) : recipeById('grub-culture').timeDays;
    if (left<=0) return '去仓库收获';
    if (left>=remaining) return runs.length ? '本班前未成熟' : '现在开槽已赶不上';
    return runs.length ? days(left)+' 日后手动收获' : '开槽后 '+left+' 日';
  }
  if (item.crop === 'feed_barley') return '排种饲料大麦';
  const watch = millWatch();
  if (watch.mill?.job?.recipe === route.recipe) return '加工剩 '+days(watch.left)+' 日';
  if (watch.mill?.next === route.recipe) return '已预约 · 等待开机';
  if (watch.mill?.next) return '工位另有预约';
  const recipe = recipeById(route.recipe);
  return (item.crop === 'ration' ? '冻干 ' : '制粉 ') + recipe.timeDays+' 日';
}

function card(route,board,index) {
  const {active,items} = route;
  const taken = board.chosen && !active;
  const locked = taken || board.locked;
  const state = active ? (board.ready ? '满载待发' : '自动装舱中') : locked ? '舱位不可用' : '可接单';
  const goods = items.map(i=>{
    const n = active ? i.loaded : Math.min(i.available, i.need);
    return `<div class="fr-item"><div><span>${i.name}</span><b>${qty(n)} / ${i.need} ${i.unit}</b></div>
      <div class="fr-track"><i style="width:${Math.min(100,100*n/i.need)}%"></i></div>
      <small>${active ? '已装' : '现货'} ${qty(active?n:i.available)} ${i.unit}　·　${hint(route,i,board.remaining)}</small></div>`;
  }).join('');
  const gain = active && board.ready ? '原货可售 ' + fmt(board.value) + '　·　比直售多 ' + fmt(route.price-board.value) :
    active && board.value ? '已装货值 ' + fmt(board.value) + '　·　撤单可取回原货' :
    route.id==='galley' ? '麦粒供制料，薯粉供后厨 · 一格麦可余 40 L' : '蛋白原料单独装舱 · 口粮品质不另加价';
  const label = active ? '撤单并退仓' : taken ? '换单前先撤回' : locked ? '等待本班开放' : '接单并自动装舱';
  return `<article class="fr-card${active?' active':''}" data-route="${route.id}">
    <header><span>${index?'B':'A'}</span><h3>${route.name}</h3><small>${state}</small></header>
    <div class="fr-goods">${goods}</div>
    <div class="fr-quote"><span>整单结算</span><strong>＋${fmt(route.price)}</strong></div>
    <small class="fr-gain">${gain}</small>
    <button type="button" ${active?'id="freight-cancel"':'data-book="'+route.id+'"'}${locked?' disabled':''}>${label}</button>
  </article>`;
}

function receipt(last) {
  if (!last) return '每 '+FREIGHT_DAYS+' 日一班，每班只能接一单。接单不收费，撤单无罚金。';
  const route = routes.find(r=>r.id===last.id);
  return '上次委托　'+trip(last.cycle)+' / '+route.name+'　'+(last.sent ?
    '已发运 ＋'+fmt(route.price)+'　·　比直售多 '+fmt(route.price-last.value) : '未齐套，已退仓　·　到账 0');
}

export function installFreight({clock, save, refresh, go}) {
  const dialog = $('freight'), toggle = $('freight-toggle');
  let next = 0;
  function paint(now=0) {
    if (now && now<next) return;
    next = now + 150;
    const b = freightWatch(), c = b.chosen;
    const n = c?.items.filter(ready).length;
    const brief = c ? (b.ready ? '满载' : n+'/2')+' · '+Math.ceil(b.remaining)+' 日' : '联供';
    $('freight-brief').textContent = brief;
    toggle.title = c ? c.name+' · '+(b.ready?'已装齐':c.items.filter(i=>!ready(i)).map(i=>'缺'+i.name+' '+qty(i.missing)+' '+i.unit).join('、'))+' · 按 J 查看联供货舱' : '联供货舱 · 两条路线共用一个舱位';
    toggle.classList.toggle('booked',!!c);
    toggle.classList.toggle('urgent',!!c && !b.ready && b.remaining<8);
    const reminder = $('freight-reminder');
    if (reminder) {
      reminder.hidden = !c;
      if (c) reminder.textContent = c.name+' · '+(b.ready?'已装齐':c.items.filter(i=>!ready(i)).map(i=>'缺'+i.name+' '+qty(i.missing)+' '+i.unit).join(' / '))+' · 剩 '+days(b.remaining)+' 日　›';
    }
  }
  function render() {
    const b = freightWatch();
    $('fr-trip').textContent = 'CARGO　/　'+trip(b.cycle);
    $('fr-departure').textContent = '第 '+b.due+' 日开航';
    $('fr-countdown').textContent = days(b.remaining);
    $('fr-timebar').style.width = Math.max(0,100*(1-b.remaining/FREIGHT_DAYS))+'%';
    $('fr-vessel').innerHTML = vessel(b.chosen);
    $('fr-manifests').innerHTML = b.choices.map((r,i)=>card(r,b,i)).join('');
    $('fr-receipt').textContent = receipt(b.last);
    $('fr-guide').textContent = b.locked ? '已回拨时钟，本班暂不接单。' :
      '接单后，现货和新入仓的货会优先装舱。开航前可撤回，届时货齐自动收款，缺货整单退仓。';
  }
  function close() {
    clock();
    dialog.close();
  }
  function open() {
    if (dialog.open || $('forecast').open) return;
    clock();
    render();
    dialog.showModal();
  }
  toggle.onclick = open;
  dialog.oncancel = e=>{e.preventDefault();close();};
  dialog.onclick = e=>{
    const target=e.target.closest('button');
    if (!target) return;
    if (target.id==='fr-close') return close();
    if (target.dataset.go) { close(); go(target.dataset.go); return; }
    const ok = target.id==='freight-cancel' ? cancelFreight() : reserveFreight(target.dataset.book);
    if (ok) {save();refresh();paint();}
    render();
  };
  return {paint,open,close};
}
