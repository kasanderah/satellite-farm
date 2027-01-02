// 每批可指派一次自动收获。持久化的是当前值守对象和最近回执，不排下一轮。
export function clearWatch() { return { slot:null, last:null }; }
export function validWatch(data, tanks, specs) {
  if (!data || typeof data!=='object' || Array.isArray(data) || !Array.isArray(tanks)) return false;
  const idOK=id=>Number.isInteger(id) && id>=0 && id<tanks.length;
  const species=id=>specs.some(s=>s.id===id);
  if (data.slot!==null) {
    if (!idOK(data.slot)) return false;
    const targets=tanks.filter(t=>t?.id===data.slot);
    if (targets.length!==1 || !species(targets[0].species) || !Number.isFinite(targets[0].startedAt)) return false;
  }
  const r=data.last;
  return r===null || (idOK(r?.slot) && species(r.species) && Number.isFinite(r.day));
}

export const sameCell=(a,b)=>!!a && !!b && a.bi===b.bi && a.bj===b.bj;

// 面板显示培育层的整块分区，不把表层单元的产权自动延伸到地下。
export function deckGrid(bounds,hub,mill,slots,rack=null) {
  const cells=[];
  for(let bj=bounds.bj0;bj<=bounds.bj1;bj++){
    for(let bi=bounds.bi0;bi<=bounds.bi1;bi++){
      const at={bi,bj};
      const slot=slots.find(s=>sameCell(s.site,at));
      const use=sameCell(hub,at)?'hub':sameCell(mill,at)?'mill':sameCell(rack,at)?'rack':slot?'tank':'free';
      const distance=Math.abs(bi-(mill||hub).bi)+Math.abs(bj-(mill||hub).bj);
      cells.push({...at,use,slot:slot?.id,distance});
    }
  }
  return cells;
}
export function suggestCell(cells,previous) {
  const available=cells.filter(c=>c.use==='free');
  return available.find(c=>sameCell(c,previous)) ??
    available.sort((a,b)=>a.distance-b.distance||a.bj-b.bj||a.bi-b.bi)[0];
}
export function harvestWindow(start,days,day,departure) {
  const finish=start+days;
  const left=Math.max(0,finish-day);
  const room=departure-Math.max(finish,day);
  return { finish,left,room,early:room>1e-9,percent:Math.max(0,Math.min(100,(1-left/days)*100)) };
}
