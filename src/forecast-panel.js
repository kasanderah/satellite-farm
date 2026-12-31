import { trialSource, fieldKey } from './b-bind.js';
import { project, uniformDays } from './forecast.js';
import { DAY_SECONDS } from './world-clock.js';

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const candidates = [0, 2, 5, 10, 12, 15];

export function openForecast(meshes, numbers, gap, speed, commit, clock) {
  const dialog = $('forecast');
  if (dialog.open || !meshes.length) return;
  const ids = meshes.map(fieldKey);
  const source = trialSource();
  const memo = new Map();
  let days = uniformDays(ids.length, gap);
  let result = null, revision = 0, timer;
  const cancel = () => { clearTimeout(timer); revision++; };
  const status = $('fc-status');
  const apply = $('fc-start');
  const sliders = [];
  const label = $('fc-label');
  clock();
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
    row.innerHTML = '<b></b><div class="fc-rail"><div class="fc-bars"></div><input type="range" min="0" step="1"></div><span></span><strong></strong>';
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
      row.querySelector('strong').textContent = r.result === 'rot' ? '失收' : r.result === 'pending' ? '未完' : fmt(r.liters) + ' L';
      row.title = r.open == null ? '尚未进入生长期' :
        '收割窗口 +' + r.open.toFixed(1) + ' 至 +' + r.close.toFixed(1) + ' 日' +
        (r.cut == null ? ' · 未派出收割机' : ' · 派机 +' + r.cut.toFixed(1) + ' 日') +
        (r.waits ? ' · 曾为收割预留农机' : '');
    });
    $('fc-yield').textContent = (data.incomplete ? '≥ ' : '') + fmt(data.liters) + ' L';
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
    if (data.waits) notes.push(data.waits + ' 个单元曾让出农机');
    status.textContent = notes.join(' · ');
    status.classList.toggle('risk', !!(data.losses || data.otherLosses || data.incomplete || data.late));
    const base = memo.get(uniformDays(ids.length, 0).join());
    const delta = data.liters - (base?.liters ?? 0);
    const diff = data.days - (base?.days ?? 0);
    $('fc-delta').textContent = !base || base.incomplete || data.incomplete ? '' :
      (days.every(d => !d) ? '基准方案 · 同时开工' : '与并行相比　' + (delta >= 0 ? '+' : '−') + fmt(Math.abs(delta)) + ' L　' +
      (diff >= 0 ? '+' : '−') + Math.abs(diff).toFixed(1) + ' 日');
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
      if (compare) {
        let best = null;
        for (const [i,gap] of candidates.entries()) {
          status.textContent = '比较间隔方案 ' + (i + 1) + ' / ' + candidates.length;
          const offsets = uniformDays(ids.length,gap);
          const data = await get(offsets);
          if (stale()) return;
          if (data.incomplete) continue;
          if (!best || data.liters > best.data.liters || (data.liters === best.data.liters && data.days < best.data.days)) best = { data, offsets };
        }
        if (best) days = best.offsets;
      }
      const data = await get(days);
      if (stale()) return;
      updateHandles();
      render(data);
      if (compare && !data.incomplete) label.textContent += ' · 六组中产量最高';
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
    for (const id of ['fc-yield','fc-time','fc-wall','fc-delta']) $(id).textContent = '—';
    updateHandles();
    const token = revision;
    timer = setTimeout(() => calculate(token, compare), delay);
  }
  dialog.querySelectorAll('[data-gap]').forEach(b => {
    b.disabled = ids.length < 2 && Number(b.dataset.gap) > 0;
    b.onclick = () => { days = uniformDays(ids.length, +b.dataset.gap); queue(); };
  });
  $('fc-best').disabled = ids.length < 2;
  $('fc-best').onclick = () => queue(0,true);
  apply.onclick = () => {
    if (!result || result.incomplete) return;
    close();
    commit(days.slice(), result.rows.map(row => row.liters));
  };
  queue();
}
