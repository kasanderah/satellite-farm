// 联供舱按世界日开航。预装从可售库存中移除原批次的对应份额，保留来源、品质、牌价。
import { productById, recipeById } from './products.js';

export const FREIGHT_DAYS = 72;
const EPS = 1e-8;
const part = (crop, need) => {
  const { nameZh, unit } = productById(crop);
  return { crop, name: nameZh, unit, need };
};
export const routes = [
  { id: 'galley', name: '环带食堂', price: 25600, recipe: 'lastika-mill',
    items: [part('feed_barley',80), part('lastika-flour',24)] },
  { id: 'voyage', name: '远航补给', price: 30200, recipe: 'lastika-dry',
    items: [part('ration',20), part('grub',180)] },
];
const find = id => routes.find(r=>r.id===id);
const cycleAt = day => Math.floor((day + 1e-9) / FREIGHT_DAYS);
const departure = cycle => (cycle + 1) * FREIGHT_DAYS;
const same = (item, lot) => lot.crop === item.crop && (lot.unit || 'L') === item.unit;
const stock = (lots, item) => lots.reduce((n,l)=>n+(same(item,l)?l.liters:0),0);
const full = order => find(order.id).items.every(i=>stock(order.cargo,i) >= i.need-EPS);
const value = lots => lots.reduce((n,l)=>n+l.listPrice,0);

export function emptyFreight() { return { order: null, last: null }; }
export function validFreight(state, lots) {
  if (!Array.isArray(lots) || lots.some(p=>!p) || !state || typeof state !== 'object' || Array.isArray(state)) return false;
  const {order,last} = state;
  const validTrip = trip => !!find(trip?.id) && Number.isSafeInteger(trip.cycle) && trip.cycle >= 0;
  if (last !== null && (!validTrip(last) || typeof last.sent !== 'boolean' ||
    !(Number.isFinite(last.value) && last.value >= 0))) return false;
  if (order === null) return true;
  if (!validTrip(order) || order.cycle <= (last?.cycle ?? -1) || !Array.isArray(order.cargo)) return false;
  const items = find(order.id).items;
  const ids = new Set();
  for (const l of order.cargo) {
    if (!Number.isSafeInteger(l?.id) || l.id < 1 || ids.has(l.id) ||
      !Number.isFinite(l.liters) || l.liters <= 0 || !Number.isFinite(l.listPrice) || l.listPrice < 0 ||
      !items.some(i=>same(i,l))) return false;
    ids.add(l.id);
    const rest = lots.find(p=>p.id===l.id);
    if (rest && !same(l,rest)) return false;
  }
  return items.every(i=>stock(order.cargo,i) <= i.need + EPS);
}

export function freightBoard(state, lots, day) {
  const { order, last } = state;
  const now = cycleAt(day);
  const cycle = order?.cycle ?? Math.max(now, (last?.cycle ?? -1) + 1, 0);
  const choices = routes.map(route=>{
    const active = route.id === order?.id;
    const items = route.items.map(i => {
      const loaded = active ? stock(order.cargo,i) : 0;
      return { ...i, loaded, missing: Math.max(0,i.need-loaded), available: stock(lots,i) };
    });
    return { ...route, items, active };
  });
  const chosen = choices.find(c=>c.active);
  return { choices, chosen, cycle, last, day, locked: now !== cycle,
    due: departure(cycle), remaining: departure(cycle)-day,
    ready: !!order && full(order), value: order ? value(order.cargo) : 0 };
}

// 只收开航前实际入仓的货。计算步跨越班次时，用批次的入仓时刻区分早到与晚到。
function pack(order, lots) {
  const end = departure(order.cycle);
  for (const item of find(order.id).items) {
    let need = item.need - stock(order.cargo,item);
    for (let i=0; need>EPS && i<lots.length; i++) {
      const lot = lots[i];
      if (!same(item,lot) || !(lot.liters > 0) || (lot.receivedAt ?? lot.t) >= end - 1e-9) continue;
      const qty = Math.min(need,lot.liters);
      const price = lot.listPrice * (qty / lot.liters);
      order.cargo.push({ ...lot, liters: qty, listPrice: price });
      need -= qty;
      if (qty === lot.liters) lots.splice(i--,1);
      else {
        lot.liters -= qty;
        lot.listPrice -= price;
      }
    }
  }
}

export function bookFreight(state, lots, day, id) {
  const cycle = cycleAt(day);
  if (!find(id) || state.order || cycle < 0 || cycle <= (state.last?.cycle ?? -1)) return false;
  state.order = { id, cycle, cargo: [] };
  pack(state.order, lots);
  return true;
}

export function unloadFreight(state, lots) {
  if (!state.order) return false;
  for (const part of state.order.cargo) {
    const rest = lots.find(l=>l.id === part.id);
    if (rest) {
      rest.liters += part.liters;
      rest.listPrice += part.listPrice;
    } else {
      const before = lots.findIndex(l=>l.id>part.id);
      lots.splice(before<0 ? lots.length : before, 0, part);
    }
  }
  state.order = null;
  return true;
}

export function advanceFreight(state, lots, day) {
  const o = state.order;
  if (!o || cycleAt(day) < o.cycle) return null;
  pack(o,lots);
  if (cycleAt(day) === o.cycle) return null;
  const r = find(o.id);
  const sent = full(o);
  state.last = { id:o.id, cycle:o.cycle, sent, value:value(o.cargo) };
  if (sent) state.order = null;
  else unloadFreight(state,lots);
  return { name:r.name, pay:sent ? r.price : 0, sent, at:departure(o.cycle) };
}

// 推演只考虑本批田、在库原料和已占用的工位。加工按一空出工位就下单的最早情况估计。
export function freightPlan(board, cropId, rows, lots, mill) {
  const route = board.chosen;
  if (!route || board.ready || board.locked) return null;
  const barley = cropId === 'feed_barley';
  if (!barley && cropId !== 'lastika') return null;
  const recipe = recipeById(route.recipe);
  const item = route.items.find(i=>i.crop === (barley ? cropId : recipe.outputs[0].id));
  if (!item || item.missing <= EPS) return null;
  const job = mill.mill?.job;
  const underway = !barley && job?.recipe === route.recipe;
  if (!barley && !underway && mill.mill?.next && mill.mill.next !== route.recipe)
    return { name:item.name, due:board.remaining, blocked:true };
  let eta = underway ? mill.left : 0;
  let need = barley ? item.missing : recipe.inputs[0].qty - stock(lots,part('lastika',0));
  if (!underway) {
    for (const row of rows.filter(r=>r.result==='stored').sort((a,b)=>a.stored-b.stored)) {
      if (need <= EPS) break;
      need -= row.liters;
      eta = row.stored;
    }
    if (need > EPS) return { name:item.name, missing:need, due:board.remaining };
    if (!barley) eta = Math.max(eta,mill.state==='none'?mill.days:mill.left||0) + recipe.timeDays;
  }
  return { name:item.name, eta, due:board.remaining, late:eta >= board.remaining - 1e-9, manual:!barley && !underway && !mill.mill?.next };
}
