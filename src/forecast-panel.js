import { PLANT_CROPS } from './framework-b.js';
import { CONTRACT, contractDelta } from './contract.js';
import { pressBatches, pressLine, feedBatches, feedLine, grainLot } from './mill.js';
import { quoteInputs } from './inputs.js';
import { freightPlan } from './freight.js';
import { freshPlan } from './fresh.js';
import { freshWatch } from './_shared.js';
import { economy, stores, supplyWatch, freightWatch, warehouse, millWatch } from './_shared.js';
import { SUPPLY, supplyArrival } from './supply.js';
import { activeContract, trialSource, fieldKey } from './b-bind.js';
import { project, uniformDays, INTERVALS, dailyYield, bestPlan, meanGrade, avoidConflict } from './forecast.js';
import { DAY_SECONDS } from './world-clock.js';

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const perDay = data => dailyYield(data) == null ? '—' : dailyYield(data).toFixed(1) + ' L/日';

export function openForecast(meshes, numbers, gap, speed, commit, clock, cropId = 'lastika', bale = false, dense = false) {
  const dialog = $('forecast');
  if (dialog.open || !meshes.length) return;
  const ids = meshes.map(fieldKey);
  clock();
  const plain = quoteInputs(ids.length, stores, false, cropId, dense);
  let source, extra, quote, shortfall;
  let recycle = true;
  const fee = ids.length * CONTRACT.fee;
  const busy = activeContract();
  let hire = false;
  const short = cropId === 'tuber';
  const barley = cropId === 'feed_barley';
  const soy=cropId==='soy';
  const greens = cropId === 'cabbage';
  const cabinet = greens && freshWatch();
  const display = data => freshPlan(data.rows,cabinet.left);
  function compareOptions(options,mode) {
    if(mode!=='fresh')return bestPlan(options,mode);
    const full=options.filter(o=>!o.data.incomplete && o.data.days>0);
    const top=Math.max(0,...full.map(o=>o.data.liters));
    const stocked=full.filter(o=>o.data.liters===top);
    return stocked.sort((a,b)=>display(b.data).extra-display(a.data).extra || a.data.days-b.data.days)[0];
  }
  const offer = short ? supplyWatch() : null;
  const goal = greens?'fresh':short ? 'grade' : 'total';
  const bestButton = $('fc-best');
  bestButton.textContent = short ? '保产选优质' : '选总量最高';
  bestButton.title = short ? '先选总产量最高的方案，再按每升平均品质挑选' : '先看本批实收量，同产量选更早收拾完的一组';
  if(greens){
    bestButton.textContent='保产多上柜';
    bestButton.title='先保本批总量，再选鲜菜柜加价最多的排期。仍须手动上柜';
  }
  $('fc-quality').textContent = greens?'上柜日':soy?'榨油':barley ? '制料' : '品质';
  $('fc-care').textContent = short || barley || greens || soy ? '收获日' : '追肥';
  dialog.classList.toggle('short-season', short);
  let own = new Map(), outsourced = new Map();
  let memo = own;
  let days = uniformDays(ids.length, gap);
  let result = null, revision = 0, timer;
  const cancel = () => { clearTimeout(timer); revision++; };
  const status = $('fc-status');
  const apply = $('fc-start');
  const avoid = $('fc-avoid');
  avoid.hidden = true;
  const sliders = [];
  const label = $('fc-label');
  const choices = $('fc-choices');
  const multi = ids.length > 1;
  choices.hidden = !multi;
  $('fc-explain').textContent = greens
    ? '按常温采后 4 日内上柜，不含冷罩，每批占用 12 日。按本批及时轮换估算，不含仓中余菜和其他田。日期从现在起算。'
    : soy
    ? '第 65–77 个生长日收。每 '+pressLine.inputs[0].qty+' L 占用车间 '+pressLine.timeDays+' 日，豆油可卖，豆粕可卖或调作饲料。'
    : barley
    ? '第 43–51 个生长日可收。每 ' + grainLot + ' L 麦粒可制 ' + feedLine.outputs[0].qty + ' 份饲料。仓库可跨格凑批，制料占用加工厂 ' + feedLine.timeDays + ' 日。'
    : short
    ? '从现在起算，虚线为本期截止日。补给每 ' + SUPPLY.days + ' 日收一次，优质加价。需在仓库手动交付，未交的薯可以留到下期。'
    : (multi ? '短条青色部分为养护增产。日均按现在到收拾完的世界日数计算。' : '') +
    '培土提高品质，冻干口粮可加价。施工或改派可能改变结果。';
  const standardExplanation = $('fc-explain').textContent;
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
  const hireButton = $('fc-hire');
  const reuse = $('fc-recycle');
  const qty = n => String(+n.toFixed(3));
  function prepare() {
    quote = recycle ? quoteInputs(ids.length, stores, true, cropId, dense) : plain;
    // 余额不足仍可看收成。副本只补到刚够下单，余额为零，关闭推演即丢弃。
    const clone = trialSource(false, recycle, bale, dense);
    source = () => {
      const trial = clone();
      trial.wallet.revenue = Math.max(trial.wallet.revenue, quote.paid);
      return trial;
    };
    extra = !busy && economy.revenue >= quote.paid + fee ? trialSource(true, recycle, bale, dense) : null;
    if (!extra) hire = false;
    hireButton.disabled = !extra;
    const savings = plain.paid - quote.paid;
    $('fc-seed').textContent = quote.seedName + '　库存 ' + qty(quote.seed) + ' ＋ 补 ' + qty(quote.buySeed);
    $('fc-fert').textContent = '底肥　库存 ' + qty(quote.fertilizer) + ' ＋ 补 ' + qty(quote.buyFert);
    $('fc-loop').textContent = quote.frass ? '虫粪沙 ' + qty(quote.frass) + ' → 抵肥 ' + qty(quote.cover) :
      stores.frass ? '虫粪沙 ' + qty(stores.frass) + ' 份留库' : '虫粪沙 0 份';
    $('fc-saving').textContent = quote.frass ? (savings ? '本批少付 ' + fmt(savings) : '本批省下库存肥料') :
      stores.frass ? '本批全用商肥' : '收获蛴螬可抵底肥';
    $('fc-bill').textContent = '补购 ' + fmt(quote.paid);
    reuse.disabled = !stores.frass;
    reuse.setAttribute('aria-pressed', String(recycle && !!stores.frass));
    reuse.textContent = !stores.frass ? '暂无回料' : recycle ? '改为留库' : '用虫粪沙';
    $('fc-inputs').classList.toggle('recycled', !!quote.frass);
  }
  prepare();
  function paintTeam() {
    $('fc-fleet').classList.toggle('booked', hire);
    hireButton.setAttribute('aria-pressed', String(hire));
    hireButton.textContent = hire ? '改回自收' : busy ? '专机在途' : !extra ? '余额不足' : '试算代收';
    $('fc-team').textContent = hire ? '自有机队 ＋ 跨区代收机' : '自有机队';
    $('fc-fee').textContent = busy ? '代收机' + busy.doing + ' · 上批还剩 ' + busy.remaining + ' 个单元' :
      CONTRACT.cells + ' 格宽专机 · ' + fmt(CONTRACT.fee) + ' × ' + ids.length + ' 单元 ＝ ' + fmt(fee);
    const due = quote.paid + (hire ? fee : 0);
    shortfall = Math.max(0, due - economy.revenue);
    $('fc-balance').textContent = shortfall ? '仅推演 · 差 ' + fmt(shortfall) : '付后余 ' + fmt(economy.revenue - due);
    $('fc-balance').classList.toggle('short', !!shortfall);
    apply.textContent = shortfall ? '还差 ' + fmt(shortfall) : (hire ? '签约并排种' : '按此方案排种') + (due ? '　−' + fmt(due) : '');
    $('fc-change').textContent = extra ? '正在比较同期开工的两种机队…' : '';
    $('fc-net').textContent = '';
  }
  async function showDifference(get, stale) {
    if (!extra) return;
    await get(days, !hire);
    if (stale()) return;
    const diff = contractDelta(own.get(days.join()), outsourced.get(days.join()));
    const number = n => (n < 0 ? '−' : n > 0 ? '+' : '') + fmt(Math.abs(n));
    const speed = !diff || Math.abs(diff.days) < .05 ? '用时相同' :
      (diff.days < 0 ? '早 ' : '晚 ') + Math.abs(diff.days).toFixed(1) + ' 日收拾完';
    $('fc-change').textContent = !diff ? '有方案未完成，无法比较' :
      '同排期 · ' + (diff.liters ? '代收 ' + number(diff.liters) + ' L' : '实收量相同') + ' · ' + speed;
    $('fc-net').classList.toggle('cost', !!diff && diff.money < 0);
    $('fc-net').textContent = !diff ? '' : '代收对比自收 · 直售扣费差额 ' + number(diff.money);
  }
  function paintChoices() {
    const complete = options.filter(o => o.data && !o.data.incomplete);
    const peak = Math.max(1, ...complete.map(o => o.data.liters));
    const done = options.every(o => o.data);
    const most = done && compareOptions(complete, goal);
    const efficient = done && bestPlan(complete, 'daily');
    for (const option of options) {
      const { button, data } = option;
      if (!data) continue;
      const tag = option === most ? (option === efficient ? '双优' : greens?'鲜柜':short ? '优质' : '总量↑') : option === efficient ? '日均↑' : '';
      button.querySelector('em').textContent = tag;
      button.querySelector('strong').textContent = data.incomplete ? '未完' : short ? '品质 ' + meanGrade(data).toFixed(2) : fmt(data.liters) + ' L';
      button.querySelector('small').textContent = greens&&!data.incomplete?'上柜 '+display(data).count+' 批':perDay(data);
      button.style.setProperty('--amount', (data.incomplete ? 0 : short ? meanGrade(data) * 50 : data.liters / peak * 100) + '%');
      button.style.setProperty('--gain', (data.incomplete ? 0 : short ? Math.max(0, meanGrade(data) - 1) * 50 : data.gain / peak * 100) + '%');
      button.title = data.incomplete ? '推演期内未完成' : fmt(data.liters) + ' L · ' + data.days.toFixed(1) + ' 日收拾完' + (short ? ' · 平均品质 ' + meanGrade(data).toFixed(2) : ' · 养护增产 ' + fmt(data.gain) + ' L') +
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
  $('fc-count').textContent = numbers.length + ' 个单元  /  ' + PLANT_CROPS[cropId].name;
  for (const [i, number] of numbers.entries()) {
    const row = document.createElement('div');
    row.className = 'fc-row';
    row.innerHTML = '<b></b><div class="fc-rail"><div class="fc-bars"></div><input type="range" min="0" step="1"></div><span></span><small></small><small class="fc-grade" title="培土提高品质，优质原料制成的远航口粮售价更高"></small><strong></strong>';
    row.firstChild.textContent = number;
    const slider = row.querySelector('input');
    slider.setAttribute('aria-label', number + ' 号单元开工延后世界日');
    if (soy) row.querySelector('.fc-grade').title='单田可榨整批数，原豆可跨田凑批';
    if (barley) row.querySelector('.fc-grade').title = '这块田单独可制的整批数，余粮可跨格凑批';
    if (greens) row.querySelector('.fc-grade').title = '从现在起第几日可上柜。若来不及，仍可普通直售';
    if (short) row.querySelector('.fc-grade').title = '培土提高品质，鲜薯补给可加价';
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
    const counter=greens && display(data);
    const board = freightWatch();
    const cargo = freightPlan(board,cropId,data.rows,warehouse,millWatch());
    const cutoff = offer && !offer.filled ? offer.remaining : cargo?.due;
    $('fc-explain').textContent = cargo ? board.chosen.name + ' · 距开航 ' + cargo.due.toFixed(1) +
      ' 日。只估本批田和现货，另一项另备。' + (cargo.manual ? '假设立即建厂，工位可用时手动加工。' :
        !barley && !cargo.blocked && millWatch().mill?.next===board.chosen.recipe ? '已有预约，水电款充足时自动投料。' : '') : standardExplanation;
    avoid.hidden = !(data.losses || data.otherLosses);
    avoid.disabled = false;
    const ceiling = Math.ceil(Math.max(data.days, +sliders[0].slider.max, ...data.rows.map(r => r.close || 0)) / 5) * 5;
    $('fc-axis').innerHTML = Array.from({length: 6}, (_, i) => '<span>+' + i * ceiling / 5 + '</span>').join('');
    const pct = n => (100 * n / ceiling).toFixed(3) + '%';
    const block = (name, start, end) => start == null || end == null ? '' :
      '<i class="' + name + '" style="left:' + pct(start) + ';width:' + pct(Math.max(0, end - start)) + '"></i>';
    data.rows.forEach((r,i) => {
      const {row, slider} = sliders[i];
      slider.max = Math.min(360, ceiling);
      slider.style.width = pct(+slider.max);
      row.firstChild.textContent = numbers[i];
      if (r.lifter) {
        const mark = document.createElement('small');
        mark.className = 'fc-lifter-tag';
        mark.textContent = '代';
        row.firstChild.appendChild(mark);
      }
      const tight = r.cut != null && r.close != null && r.close - r.cut < 0.25;
      row.classList.toggle('risk', tight || r.result !== 'stored');
      row.querySelector('.fc-bars').innerHTML =
        block('fc-ground', r.start, r.green ?? r.done ?? data.days) +
        block('fc-grow', r.green, r.cut ?? r.stored ?? data.days) +
        block('fc-finish', r.stored, r.done) +
        block('fc-window', r.open, r.close) + block(r.lifter ? 'fc-cut fc-lifter' : 'fc-cut', r.cut, r.stored) +
        (cutoff != null && cutoff <= ceiling ? '<i class="fc-deadline" style="left:' + pct(cutoff) + '"></i>' : '');
      const care = row.querySelector(':scope > small');
      care.textContent = short || barley || greens || soy ? (r.result === 'stored' ? '+' + r.stored.toFixed(1) : '—') : Number.isFinite(r.topdress) ? Math.round(r.topdress * 100) + '%' : '—';
      row.querySelector('.fc-grade').textContent = soy ? pressBatches(r.liters)+' 批' : barley ? feedBatches(r.liters) + ' 批' : Number.isFinite(r.quality) ? r.quality.toFixed(2) : '—';
      if(greens)row.querySelector('.fc-grade').textContent=counter.placements.has(r)?'+'+counter.placements.get(r).toFixed(1):r.result==='stored'?'直售':'—';
      care.title = short || barley || greens || soy ? '预计收获日，从现在算起。挂车绕行另计' : r.result === 'stored' ? '基础 ' + fmt(r.baseLiters) + ' L · 养护增产 ' + fmt(r.liters - r.baseLiters) + ' L' : '';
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
    if (soy) {
      const n=pressBatches(data.liters);
      notes.push('最多榨 '+n+' 批 · 豆油 '+n*pressLine.outputs[0].qty+' kg ＋ 豆粕 '+n*pressLine.outputs[1].qty+' 份');
    }
    if (greens) {
      const outside = Math.max(0, data.liters - counter.liters);
      notes.push((dense ? '加密移栽 · ' : '')+'预计可上柜 '+counter.count+' 批 · 比直售多 '+fmt(counter.extra) +
        (outside ? ' · 另有 '+fmt(outside)+' L 可直售' : ''));
    }
    if (barley) {
      if (bale) notes.push('慢速打捆 · 收拾完成预计得 '+data.rows.filter(r=>r.baled).length+' 捆麦秸，已计入腾田日');
      const reserve = cargo && !cargo.late && !cargo.missing ? board.chosen.items.find(i=>i.crop===cropId).missing : 0;
      notes.push((reserve ? '装舱后余粮最多制料 ' : '本批最多制料 ') + feedBatches(Math.max(0,data.liters-reserve)) * feedLine.outputs[0].qty + ' 份');
    }
    if (cargo) notes.push('联供 · '+cargo.name + (cargo.blocked ? ' · 另有预约，先按 K 调整' : cargo.missing ? ' · 原料还差 '+fmt(cargo.missing)+' L' :
      ' 最早 +'+cargo.eta.toFixed(1)+' 日 · '+(cargo.late ? '赶不上' : '赶得上')));
    if (hire) notes.push('专机预计收 ' + data.rows.filter(r => r.lifter).length + ' 个单元 · 未开工可撤回退费');
    if (offer) {
      const first = supplyArrival(offer, data.rows);
      const deadline = offer.remaining.toFixed(1);
      notes.push(offer.filled ? '本期已交 · 下期还有 ' + deadline + ' 日' :
        '补给 ' + SUPPLY.liters + ' L · 剩 ' + deadline + ' 日 · ' +
        (first == null ? '本批加库存不足' : first === 0 ? '现货已够' :
          '预计 +' + first.toFixed(1) + ' 日备齐' + (first >= offer.remaining ? '，可留到下期' : '')));
    }
    if (data.waits && !short) notes.push(data.waits + ' 个单元曾让出农机');
    status.textContent = notes.join(' · ');
    status.classList.toggle('risk', !!(data.losses || data.otherLosses || data.incomplete || data.late || cargo?.late || cargo?.blocked || cargo?.missing));
    const base = memo.get(uniformDays(ids.length, 0).join());
    const delta = data.liters - (base?.liters ?? 0);
    const diff = data.days - (base?.days ?? 0);
    $('fc-delta').textContent = !base || base.incomplete || data.incomplete ? '' :
      (days.every(d => !d) ? '基准方案 · 同时开工' : '与并行相比　' + (delta >= 0 ? '+' : '−') + fmt(Math.abs(delta)) + ' L　' +
      (Math.abs(diff) < .05 ? '用时相同' : (diff >= 0 ? '+' : '−') + Math.abs(diff).toFixed(1) + ' 日'));
    apply.disabled = !!data.incomplete || !!shortfall;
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
    const get = async (offsets, use = hire) => {
      const cache = use ? outsourced : own;
      const key = offsets.join();
      if (!cache.has(key)) {
        const value = await project(use ? extra : source, ids, offsets, stale, cropId);
        if (value) cache.set(key, value);
      }
      return cache.get(key);
    };
    try {
      await get(uniformDays(ids.length, 0));
      if (stale()) return;
      // 先交还当前方案的操作权，其余间隔逐个填入，调日期或关窗可以随时中断。
      if (compare === 'avoid') {
        const found = await avoidConflict(days, get, stale);
        if (stale()) return;
        if (found) {
          days = found.offsets;
          updateHandles();
          render(found.data);
          status.textContent = '本批顺延 ' + found.delay + ' 日 · ' + status.textContent;
        } else {
          render(memo.get(days.join()));
          status.textContent = '顺延 5 日内未找到可行时段，请调整日期或减少单元 · ' + status.textContent;
        }
      } else if (!compare) {
        const data = await get(days);
        if (stale()) return;
        render(data);
      }
      if (!compare || compare === 'avoid') await showDifference(get, stale);
      if (stale()) return;
      for (const option of options) {
        if (option.data) continue;
        const value = await get(option.offsets);
        if (stale()) return;
        option.data = value;
        paintChoices();
      }
      if (compare && compare !== 'avoid') {
        const best = compareOptions(options, compare);
        if (best) days = best.offsets.slice();
        const data = await get(days);
        if (stale()) return;
        updateHandles();
        render(data);
        await showDifference(get, stale);
      }
    } catch (error) {
      if (!stale()) { status.textContent = '推演中断，请返回田间图重新选择'; console.error(error); }
    }
  }
  function queue(delay = 0, compare = false) {
    cancel();
    result = null;
    paintTeam();
    apply.disabled = avoid.disabled = true;
    $('fc-rows').classList.add('pending');
    status.textContent = compare === 'avoid' ? '试排中，整批顺延最多 5 日…' : '正在推演…';
    for (const id of ['fc-yield','fc-time','fc-wall','fc-daily','fc-delta']) $(id).textContent = '—';
    updateHandles();
    const token = revision;
    timer = setTimeout(() => calculate(token, compare), delay);
  }
  $('fc-best').disabled = $('fc-efficient').disabled = !multi;
  $('fc-best').onclick = () => queue(0,goal);
  $('fc-efficient').onclick = () => queue(0,'daily');
  hireButton.onclick = () => {
    if (!extra) return;
    hire = !hire;
    refresh();
  };
  reuse.onclick = () => {
    if (!stores.frass) return;
    recycle = !recycle;
    own = new Map();
    outsourced = new Map();
    prepare();
    refresh();
  };
  function refresh() {
    memo = hire ? outsourced : own;
    for (const option of options) {
      delete option.data;
      const b = option.button;
      b.querySelector('em').textContent = '';
      b.querySelector('strong').textContent = b.querySelector('small').textContent = '—';
      b.removeAttribute('style');
      b.removeAttribute('title');
    }
    if (multi) paintChoices();
    queue();
  }
  avoid.onclick = () => queue(0,'avoid');
  apply.onclick = () => {
    if (!result || result.incomplete || shortfall) return;
    close();
    commit(days.slice(), result.rows.map(row => row.liters), hire, recycle);
  };
  queue();
}
