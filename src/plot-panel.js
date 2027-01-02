import { plotCue } from './pilot.js';
import { freshWatch, warehouse } from './_shared.js';
import { PLANT_CROPS } from './framework-b.js';
import { quoteInputs } from './inputs.js';
import { economy, stores, L } from './_shared.js';
import { openForecast } from './forecast-panel.js';
import { GAP_DAYS } from './plot-plan.js';
import { CONTRACT } from './contract.js';
import { activePlanter, activeBaler, activeContract, plotReports, submitPlot, cancelPlotUnit, noonView, inspectionDay } from './b-bind.js';
import { DAY_SECONDS } from './world-clock.js';

const $ = id => document.getElementById(id);
const number = n => String(n).padStart(2, '0');
const fmt = n => Math.round(n).toLocaleString('en-US');

export function installPlotPanel({ practice, group, current, visit, save, notify, canShow, speed, setSpeed, clock, inspect }) {
  const panel = $('plot-map');
  const opener = $('plot-toggle');
  const draft = new Set();
  const spot = $('plot-spot');
  let armed = false, restore = null, watching = null;
  const views=panel.querySelectorAll('[data-baler-view]');
  for(const button of views)button.onclick=()=>{
    if(!restore?.camera)return;
    restore.camera(+button.dataset.balerView);
    for(const b of views)b.setAttribute('aria-pressed',String(b===button));
  };
  function stopInspection() {
    armed = false;
    restore?.();
    restore = null;
  }
  spot.onclick = () => {
    if (restore) stopInspection();
    else armed = !armed;
    paint();
  };
  let cropId = 'lastika', bale = false, dense = false;
  const density = $('plot-dense');
  density.onclick = () => { dense = !dense; paint(); };
  const hitch = $('plot-bale');
  hitch.onclick = () => { bale = !bale; paint(); };
  const crops = panel.querySelectorAll('[data-sow]');
  for (const button of crops) button.onclick = () => {
    cropId = button.dataset.sow;
    if (cropId !== 'feed_barley') bale = false;
    if (cropId !== 'cabbage') dense = false;
    layer = 'work';
    paint();
  };
  let meshes = [], rows = [], spaced = false, layer = 'work', last = -Infinity;
  const buttons = Array.from({ length: 16 }, (_, i) => {
    const button = document.createElement('button');
    button.innerHTML = '<small></small><span></span><i></i>';
    button.onclick = () => {
      const unit = meshes[i];
      if (!unit) return;
      stopInspection();
      visit(unit);
      if (rows[i].ready && layer === 'work') {
        if (draft.has(unit)) draft.delete(unit);
        else draft.add(unit);
      }
      paint();
    };
    $('plot-grid').appendChild(button);
    return button;
  });
  function toggle(open = panel.hidden) {
    if (open && !canShow()) return;
    panel.hidden = !open;
    document.body.classList.toggle('charting', open);
    opener.setAttribute('aria-expanded', String(open));
    if (!open) { stopInspection(); draft.clear(); bale=false; dense=false; }
    else paint();
  }
  function paint(now) {
    opener.hidden = !canShow();
    if (panel.hidden) return;
    if (opener.hidden) { toggle(false); return; }
    if (now != null && now - last < 160) return;
    last = now ?? -Infinity;
    const next = group();
    if (!next.length) { toggle(false); return; }
    if (next[0] !== meshes[0]) draft.clear();
    meshes = next;
    rows = plotReports(meshes);
    const selected = current();
    let active = 0, completed = 0, liters = 0, losses = 0, urgent = 0;
    rows.forEach((r, i) => {
      const button = buttons[i];
      if (!r.ready) draft.delete(meshes[i]);
      const rank = [...draft].indexOf(meshes[i]);
      const picked = selected === meshes[i];
      if (r.running) active++;
      if (r.record?.outcome === 'stored') { completed++; liters += r.record.liters; }
      if (r.record?.outcome === 'rot') losses++;
      if (r.due <= DAY_SECONDS) urgent++;
      const water = layer === 'water';
      const result = layer === 'yield';
      const text = water ? (r.moisture == null ? '—' : Math.round(r.moisture) + '%')
        : result ? (r.record ? r.record.outcome === 'rot' ? '失收' : fmt(r.record.liters) + ' L' : '—') : r.text;
      const value = water ? r.moisture / 100 : result ? r.record?.liters / 200 : r.level;
      button.dataset.tone = water ? 'water' : result ? (r.record?.liters ? 'done' : r.record ? 'loss' : 'idle') : r.tone;
      button.classList.toggle('picked', picked);
      button.setAttribute('aria-pressed', String(rank >= 0));
      button.disabled = r.tone === 'off';
      const planted = result ? r.record?.crop : r.cropId;
      const mark = (planted === 'soy' ? ' 豆' : planted === 'cabbage' ? ' 菜' : planted === 'feed_barley' ? ' 麦' : planted === 'tuber' ? ' 薯' : planted === 'lastika' ? ' 拉' : '') + ((result ? r.record?.serviceFee : r.serviceFee) ? ' 代' : '');
      button.children[0].textContent = number(i + 1) + (rank >= 0 && !result ? '  /  +' + (rank + 1) : mark);
      button.children[1].textContent = text;
      button.children[2].style.width = Math.round(100 * Math.max(0, Math.min(1, value || 0))) + '%';
      button.title = '单元 ' + number(i + 1) + ' · ' + (meshes[i].unitName || r.text) + (r.ready && layer === 'work' ? ' · 点击切换排种' : ' · 点击定位');
    });
    const idx = meshes.indexOf(selected);
    const detail = rows[idx];
    $('plot-id').textContent = idx < 0 ? '地表' : number(idx + 1) + ' · F-' + selected.i + String(selected.j).padStart(2, '0');
    const timing = speed();
    $('plot-pause').textContent = timing.paused ? '继续' : '暂停';
    panel.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.speed === timing.rate)));
    $('plot-tally').textContent = '生产中 ' + active + '  ·  临收 ' + urgent;
    $('plot-result').textContent = '各单元最近一季   /   已收 ' + completed + '   ·   失收 ' + losses + '   ·   ' + fmt(liters) + ' L';
    $('plot-drop').hidden = !detail?.deferred;
    const baler = detail?.bale && activeBaler(detail.id);
    const planter = detail?.cropId === 'cabbage' && activePlanter(detail.id);
    const service = baler || planter || activeContract();
    const soy=detail?.cropId==='soy';
    const cabbage=detail?.cropId==='cabbage';
    const grain = !service && (soy || cabbage || detail?.cropId === 'feed_barley') && !detail.ready &&
      !['harvested', 'rot'].includes(selected.bUnit?.look);
    const targetKey = planter ? 'transplant:'+detail.id : baler ? 'bale:'+detail.id : service ? 'contract' : grain ? detail.id : null;
    if (watching !== targetKey || (restore && !timing.paused)) stopInspection();
    watching = targetKey;
    $('plot-service').hidden = !targetKey;
    if (baler || planter) {
      if (armed) {
        armed=false;
        const bar=$('ba-views');
        bar.setAttribute('aria-label',planter?'移栽作业机位':'打捆作业机位');
        bar.querySelector('span').textContent=planter?'机械观察　/　TP–06':'机械观察　/　BR–01';
        views[1].textContent=planter?'2　供苗盘':'2　拾禾轴';
        views[2].textContent=planter?'3　落苗口':'3　出捆口';
        restore=inspect(service); views[0].click();
      }
      spot.disabled=false;
      spot.title=planter?'暂停看供苗盘与落苗口':'暂停看后挂拾秸与压捆';
      spot.textContent=restore?'回到田间':planter?'看移栽':'看打捆';
      spot.setAttribute('aria-pressed', String(!!restore));
      $('plot-fleet').textContent=number(idx+1)+' 号 · '+(planter?(planter.dense?'加密移栽 ':'甘蓝移栽 '):'麦秸打捆 ')+Math.floor(service.progress*100)+'%';
    } else if (grain) {
      const unit = selected.bUnit;
      const age = unit.age || 0;
      const ripe = soy||cabbage?noonView(age,selected,detail.cropId):age>=39;
      if (armed && ripe && !$('forecast').open && !$('freight').open && !document.hidden) {
        armed = false;
        restore = inspect({ barley:!cabbage&&!soy,cabbage,soy, x:selected.x0 + L.FIELD / 2, z:selected.z0 + L.FIELD / 2, ang:0 });
      }
      spot.title = soy?'保持选中这块田，生长满 53 日后等本地正午暂停并拉近看豆荚':cabbage?'保持选中这块田，生长满 48 日后等本地正午暂停并拉近看甘蓝':'保持选中这块田，到第 39 个生长日暂停并拉近看麦穗';
      spot.disabled = false;
      spot.textContent = restore ? '回到田间' : armed ? '取消暂停' : soy ? (ripe?'近看豆荚':'结荚时暂停') : cabbage ? (ripe?'近看甘蓝':'结球时暂停') : ripe ? '近看麦穗' : '穗黄时暂停';
      spot.setAttribute('aria-pressed', String(armed || !!restore));
      $('plot-fleet').textContent = number(idx + 1) + (soy?' 号 · 大豆 · ':cabbage?' 号 · 结球甘蓝 · ':' 号 · 饲料大麦 · ') + (unit.timed ? '生长 ' + Math.floor(age) + ' 日' : cabbage?'待移栽':'待出苗');
    } else if (service) {
      spot.title = '保持田间图打开，专机开始收割时自动暂停并拉近镜头';
      const target = rows.findIndex(r => r.id === service.fieldId);
      if (armed && service.cutting && !$('forecast').open && !$('freight').open && !document.hidden) {
        armed = false;
        restore = inspect(service);
      }
      spot.textContent = restore ? '回到田间' : armed ? '取消暂停' : service.cutting ? '暂停看车' : '到田暂停';
      spot.disabled = !service.remaining && !restore;
      spot.setAttribute('aria-pressed', String(armed || !!restore));
      $('plot-fleet').textContent = '代收机 · ' + (target < 0 ? '' : number(target + 1) + ' 号 ') + service.doing + ' · 剩 ' + service.remaining + ' 格';
    }
    const held = detail?.inputs;
    const refund = (detail?.serviceFee || 0) + (held?.paid || 0);
    const goods = held && (held.seed || held.fertilizer || held.frass);
    $('plot-drop').textContent = '撤回此单元' + (goods ? ' · 退料' : '') + (refund ? ' · 退 ' + fmt(refund) : '');
    const report = detail?.record;
    const crop = PLANT_CROPS[cropId];
    for (const button of crops) button.setAttribute('aria-pressed', String(cropId === button.dataset.sow));
    const delta = report?.liters - report?.estimate;
    density.hidden=cropId!=='cabbage' || layer!=='work' || (!!detail?.inputs?.dense && !draft.size);
    density.setAttribute('aria-pressed',String(dense));
    density.lastElementChild.textContent=dense?'已选 · 1.25 份苗 · 半速栽植':'未选 · 多用 ¼ 份苗 · 增产 25%';
    hitch.hidden=cropId!=='feed_barley' || layer!=='work' || (detail?.bale && !draft.size);
    hitch.setAttribute('aria-pressed',String(bale));
    hitch.lastElementChild.textContent=bale?'已选 · 半速清田 · 每格 1 捆':'未选 · 可回肥或卖给包装点';
    const comparison = Number.isFinite(delta) ? ' · 推演 ' + fmt(report.estimate) + ' L · 差 ' +
      (delta > 0 ? '+' : '') + fmt(delta) + ' L' : '';
    const fee = report?.serviceFee ? ' · 代收费 ' + fmt(report.serviceFee) : '';
    const entry = report?.inputs;
    const bill = entry ? ' · 补购 ' + fmt(entry.paid) + (entry.frass ? ' · 虫粪沙 ' + entry.frass + ' 份' : '') : '';
    $('plot-note').textContent = detail?.deferred && layer !== 'yield' ? number(idx + 1) + ' 号 · ' + PLANT_CROPS[detail.cropId].name + '尚未开工'
      : layer === 'yield' && report ? (PLANT_CROPS[report.crop]?.name ?? '上季') + ' · ' + (report.outcome === 'rot' ? '曾错过收获窗口' : fmt(report.liters) + ' L · 品质 ' + report.quality) + comparison + fee + bill + (report.inputs?.dense ? ' · 加密移栽' : report.baled ? ' · 已交麦秸 1 捆' : '')
      : detail?.inputs?.dense && layer==='work' && !draft.size ? '本格加密移栽 · 鲜柜限 96 L，多出的菜可留仓直售'
      : detail?.bale && layer==='work' ? '本格已约后挂 · 按 T 快进看打捆，完工进回肥仓分配'
      : layer !== 'work' ? '点格查看单元，切回作业图可选择排种。'
      : '点空闲格加入排种，再点移除。点作业格定位。';
    const detailLine = $('plot-detail');
    detailLine.hidden = layer !== 'yield' || !Number.isFinite(report?.baseLiters);
    if (!detailLine.hidden) {
      const progress = Number.isFinite(report.topdress) ? '追肥 ' + Math.round(100 * report.topdress) + '%　' : '';
      detailLine.textContent = progress + '基础 ' + fmt(report.baseLiters) + ' L　增产 ' + fmt(report.liters - report.baseLiters) + ' L';
    }
    const quote = quoteInputs(draft.size, stores, true, cropId, dense);
    const missing = Math.max(0, quote.paid - economy.revenue);
    $('plot-submit').disabled = !draft.size || !!missing;
    $('plot-forecast').disabled = !draft.size;
    $('plot-submit').textContent = missing ? '还差 ' + fmt(missing) : '排种' + crop.name + '  /  ' + draft.size + (quote.paid ? '　−' + fmt(quote.paid) : '');
    $('plot-hint').textContent = draft.size ? (dense ? '加密' : '') + (spaced ? '错峰' : '并行') + ' · 补购' + quote.seedName + ' ' + quote.buySeed + ' / 底肥 ' + quote.buyFert +
      (quote.frass ? ' · 用虫粪沙 ' + quote.frass : '') + (missing ? ' · 可减少单元再试' : '') : cropId === 'feed_barley'
      ? bale?'收完粮再打捆 · 按 T 快进可近看 · 麦秸可卖或回肥':'生长第 43–51 日收割 · 可直售或留粮制料'
      : cropId === 'soy'
      ? '生长第 65–77 日收 · 按 K 榨油 · 按 B 调入豆粕'
      : cropId === 'cabbage'
      ? dense?'普通田 120 L · 柜满余 24 L · T 可看移栽':'普通田 96 L · 采后 4 日内上柜 · 错峰可轮用'
      : cropId === 'tuber'
      ? '生长 ' + crop.growDays + ' 日 · 培土提质 · 可交鲜薯补给' + (spaced ? ' · 隔 ' + GAP_DAYS + ' 日' : '')
      : spaced
      ? '按点选顺序，每隔 ' + GAP_DAYS + ' 世界日开工，留出养护时间。'
      : '同时派单，较早完成。机具紧张时优先收割。';
    panel.querySelectorAll('[data-layer-key]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.layerKey === layer)));
    $('plot-now').setAttribute('aria-pressed', String(!spaced));
    $('plot-gap').setAttribute('aria-pressed', String(spaced));
    if(practice)plotCue({rows,draft:draft.size,cropId,dense,layer,stock:warehouse.length,active:freshWatch().run});
  }
  panel.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { setSpeed(+b.dataset.speed); paint(); });
  $('plot-pause').onclick = () => { setSpeed(null); paint(); };
  opener.onclick = () => toggle();
  $('plot-close').onclick = () => toggle(false);
  $('plot-now').onclick = () => { spaced = false; paint(); };
  $('plot-gap').onclick = () => { spaced = true; paint(); };
  $('plot-clear').onclick = () => { draft.clear(); paint(); };
  $('plot-row').onclick = () => {
    const row = current()?.j ?? meshes[0].j;
    meshes.forEach((m, i) => { if (m.j === row && rows[i].ready) draft.add(m); });
    paint();
  };
  $('plot-drop').onclick = () => {
    if (current() && cancelPlotUnit(current())) { save(); notify('已撤回这个单元的开工安排'); }
    paint();
  };
  function submit(batch, plan, expected, hire = false, recycle = true) {
    if (!batch.length) return;
    const quote = quoteInputs(batch.length, stores, recycle, cropId, dense);
    if (submitPlot(batch, plan, expected, cropId, hire, recycle, bale, dense)) {
      draft.clear();
      bale=false;
      dense=false;
      layer = 'work';
      visit(batch[0]);
      save();
      notify((Array.isArray(plan) ? '按推演方案' : spaced ? '错峰' : '并行') + '排种' + PLANT_CROPS[cropId].name + ' · ' + batch.length + ' 个单元' + (quote.paid ? ' · 补购 −' + fmt(quote.paid) : '') + (hire ? ' · 代收 −' + fmt(CONTRACT.fee * batch.length) : ''));
    } else notify('单元状态已变化，请重新选择');
    paint();
  }
  $('plot-submit').onclick = () => submit([...draft], spaced);
  $('plot-forecast').onclick = () => {
    stopInspection();
    const batch = [...draft];
    openForecast(batch, batch.map(m => number(meshes.indexOf(m) + 1)), spaced ? GAP_DAYS : 0,
      speed(), (offsets, expected, hire, recycle) => submit(batch, offsets, expected, hire, recycle), clock, cropId, bale, dense);
  };
  panel.querySelectorAll('[data-layer-key]').forEach(b => b.onclick = () => { layer = b.dataset.layerKey; paint(); });
  function label(mesh) {
    const i = meshes.indexOf(mesh);
    if (i < 0) return null;
    const r = rows[i];
    const rank = [...draft].indexOf(mesh);
    return { number: number(i + 1), text: rank >= 0 ? '排种 ' + (rank + 1) : buttons[i].children[1].textContent,
      marked: rank >= 0 || r.running, tone: r.tone };
  }
  function inspectCrop(){
    if(panel.hidden)return;
    const row=rows[meshes.indexOf(current())];
    if((row?.bale && activeBaler(row.id)) || (row?.cropId==='cabbage' && activePlanter(row.id))){
      stopInspection(); armed=true; paint(); return;
    }
    if(activeContract())return;
    const unit=current()?.bUnit;
    if(!unit || !(unit.age>=inspectionDay[unit.cropId]))return;
    stopInspection();
    armed=true;
    paint();
  }
  return { toggle, paint, label, inspectCrop, get open() { return !panel.hidden; } };
}
