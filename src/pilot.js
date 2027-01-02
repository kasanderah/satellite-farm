// 指引只读已结算的农场数据。用户自行确认每一笔交易和每一次快进。
const $ = id => document.getElementById(id);
const money = n => Math.round(n).toLocaleString('en-US');
const days = n => (Math.ceil(Math.max(0,n)*10)/10).toFixed(1);
export const PRACTICE_KEY='ringsheaf.gpt.practice.v1';

const chapters = [
  ['从一格田到第一笔菜款','你在环带内表面经营农场。先把一批菜送进鲜柜，看一次从购苗到收款的全过程。演练使用单独的农场。',[
    ['选一格田','按 G 打开田间图，选结球甘蓝和 05 号格。开局有底肥，购苗款会在排种时扣除。'],
    ['比较两种栽法','常规收 96 L，刚好一柜。建议试试加密移栽，多付 350，落苗速度减半，常规田多收 24 L。点排种才下单。'],
    ['看一次移栽','按 T 点「快进到交接」。加密栽植中途可点「看移栽」，用 1、2、3 换机位，T 返回。继续快进到收获。'],
    ['先上柜再出售','在值班台点仓库。采后 4 日内点「甘蓝上柜寄售」，柜中 96 L 已留好。加密栽植的余菜可点出售，立刻收回 2,700。'],
    ['等钱到账','回 T 继续交接。中途若遇到新船期，未接单可直接再快进。上柜 12 日后自动收款，交班记录可复查。'],
  ]],
  ['多收的东西往哪里去','先挑一条感兴趣的路线。进入 T 值班台可以打开各站，橙色提示表示需要你留意。',[
    ['短季薯 → 补给','G 种短季薯，收获后在仓库交鲜薯补给。想自己管运输，先在 T 的田边挂车预约接货，装好后要手动发车。'],
    ['加工薯 → 粮食','G 种拉斯提卡。K 建厂后可制粉或冻干。车间只能同时做一批，薯皮还能在 T 的回肥仓制底肥。'],
    ['大麦 → 回肥','在 G 选饲料大麦，勾后挂打捆。先收粮，打捆清田后才有秸秆，可交包装点或送回肥仓。'],
    ['大豆 → 蛋白','K 榨油留下豆粕，大麦也能制料。按 B 领料开槽，成熟后要亲自收获。'],
    ['叶菜 → 食堂','L 开双层叶菜架，灯光影响采收。采后选择鲜柜或配餐，叶菜与甘蓝共用柜位。'],
    ['多余库存 → 外运','I 分批选货，J 查联供货单和开航时间。提早卖空原料会影响加工、配餐或交货。'],
  ]],
  ['看时间、看库存、看存档','不确定下一步时先按 T。查看交班记录的第一行，再找对应的区域。',[
    ['看环面','左键拖动平移，右键拖动旋转，滚轮缩放。C 切换培育层，H 隐藏或恢复界面。按 ? 打开本手册。'],
    ['推进时间','P 暂停或继续。值班台打开时阅览暂停。「快进一项」看下一条记录，「快进到交接」跳过自动流转。快进会真实生产、存档并停在暂停状态。'],
    ['看钱和货','右上角显示可用营收。寄售、外运都要等结款。仓库的出售比例作用于同类堆叠，要挑某一批请按 I。'],
    ['误操作','田间图点已选空格可取消。已排种但还在等开工时，点那一格可撤回。已上柜的菜要等自动结款。'],
    ['保存进度','看右下角保存状态。演练农场单独保存，刷新可续玩。用原来的浏览器和打开方式继续，避免同时开两个游戏页。'],
  ]],
];

function figure(){
  const grid=Array.from({length:16},(_,k)=>{
    const x=(k%4)*27, y=(k>>2)*23, hot=k===4;
    return '<rect x="'+x+'" y="'+y+'" width="24" height="20" fill="'+(hot?'#e9b77b':'#28484a')+'" stroke="'+(hot?'#fed8a3':'#6fa098')+'"/>';
  }).join('');
  return '<svg viewBox="0 0 184 110" aria-hidden="true" fill="none"><path d="M8 56h168M92 4v102" stroke="#7eada2" stroke-dasharray="3 4"/><g transform="matrix(.76 .42 -.84 .46 90 11)">'+grid+'</g><path d="M61 32V11H19" stroke="#f5c088"/><text x="6" y="25" font-size="12" fill="#fed8a3">05</text></svg>';
}

export function installManual({practice,clock,save,canSwitch,visit,returnFarm}) {
  const panel=$('manual'), rail=$('guide-rail'), start=$('guide-go');
  const tabs=[...panel.querySelectorAll('[data-guide]')];
  let hasPractice=false;
  try{hasPractice=!!localStorage.getItem(PRACTICE_KEY);}catch{}
  const cue=practice?'回正式农场':hasPractice?'继续独立演练':'开始独立演练';
  document.body.classList.toggle('drill',practice);
  rail.hidden=false;
  if(practice){
    $('brand').querySelector('small').textContent='演练手册';
    start.textContent='回正式农场';
    document.title='环穗 · 独立演练';
  }else if(hasPractice)start.textContent='继续演练　›';
  function chapter(i) {
    const [heading,txt,lines]=chapters[i];
    tabs.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    $('guide-page').innerHTML='<figure>'+figure()+'<figcaption><h3>'+heading+'</h3>'+txt+'</figcaption></figure><ol>'+
      lines.map(([name,t],n)=>'<li><i>0'+(n+1)+'</i><b>'+name+'</b><span>'+t+'</span></li>').join('')+'</ol>';
    panel.scrollTop=0;
  }
  function show(i=0) {
    if(document.querySelector('dialog[open]'))return;
    clock();
    chapter(i);
    $('guide-slot').textContent=practice?'正在独立演练。回正式农场会保存这次演练，可从手册继续。':'演练和正式农场各自保存。可随时点左上角「环穗」切换，正式进度会保留。';
    $('guide-switch').textContent=cue;
    $('guide-stay').textContent=practice?'继续演练':'留在正式农场';
    $('guide-switch').disabled=!canSwitch();
    panel.showModal();
  }
  function close(){clock();panel.close();}
  for(const b of tabs)b.onclick=()=>chapter(+b.dataset.guide);
  $('guide-close').onclick=$('guide-stay').onclick=close;
  panel.oncancel=e=>{e.preventDefault();close();};
  $('brand').onclick=()=>show();
  start.onclick=()=>practice && canSwitch() ? $('guide-switch').click() : show();
  $('guide-open').onclick=()=>show(1);
  $('guide-hide').onclick=()=>{rail.hidden=true;};
  $('guide-switch').onclick=()=>{
    if(!canSwitch())return;
    clock();
    if(!save()){
      $('guide-slot').textContent='存档没有成功，已留在当前农场。请检查浏览器存储。';
      return;
    }
    const url=new URL(location.href);
    if(practice)url.searchParams.delete('practice');
    else url.searchParams.set('practice','1');
    location.replace(url.href);
  };
  $('visit-again').onclick=visit;
  $('sh-back').onclick=()=>{returnFarm();show(1);};
  return {show,close};
}

// 收获后先看能不能上柜。已有寄售单时分清库存与在柜的货，绝不自动卖货。
export function practiceStep(s) {
  const c=s.fresh, veg=s.stock.cabbage||0;
  const focus=s.fields.find(f=>f.heading==='transplant');
  if(c.run){
    if(veg>0&&s.fresh.waiting) return ['05','冷链甘蓝仍能赶上下一柜。快进到结款，再去仓库上柜。','skip'];
    if(veg>0)return ['04','仓里还剩 '+veg+' L 甘蓝。可到仓库单独出售，柜中寄售不受影响。','warehouse'];
    return ['05','还需 '+days(c.left)+' 日到账 '+money(c.run.pay)+'。未接联供时，遇到新船期再快进一次。','skip'];
  }
  if(c.ready)return ['04','先去仓库，点「上柜寄售」。本批还剩 '+days(c.closes-s.day)+' 日可上柜。','warehouse'];
  if(veg>0)return ['04','这批甘蓝可在仓库直接出售。普通菜采后 4 日内才可上柜。','warehouse'];
  if(c.last)return ['✓','寄售到账 '+money(c.last.pay)+'。','done'];
  if(focus)return ['03','点「看移栽」观察农机，按 T 返回。继续快进就能等到收获。','fields'];
  if(s.haul.ready)return ['03','先在田边挂车发车回仓，再快进到交接。','truck'];
  if(!s.fields.some(f=>f.active)&&Object.values(s.stock).some(q=>q>0))return ['04','仓内已有收获。先点仓库看看可用的货，再决定出售或加工。','warehouse'];
  if(s.fields.some(f=>f.active))return ['03','作业已排好。点「快进到交接」，收获后去仓库。快进会保存进度。','skip'];
  if(s.fields.some(f=>f.last?.crop==='cabbage'))return ['✓','本季已结束。下次若想寄售，收获后先上柜，再卖余量。','done'];
  return ['01','打开田间图，选「结球甘蓝」和一个空格。','fields'];
}

export function shiftCue(s,run,net){
  const text=$('sh-path'), back=$('sh-back');
  const [n,tip,target]=practiceStep(s);
  const balance=net===0?'与开局持平':(net>0?'比开局多 ':'比开局少 ')+money(Math.abs(net));
  text.textContent=run?'演练推进中 · 可随时点击立即停止':'演练 '+n+'　'+tip+
    (target==='done'?' 当前余额'+balance+'。':'');
  back.hidden=!!run||target!=='done';
  const wanted=target==='skip'?$('sh-skip'):target==='truck'?$('sh-truck'):
    target==='done'?back:$('sh-stations').hidden?$('sh-home'):document.querySelector('[data-station="'+target+'"]');
  for(const b of document.querySelectorAll('#shift .cue'))if(b!==wanted||run)b.classList.remove('cue');
  if(!run)wanted?.classList.add('cue');
}

export function plotCue({rows,draft,cropId,dense,layer,stock,active}){
  const note=$('plot-note'), visit=$('visit-again');
  const live=active||stock||rows.some(r=>r.running||r.record?.crop==='cabbage');
  const cell=rows[4]?.ready?4:rows.findIndex(r=>r.ready);
  let target='', msg='';
  if(layer==='work'){
    if(live||cell<0){
      msg='03　下一站是值班台。点「快进到交接」，收获甘蓝后先上柜。';
      target='#visit-again';
    }else if(cropId!=='cabbage'){
      msg='01　先选下方「结球甘蓝」。种苗可直接买，机队会自动整地。';
      target='[data-sow="cabbage"]';
    }else if(!draft){
      msg='01　点 '+String(cell+1).padStart(2,'0')+' 号空格。先种一格，方便看清每笔收支。';
      target='#plot-grid button:nth-child('+(cell+1)+')';
    }else if(draft>1){
      msg='01　已选多格。再点多选的格子可移除，一格就够演练。';
      target='#plot-clear';
    }else if(!dense){
      msg='02　试点「加密移栽」看苗钱变化。也可以按普通株距直接排种。';
      target='#plot-dense';
    }else{
      msg='02　加密后落苗半速，多收 24 L。点下方「排种结球甘蓝」确认。';
      target='#plot-submit';
    }
  }
  $('plot-map').classList.toggle('learning',!!msg && !live);
  note.classList.toggle('instruct',!!msg);
  if(msg)note.textContent=msg;
  visit.hidden=!live;
  const wanted=target&&document.querySelector(target);
  for(const b of document.querySelectorAll('#plot-map .cue'))if(b!==wanted)b.classList.remove('cue');
  if(wanted&&!wanted.classList.contains('cue')){
    wanted.classList.add('cue');
    if(!document.body.classList.contains('contract-view'))wanted.scrollIntoView({block:'nearest'});
  }
}

export function storeCue(c,stock,visit){
  const sheet=$('sheet');
  if(!sheet.classList.contains('store-mode'))return;
  let bar=$('store-path');
  if(!bar){
    bar=document.createElement('div');bar.id='store-path';
    bar.innerHTML='<span></span><button id="store-next" type="button">回值班台　T</button>';
    sheet.prepend(bar);$('store-next').onclick=visit;
  }
  const veg=stock.filter(l=>l.crop==='cabbage').reduce((a,l)=>a+l.liters,0);
  let id='store-next', msg='点「回值班台」看交班记录和下一步。';
  if(c.ready){
    id='fs-send';msg='04　先点下方「上柜寄售」锁定 '+c.qty+' L。上面的「出售」会直接卖掉选中的库存。';
  }else if(c.run&&c.waiting)msg='仓里还有能赶上下一轮的菜，回值班台快进到腾柜再决定。';
  else if(c.run&&veg>0){
    msg='04　柜中 '+c.run.liters+' L 等待结款。仓里还有 '+veg+' L 甘蓝，确认选中甘蓝再点「出售」。';
    if(stock.every(l=>l.crop==='cabbage'))id='sell';
  }else if(c.run)msg='05　柜中 '+c.run.liters+' L 预计到账 '+money(c.run.pay)+'。回值班台继续快进。';
  else if(veg)msg='这批菜已过上柜期，普通出售仍有效。';
  if(bar.firstChild.textContent!==msg)bar.firstChild.textContent=msg;
  for(const b of sheet.querySelectorAll('.cue'))if(b.id!==id)b.classList.remove('cue');
  $(id)?.classList.add('cue');
}
