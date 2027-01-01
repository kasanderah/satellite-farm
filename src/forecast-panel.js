import { trialSource, fieldKey } from './b-bind.js';
import { project, uniformDays, INTERVALS, dailyYield, bestPlan } from './forecast.js';
import { DAY_SECONDS } from './world-clock.js';

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const perDay = data => dailyYield(data) == null ? '—' : dailyYield(data).toFixed(1) + ' L/日';

export function openForecast(meshes, numbers, gap, speed, commit, clock) {
  const dialog = $('forecast');
  if (dialog.open || !meshes.length) return;
  const ids = meshes.map(fieldKey);
  clock();
  const source = trialSource();
  const memo = new Map();
  let days = uniformDays(ids.length, gap);
  let result = null, revision = 0, timer;
  const cancel = () => { clearTimeout(timer); revision++; };
  const status = $('fc-status');
  const apply = $('fc-start');
  const sliders = [];
  const label = $('fc-label');
  const choices = $('fc-choices');
  const multi = ids.length > 1;
  choices.hidden = !multi;
  $('fc-explain').textContent = (multi ? '短条青色部分为养护增产。日均按现在到收拾完的世界日数计算。' : '') +
    '培土提高品质，冻干口粮可加价。施工或改派可能改变结果。';
  choices.replaceChildren();
  $('fc-best').hidden = $('fc-efficient').hidden = !multi;
  $('fc-compare').textContent = '';
  const options = multi ? INTERVALS.map(gap => {
    const button = document.createElement('button');
    button.dataset.gap = gap;
    button.innerHTML = '<span></span><em></em><strong>—</strong><i></i><small>—</small>';
    button.firstChild.textContent = gap ? '隔 ' + gap + ' 日' : '并行';
    const offsets = uniformDays(ids.length, gap);
    button.onclick = () => { days = offsets.slice(); queue(); };
    choices.appendChild(button);
    return { offsets, button };
  }) : [];
  function paintChoices() {
    const complete = options.filter(o => o.data && !o.data.incomplete);
    const peak = Math.max(1, ...complete.map(o => o.data.liters));
    const done = options.every(o => o.data);
    const most = done && bestPlan(complete, 'total');
    const efficient = done && bestPlan(complete, 'daily');
    for (const option of options) {
      const { button, data } = option;
      if (!data) continue;
      const tag = option === most ? (option === efficient ? '双优' : '总量↑') : option === efficient ? '日均↑' : '';
      button.querySelector('em').textContent = tag;
      button.querySelector('strong').textContent = data.incomplete ? '未完' : fmt(data.liters) + ' L';
      button.querySelector('small').textContent = perDay(data);
      button.style.setProperty('--amount', (data.incomplete ? 0 : data.liters / peak * 100) + '%');
      button.style.setProperty('--gain', (data.incomplete ? 0 : data.gain / peak * 100) + '%');
      button.title = data.incomplete ? '推演期内未完成' : data.days.toFixed(1) + ' 日收拾完 · 养护增产 ' + fmt(data.gain) + ' L' +
        (data.losses ? ' · 失收 ' + data.losses + ' 个单元' : '') + (data.otherLosses ? ' · 其他田预计失收 ' + data.otherLosses + ' 个单元' : '');
    }
    $('fc-compare').textContent = done ? (complete.length === options.length ? '6 组对比' : complete.length + ' / 6 组可比') :
      '试算 ' + options.filter(o => o.data).length + ' / 6';
    $('fc-best').disabled = $('fc-efficient').disabled = done && !complete.length;
  }
  dialog.showModal();
  dialog.onclose = () => { cancel(); };
  dialog.oncancel = e => { e.preventDefault(); close(); };
  function close() {
    cancel();
    clock();
    dialog.close();
  }
  $('fc-close').onclick = close;
  $('fc-back').onclick = close;
  $('fc-rows').replaceChildren();
  $('fc-count').textContent = numbers.length + ' 个单元  /  拉斯提卡';
  for (const [i, number] of numbers.entries()) {
    const row = document.createElement('div');
    row.className = 'fc-row';
    row.innerHTML = '<b></b><div class="fc-rail"><div class="fc-bars"></div><input type="range" min="0" step="1"></div><span></span><small></small><small class="fc-grade" title="培土提高品质，优质原料制成的远航口粮售价更高"></small><strong></strong>';
    row.firstChild.textContent = number;
    const slider = row.querySelector('input');
    slider.setAttribute('aria-label', number + ' 号单元开工延后世界日');
    slider.max = Math.max(30, 15 * (numbers.length - 1) + 15);
    slider.oninput = () => {
      days[i] = Number(slider.value);
      queue(100);
    };
    sliders.push({ slider, row });
    $('fc-rows').appendChild(row);
  }
  function render(data) {
    result = data;
    const ceiling = Math.ceil(Math.max(data.days, +sliders[0].slider.max, ...data.rows.map(r => r.close || 0)) / 5) * 5;
    $('fc-axis').innerHTML = Array.from({length: 6}, (_, i) => '<span>+' + i * ceiling / 5 + '</span>').join('');
    const pct = n => (100 * n / ceiling).toFixed(3) + '%';
    const block = (name, start, end) => start == null || end == null ? '' :
      '<i class="' + name + '" style="left:' + pct(start) + ';width:' + pct(Math.max(0, end - start)) + '"></i>';
    data.rows.forEach((r,i) => {
      const {row, slider} = sliders[i];
      slider.max = Math.min(360, ceiling);
      slider.style.width = pct(+slider.max);
      const tight = r.cut != null && r.close != null && r.close - r.cut < 0.25;
      row.classList.toggle('risk', tight || r.result !== 'stored');
      row.querySelector('.fc-bars').innerHTML =
        block('fc-ground', r.start, r.green ?? r.done ?? data.days) +
        block('fc-grow', r.green, r.cut ?? r.stored ?? data.days) +
        block('fc-finish', r.stored, r.done) +
        block('fc-window', r.open, r.close) + block('fc-cut', r.cut, r.stored);
      const care = row.querySelector('small');
      care.textContent = Number.isFinite(r.topdress) ? Math.round(r.topdress * 100) + '%' : '—';
      row.querySelector('.fc-grade').textContent = Number.isFinite(r.quality) ? r.quality.toFixed(2) : '—';
      care.title = r.result === 'stored' ? '基础 ' + fmt(r.baseLiters) + ' L · 养护增产 ' + fmt(r.liters - r.baseLiters) + ' L' : '';
      row.querySelector('strong').textContent = r.result === 'rot' ? '失收' : r.result === 'pending' ? '未完' : fmt(r.liters) + ' L';
      row.title = r.open == null ? '尚未进入生长期' :
        '收割窗口 +' + r.open.toFixed(1) + ' 至 +' + r.close.toFixed(1) + ' 日' +
        (r.cut == null ? ' · 未派出收割机' : ' · 派机 +' + r.cut.toFixed(1) + ' 日') +
        (r.waits ? ' · 曾为收割预留农机' : '');
    });
    $('fc-yield').textContent = (data.incomplete ? '≥ ' : '') + fmt(data.liters) + ' L';
    $('fc-daily').textContent = perDay(data);
    $('fc-time').textContent = data.incomplete ? '未算完' : data.days.toFixed(1) + ' 日';
    const seconds = Math.round(data.days * DAY_SECONDS / speed.rate);
    $('fc-wall').textContent = data.incomplete ? '—' : seconds >= 3600
      ? Math.floor(seconds / 3600) + ' 时 ' + Math.floor(seconds / 60) % 60 + ' 分'
      : Math.floor(seconds / 60) + ' 分 ' + seconds % 60 + ' 秒';
    $('fc-rate').textContent = speed.rate + '× 下约需';
    const notes = [];
    if (data.losses) notes.push(data.losses + ' 个单元错过收割');
    if (data.otherLosses) notes.push('其他田有 ' + data.otherLosses + ' 个单元预计失收');
    if (data.incomplete) notes.push(data.incomplete + ' 个未完成，检查机具和道路');
    if (data.late) notes.push(data.late + ' 个单元派机时余量不足 6 世界时');
    if (!notes.length) notes.push('预计都能收获');
    if (data.rows.some(r => Number.isFinite(r.topdress))) {
      notes.push('追肥覆盖 ' + data.rows.filter(r => r.topdress > 0).length + ' / ' + ids.length + ' 个单元');
      notes.push('养护增产 ' + fmt(data.gain) + ' L');
    }
    if (data.waits) notes.push(data.waits + ' 个单元曾让出农机');
    status.textContent = notes.join(' · ');
    status.classList.toggle('risk', !!(data.losses || data.otherLosses || data.incomplete || data.late));
    const base = memo.get(uniformDays(ids.length, 0).join());
    const delta = data.liters - (base?.liters ?? 0);
    const diff = data.days - (base?.days ?? 0);
    $('fc-delta').textContent = !base || base.incomplete || data.incomplete ? '' :
      (days.every(d => !d) ? '基准方案 · 同时开工' : '与并行相比　' + (delta >= 0 ? '+' : '−') + fmt(Math.abs(delta)) + ' L　' +
      (Math.abs(diff) < .05 ? '用时相同' : (diff >= 0 ? '+' : '−') + Math.abs(diff).toFixed(1) + ' 日'));
    apply.disabled = !!data.incomplete;
    $('fc-rows').classList.remove('pending');
  }
  function updateHandles() {
    const interval = days.length > 1 ? days[1] : 0;
    const even = days.every((d,i) => d === i * interval);
    label.textContent = even ? interval ? '间隔 ' + interval + ' 日' : '并行开工' : '自定开工日';
    dialog.querySelectorAll('[data-gap]').forEach(b => b.setAttribute('aria-pressed', String(even && +b.dataset.gap === interval)));
    sliders.forEach(({row,slider},i) => {
      slider.max = Math.max(+slider.max, days[i]);
      slider.value = days[i];
      row.querySelector('span').textContent = '+' + days[i] + ' 日';
      slider.setAttribute('aria-valuetext', days[i] ? '延后 ' + days[i] + ' 世界日' : '立即开工');
    });
  }
  async function calculate(token, compare) {
    const stale = () => token !== revision || !dialog.open;
    const get = async offsets => {
      const key = offsets.join();
      if (!memo.has(key)) {
        const value = await project(source, ids, offsets, stale);
        if (value) memo.set(key, value);
      }
      return memo.get(key);
    };
    try {
      await get(uniformDays(ids.length, 0));
      if (stale()) return;
      // 先交还当前方案的操作权，其余间隔逐个填入，调日期或关窗可以随时中断。
      if (!compare) {
        const data = await get(days);
        if (stale()) return;
        render(data);
      }
      for (const option of options) {
        if (option.data) continue;
        const value = await get(option.offsets);
        if (stale()) return;
        option.data = value;
        paintChoices();
      }
      if (compare) {
        const best = bestPlan(options, compare);
        if (best) days = best.offsets.slice();
        const data = await get(days);
        if (stale()) return;
        updateHandles();
        render(data);
      }
    } catch (error) {
      if (!stale()) { status.textContent = '推演中断，请返回田间图重新选择'; console.error(error); }
    }
  }
  function queue(delay = 0, compare = false) {
    cancel();
    result = null;
    apply.disabled = true;
    $('fc-rows').classList.add('pending');
    status.textContent = '正在推演…';
    for (const id of ['fc-yield','fc-time','fc-wall','fc-daily','fc-delta']) $(id).textContent = '—';
    updateHandles();
    const token = revision;
    timer = setTimeout(() => calculate(token, compare), delay);
  }
  $('fc-best').disabled = $('fc-efficient').disabled = !multi;
  $('fc-best').onclick = () => queue(0,'total');
  $('fc-efficient').onclick = () => queue(0,'daily');
  apply.onclick = () => {
    if (!result || result.incomplete) return;
    close();
    commit(days.slice(), result.rows.map(row => row.liters));
  };
  queue();
}
