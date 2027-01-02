// 六个等距制图符号共用同一组投影轴和分层笔触。灯数按当时的占用量绘制。
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
export function stationArt(index,count) {
  const ink=['#33484e','#24363d','#1a2a32'];
  const on=['#68b9a8','#346b67','#295253'];
  const warm=['#dbab72','#9b6d47','#6c4b3a'];
  const point=(x,y,h)=>[62+(x-y)*1.46,12+(x+y)*.57-h];
  const path=(pts,fill)=>'<path d="M'+pts.map(p=>p.join(' ')).join('L')+'Z" fill="'+fill+'"/>';
  const box=(x,y,w,d,h,base=0,c=ink)=>{
    const p=(xx,yy,z=h)=>point(x+xx,y+yy,base+z);
    return path([p(0,d),p(w,d),p(w,d,0),p(0,d,0)],c[1])+
      path([p(w,0),p(w,d),p(w,d,0),p(w,0,0)],c[2])+
      path([p(0,0),p(w,0),p(w,d),p(0,d)],c[0]);
  };
  let g=box(0,0,36,36,4,-4);
  if(index===0){
    g+=repeat(4,j=>repeat(4,i=>box(1+i*9,1+j*9,7,7,1,0,i+j*4<count?warm:ink)));
    g+=repeat(4,j=>repeat(3,i=>box(2+i*9,2+j*9,5,.7,.2,1)));
    g+=box(29,20,4,6,5,1,on)+box(28,25,6,1,2,2);
  }else if(index===1){
    g+=box(5,5,25,14,7)+box(7,7,14,10,5,7)+box(23,8,5,9,4,7,count?warm:ink);
    g+=repeat(5,i=>box(7+i*5,19,3,9,3))+box(6,26,25,4,4,0,count?on:ink);
    g+=repeat(3,i=>box(7+i*4,8,2,8,1,12))+box(4,12,1,18,2,3);
  }else if(index===2){
    g+=repeat(4,i=>repeat(4,j=>box(3+i*8,6,5,24,1.8,3*j,i<count?on:ink)));
    g+=box(2,20,1,2,15)+box(34,20,1,2,15)+box(2,20,33,2,1,15)+box(24,19,5,4,4,13,warm);
  }else if(index===3){
    g+=repeat(3,j=>repeat(4,i=>box(3+i*8,4+j*10,6,8,6,0,i+j*4<count?warm:ink)));
    g+=box(5,2,1,32,1,9)+box(30,2,1,32,1,9)+box(4,14,28,2,2,10,on);
  }else if(index===5){
    g+=box(4,8,28,20,2)+box(31,7,4,22,12,2,warm);
    g+=repeat(2,k=>box(5,9,25,18,2,3+7*k)+repeat(4,i=>repeat(3,j=>box(6+6*i,10+j*5,5,4,3,5+k*7,k<count?on:ink))));
    g+=repeat(3,j=>box(5,9+j*7,25,3,1,17,on))+box(5,27,1,1,17)+box(30,27,1,1,17);
  }else{
    g+=box(3,12,30,12,6,1)+box(4,10,3,16,8,1);
    g+=repeat(4,i=>box(8+i*5,13,4,10,6,7,i<count?on:ink));
    g+=box(28,14,6,8,5,7)+box(30,14,3,8,2,9,warm)+box(5,5,25,1,1)+box(5,30,25,1,1);
  }
  return `<svg viewBox="0 0 124 62" stroke="#8da6a8" stroke-width=".64" stroke-linejoin="round" aria-hidden="true">
    <path d="M2 10V3h8m104 0h8v7M2 52v7h8m104 0h8v-7M0 33h124M62 2v57" stroke-dasharray="3 3" opacity=".45"/>${g}</svg>`;
}

// 以此刻为左端，仅投影有确定时间的工作。左侧空心菱形是换单日，圆点是定时交接。
export function timeChart(s) {
  const x=day=>56+Math.min(72,Math.max(0,day-s.day))*4;
  const truck=s.haul?.due!=null;
  const reclaim=!!s.compost?.busy;
  const labels=['车间','培育','补给','联供'];
  if(truck)labels.push('挂车');
  if(reclaim)labels.push('回肥');
  const height=labels.length*21;
  const tick=repeat(13,i=>`<path d="M${56+i*24} 16v${height-1}" stroke="#33444b" ${i%2?'stroke-dasharray="2 4"':''}/>
    ${i%2?'':'<text x="'+(56+i*24)+'" y="10" text-anchor="middle">'+(i?'+'+i*6:'现在')+'</text>'}`);
  const tracks=labels.map((label,i)=>`<text x="1" y="${31+i*21}">${label}</text><path d="M56 ${27+i*21}h288" stroke="#46565a"/>`).join('');
  const color='#91e1cf', amber='#f5b27a';
  const diamond=(day,y,c)=>`<path d="M${x(day)} ${y-4}l4 4-4 4-4-4z" stroke="${c}" fill="#19252c"/>`;
  const mark=(day,y,c)=>`<path d="M56 ${y}H${x(day)}" stroke="${c}" stroke-width="2"/><circle cx="${x(day)}" cy="${y}" r="3" fill="${c}"/>`;
  let marks=mark(s.ship.due,90,s.ship.chosen&&!s.ship.ready?amber:color);
  if(truck)marks+=mark(s.haul.due,111,s.haul.phase==='load'?amber:color);
  if(reclaim){
    const y=height+6;
    const bin=s.compost;
    if(bin.hopper)marks+=mark(bin.finish,y,color);
    marks+=mark(bin.due,y,color);
    if(!bin.rush)marks+=mark(bin.first,y,amber);
  }
  for(const r of s.rack?.rows||[])if(r.due!==null)marks+='<rect x="'+(x(r.due)-3)+'" y="'+(r.i?49:41)+'" width="6" height="6" fill="'+color+'" stroke="#16232b"/>';
  if(s.meal?.job)marks+=mark(s.meal.job.at,54,color);
  if(s.meal?.order)marks+=diamond(s.meal.end,54,amber);
  if(s.fresh?.run)marks+=mark(s.fresh.due,69,color);
  if(s.fresh?.ready)marks+=mark(s.fresh.closes,69,amber);
  if(s.mill.job) marks+=mark(s.mill.job.doneAt,27,color);
  else if(s.mill.state==='build') marks+=mark(s.mill.readyAt,27,amber);
  s.slots.forEach((t,i)=>{marks+=mark(t.end,48+(i-(s.slots.length-1)/2)*4,s.duty===t.slot?color:amber);});
  for(let n=0;n<3;n++) {
    const day=s.offer.next+n*24;
    if(day<=s.day+72+1e-9) marks+=diamond(day,69,color);
  }
  return `<svg viewBox="0 0 359 ${height+21}" fill="#a9bdc0" font-size="10.5" aria-label="未来七十二日已知节点">${tick}${tracks}${marks}</svg>`;
}
