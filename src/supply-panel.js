import { SUPPLY } from './supply.js';

const fmt = n => Math.round(n).toLocaleString('en-US');

export function supplyPanel(offer) {
  const { input, filled, ready, bonus, price, gain } = offer;
  if (!filled && !input.parts.length) return '';
  const detail = filled ? '本期已交付，剩余库存可直售或留到下期' :
    input.missing ? '还缺 ' + Math.ceil((input.missing - 1e-9) * 100) / 100 + ' L · 按入仓顺序取料' :
    '品质 ' + input.quality.toFixed(2) + ' · 含加价 ' + fmt(bonus) + ' · 比直售 ' + (gain >= 0 ? '+' : '') + fmt(gain);
  return `<section id="supply" class="${filled ? 'sent' : ''}">
    <svg aria-hidden="true" viewBox="0 0 68 56" fill="none" stroke="currentColor" stroke-width="1.3">
      <path opacity=".42" d="M6 28h56M34 4v48M3 11V4h7m48 0h7v7M3 45v7h7m48 0h7v-7"/>
      <ellipse cx="34" cy="28" rx="31" ry="12" transform="rotate(-28 34 28)"/>
      <circle cx="34" cy="28" r="12"/><circle cx="58" cy="10" r="3" fill="currentColor"/>
      <path d="M27 24l7-4 7 4v8l-7 4-7-4zM27 24l7 4 7-4m-7 4v8"/>
    </svg>
    <div><b>鲜薯补给　/　${SUPPLY.liters} L</b><small>每 ${SUPPLY.days} 世界日一次 · 先到先用</small><small>${detail}</small></div>
    <div class="supply-action"><span id="supply-time"></span>
      <button id="supply-send" class="sell"${ready ? '' : ' disabled'}>${filled ? '已交付' : ready ? '交付　+' + fmt(price) : '待备货'}</button>
    </div>
    <div class="supply-track"><i></i></div></section>`;
}

export function updateSupply(root, offer) {
  if (!root) return;
  const label = offer.filled ? '下期还有 ' : '距截止 ';
  root.querySelector('#supply-time').textContent = label + (Math.ceil(offer.remaining * 10) / 10).toFixed(1) + ' 日';
  root.querySelector('i').style.width = Math.min(100, 100 * offer.remaining / SUPPLY.days) + '%';
}
