import { MILL_BATCH_L, productById, recipeById } from './products.js';
import { lines, millInput, millQuote } from './mill.js';

const fmt = n => Math.round(n).toLocaleString('en-US');
const signed = n => (n > 0 ? '+' : '') + fmt(n);

// 制粉机的分离筒与冻干机的托盘用同一套线宽和定位标记绘制。
function equipment(dry) {
  const trays = Array.from({ length: 4 }, (_, i) => '<path d="M15 ' + (12 + i * 6) + 'h21v2H15z"/>').join('');
  const body = dry
    ? '<rect x="10" y="7" width="31" height="31" rx="3"/><path d="M14 38v4m23-4v4M41 12h4v17h-4"/>' + trays
    : '<path d="M9 11h31v14L28 35v6h-7v-6L9 25zM9 23h31M14 10V6h21v4M14 30v11m21-11v11M24 6v19m-7-6h14"/>';
  return '<svg viewBox="0 0 50 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3">' +
    '<path opacity=".4" d="M2 9V2h7m32 0h7v7M2 39v7h7m32 0h7v-7M2 24h46"/>' + body + '</svg>';
}

export function millPanel(watch, lots, cash, peel, address) {
  const input = millInput(lots);
  const ready = watch.state === 'ready';
  const site = watch.state === 'none';
  const stock = input.missing ? '还缺 ' + Math.ceil((input.missing - 1e-9) * 100) / 100 + ' L' :
    '品质 ' + input.quality.toFixed(2) + '　原料牌价 ' + fmt(input.value);
  const actions = lines.map(line => {
    const q = millQuote(line, input);
    const dry = !!line.qualityBonus;
    const available = ready && !input.missing && cash >= q.cost;
    const extra = dry ? (input.missing ? '品质越高，口粮售价越高' : q.bonus ? '含品质加价 ' + fmt(q.bonus) : '培土提高品质，冻干可加价') :
      '另得薯皮 ' + q.peel + ' 份，可抵蛴螬饲料';
    const profit = input.missing ? '备齐原料后核价' : '比直售 ' + signed(q.gain);
    const action = cash < q.cost && ready ? '营收不足' : dry ? '冻干一批' : '制粉一批';
    return `<div class="mill-line">${equipment(dry)}<div><b>${q.product.nameZh}　${q.qty} ${q.product.unit}</b>
      <small>${line.timeDays} 日 · 水电 ${fmt(q.cost)} · ${input.missing ? '底价' : '牌价'} ${fmt(input.missing ? q.product.sellPrice : q.price)}</small>
      <small>${extra}</small></div>
      <div class="mill-action"><span>${profit}</span><button class="sell" data-process="${line.id}"${available ? '' : ' disabled'}>${action}</button></div></div>`;
  }).join('');
  const build = site ? `<button class="sell" id="mill-build"${!address || cash < watch.cost ? ' disabled' : ''}>${address ? address + ' 下方建厂' : '先选自有农田'} · ${fmt(watch.cost)} / ${watch.days} 日</button>` : '';
  return `<section id="mill-panel" data-state="${watch.state}">
    <div class="mill-head"><b>培育层加工厂</b><span>薯皮 ${Math.round(peel * 10) / 10} 份</span>${build}<span id="mill-state"></span></div>
    <div id="mill-track" hidden><i></i></div>
    <div class="mill-material">拉斯提卡　每批 ${MILL_BATCH_L} L　·　先到先用　·　${stock}</div>
    <div class="mill-options">${actions}</div>
    <p class="note">两条工艺共用一座厂。差价已扣水电，未摊建厂费。成品入仓后可出售。</p>
  </section>`;
}

export function updateMillPanel(root, watch, paused) {
  const track = root.querySelector('#mill-track');
  const job = watch.mill?.job;
  const label = job ? productById(recipeById(job.recipe || 'starch-mill').outputs[0].id).nameZh : '建厂';
  const time = job ? job.doneAt - job.startedAt : watch.days;
  track.hidden = !['build', 'job'].includes(watch.state);
  const left = Math.ceil(watch.left * 10) / 10;
  const status = track.hidden ? (watch.state === 'ready' ? '可接单' : '') :
    label + ' · 剩 ' + left.toFixed(1) + ' 日' + (paused ? ' · 已暂停，按 P 继续' : '');
  root.querySelector('#mill-state').textContent = status;
  if (!track.hidden) track.firstChild.style.width = Math.max(0, 100 * (1 - watch.left / time)) + '%';
}
