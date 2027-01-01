import { COMPOST as c } from './compost.js';
import { flowModel, utilityCost } from './products.js';

const $ = id => document.getElementById(id);
const model = flowModel();
const money = n => (n == null ? '—' : Math.round(n).toLocaleString('en-US'));

function utilLine(utilities, stub) {
  const parts = Object.entries(utilities || {}).map(([id, qty]) => {
    const p = model.products.find(x => x.id === id);
    return `${p ? p.nameZh : id} ${qty}`;
  });
  if (!parts.length) return '';
  const tail = stub ? '（旧作物示意，这笔水电不扣款）' : `共 ${money(utilityCost(utilities))}`;
  return parts.join(' · ') + ' ' + tail;
}

function chipHtml(c, role) {
  const price = role === 'out' && c.sellPrice != null
    ? `${c.id === 'ration' ? '基础牌价' : '牌价'} ${money(c.sellPrice)}`
    : role === 'in' && c.buyPrice != null
      ? `买价 ${money(c.buyPrice)}`
      : (c.tag || '');
  const qty = `${c.qty == null ? '' : c.qty}${c.unit ? ' ' + c.unit : ''}`.trim();
  return `<div class="chip ${role}"><b>${c.nameZh}</b><small>${qty}</small><em>${price}</em></div>`;
}

function stageHtml(stage) {
  const inputs = stage.inputs.map(c => chipHtml(c, 'in')).join('');
  const outputs = stage.outputs.map(c => chipHtml(c, 'out')).join('');
  const device = stage.device
    ? `<p class="dev">设备 ${stage.device.nameZh} · 培育层非中枢 · 建造 ${money(stage.device.buildCost)} · ${stage.device.buildDays} 日</p>`
    : '';
  const offsets = stage.offsets.map(o => `<p class="off">${o.note}</p>`).join('');
  const util = utilLine(stage.utilities, stage.stub);
  return `<section class="stage">
    <div class="col ins">${inputs}</div>
    <div class="arr" aria-hidden="true">→</div>
    <div class="col mid">
      <div class="proc"><b>${stage.nameZh}</b><small>${stage.timeDays} 世界日</small>${util ? `<em>${util}</em>` : ''}</div>
      ${device}
    </div>
    <div class="arr" aria-hidden="true">→</div>
    <div class="col outs">${outputs}</div>
    ${offsets}
  </section>`;
}

const notes = model.products.filter(p => p.note).map(p => `<li><b>${p.nameZh}</b> · ${p.note}</li>`).join('');
const offsetRows = model.offsets.map(o => {
  const from = model.products.find(p => p.id === o.from);
  const to = model.products.find(p => p.id === o.to);
  return `<li><b>${from?.nameZh || o.from}</b> → <b>${to?.nameZh || o.to}</b> · 最多抵 ${Math.round(o.maxFraction * 100)}% · ${o.note}</li>`;
}).join('');

$('board').innerHTML = model.stages.map(stageHtml).join('')
  + `<section class="caps"><h2>薯皮的另一条去路 · T 回肥仓</h2><p class="note">制粉留下的 ${c.peel} 份薯皮可用来抵饲料，也可支付 ${c.fee} 送去回肥。满 ${c.first} 日可早取半份肥料，满 ${c.full} 日自动入库一份。早取即清仓，同批只领一次。</p></section>`
  + `<section class="caps"><h2>抵扣上限</h2><ul>${offsetRows}</ul>${notes ? `<ul>${notes}</ul>` : ''}<p class="note">大麦第 43 至 51 个生长日可收获。制成的饲料入自用库存，不能当作麦种。</p></section>`;
