// 麦粒在收割后交货。秸秆是另一笔实物，须在同块地完成打捆清田才可支配。
export const STRAW = Object.freeze({ speed: .5, pack: 440, origin: -4.65 });

export const workPace = (machine, job) => machine.workSpeed * (job === 'bale' ? STRAW.speed : 1);

export function canBale(field) {
  const p = field?.plant;
  return field?.bale === true && p?.cropId === 'feed_barley' && p.stored === true &&
    p.stageId === 'after' && field.lastSeason?.crop === p.cropId &&
    field.lastSeason.outcome === 'stored' && !field.lastSeason.baled;
}

export const validStraw = n => Number.isSafeInteger(n) && n >= 0;

export function supplyPacking(stock, wallet) {
  if (!validStraw(stock.straw) || stock.straw < 1 || !Number.isFinite(wallet.revenue)) return false;
  stock.straw--;
  wallet.revenue += STRAW.pack;
  return true;
}
