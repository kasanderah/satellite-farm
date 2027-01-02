// 仓库只提供邻区转送。培养槽和原有培育层使用同一组位置、库存与时钟。
import { rackSite, L, PLOT, tanks, tankSite, cultureWatch, cultureFeedPlan, stores, economy } from './_shared.js';
import { recipeById } from './products.js';

const recipe = recipeById('grub-culture');
export function vacantNeighbor(mill) {
  if (!mill) return null;
  for (const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const bi = mill.bi + di, bj = mill.bj + dj;
    if (!(bi >= PLOT.bi0 && bi <= PLOT.bi1 && bj >= PLOT.bj0 && bj <= PLOT.bj1)) continue;
    if (rackSite()?.bi===bi && rackSite().bj===bj) continue;
    if (bi === L.HUBX && bj === L.HUBZ) continue;
    if (!tanks.some(t => (t.species||t.request) && tankSite(t)?.bi === bi && tankSite(t)?.bj === bj)) return {bi, bj};
  }
  return null;
}

export function returnRoute(mill) {
  const tank = tanks.filter(t => t.species === 'grub').sort((a,b) => a.startedAt - b.startedAt)[0];
  if (tank) {
    const w = cultureWatch(tank);
    return { tank, site: tankSite(tank), ready: w.ready, left: Math.ceil(w.days - w.day) };
  }
  if (!mill && !stores.frass && !stores.peel) return null;
  const site = vacantNeighbor(mill);
  const free = tanks.find(t => !t.species&&!t.request);
  const feed = cultureFeedPlan('grub');
  const reason = !site || !free ? '无空槽或邻区' :
    stores.feed + 1e-9 < feed.fromShop ? '商店补饲料' : economy.revenue < feed.utility ? '水电费不足' : '';
  return { site, free, feed, reason };
}

export function returnPanel(route, sector) {
  if (!route) return '';
  const {tank, ready, site, feed, reason, left} = route;
  const at = site ? sector(site.bi, site.bj) : '';
  const title = tank ? at + '　蛴螬 · ' + (ready ? '可收获' : '剩 ' + left + ' 日') :
    '饲料 ' + (+stores.feed.toFixed(2)) + ' 份　·　薯皮 ' + stores.peel + ' 份　·　虫粪沙 ' + stores.frass + ' 份';
  const detail = tank ? '蛋白入仓，虫粪沙可在排种时抵底肥' :
    reason ? reason + ' · 也可按 C 到培育层选址' :
    at + ' · 薯皮 ' + feed.peel + ' ＋ 饲料 ' + (+feed.fromShop.toFixed(2)) + ' · 水电 ' + feed.utility + ' · ' + recipe.timeDays + ' 日';
  const action = tank ? (ready ? '收获入仓' : '培养中') : stores.peel ? '送薯皮开槽' : '用饲料开槽';
  const button = tank || site || stores.peel ? '<button class="sell" id="loop-transfer"' +
    ((tank ? !ready : !!reason) ? ' disabled' : '') + '>' + action + '</button>' : '';
  const back = stores.frass ? '<button class="sell" id="loop-plot">回田排种 ›</button>' : '';
  return '<section id="loop-panel" aria-label="副产物回流"><b>副产物回流</b><div><span>' + title +
    '</span><small>' + detail + '</small></div>' + button + back + '</section>';
}
