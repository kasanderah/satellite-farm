// 框架 B · 最小闭环
// 整地和种植是两条平行的阶段链。硬作业锁住整块田，做完才改地面样子。
// 作业进行中可以按幅宽扫过下一道样子；做完蒙版拿掉，整块定稿。
// 软作业挂在阶段上，只报完成或错过，不写下一阶段。窗口过了记过期，不锁田。
// 硬作业进行中按 look 扫过田面，做完才整块换成这个样子。
// brush.enabled 只给可选刷色，默认关。打开时，软作业做完留下一层刷色，再按世界日淡掉，不改阶段 look。
// 有时长的阶段用 display 的起止色，按本阶段成长时间插值，跨阶段接得上，不瞬切。
// 生长和软窗记世界日。stepFarm 仍收真实秒，只在钟的边界换算。

import { DAY_SECONDS } from './world-clock.js';
import { CELL, cellsFromLegacyMps, mpsFromCells } from './modulus.js';
import { FIELD_BLOCK_LIST, prepSteps, blockBlurb } from './field-blocks.js';
import { freshSoil } from './soil.js';
import { moistureDelta } from './manual-jobs.js';
import { canBale, STRAW } from './straw.js';
import { isTransplant, TRANSPLANT, densityFactor, workPace } from './field-tools.js';

export const HUB_PLOT = 'C0';

export const MACHINE_CLASSES = {
  self: { id: 'self', name: '自走机', power: 'output' },
  hitch: { id: 'hitch', name: '拖挂', power: 'demand' },
  air: { id: 'air', name: '飞行机', power: 'output' },
};

// 能力键用中文名。以后的联合覆盖按这个表对齐，这一刀不排挂具顺序。
export const CAPABILITIES = {
  犁田: { id: '犁田', name: '犁田' },
  播种: { id: '播种', name: '播种' },
  收割: { id: '收割', name: '收割' },
  收拾: { id: '收拾', name: '收拾' },
  追肥: { id: '追肥', name: '追肥' },
  培土: { id: '培土', name: '培土' },
};

export const GROUNDS = {
  raw: { id: 'raw', name: '未整地' },
  general: { id: 'general', name: '一般田地' },
};

export const FIELD_BLOCKS = {};

export function installFieldBlocks(list) {
  for (const id of Object.keys(FIELD_BLOCKS)) delete FIELD_BLOCKS[id];
  for (const id of Object.keys(PREP_RECIPES)) delete PREP_RECIPES[id];
  for (const doc of list || []) {
    FIELD_BLOCKS[doc.id] = doc;
    GROUNDS[doc.id] = { id: doc.id, name: doc.name, color: doc.groundColor || '#5c5348' };
    const recipeId = doc.recipeId || doc.id;
    PREP_RECIPES[recipeId] = {
      id: recipeId,
      name: doc.recipeName || doc.name,
      target: doc.id,
      targetName: doc.name,
      steps: prepSteps(doc),
      tip: blockBlurb(doc),
      yieldMul: Number(doc.yieldMul) > 0 ? Number(doc.yieldMul) : 1,
      families: doc.families || [],
    };
  }
}

// look 为「不影响」时，这道作业自己不充当阶段样子。
// 硬作业的进行中扫色用 look，不看 brush.enabled。
// brush 是另外的可选刷色，默认关。关着时软作业不扫，做完也不写入田面。
const BRUSH_OFF = { enabled: false };
export const JOBS = {
  bale: { id: 'bale', name: '打捆', kind: 'hard', caps: ['收拾'], look: 'general', brush: { ...BRUSH_OFF, look: 'general' } },
  plow: { id: 'plow', name: '犁地', kind: 'hard', caps: ['犁田'], look: 'general', brush: { ...BRUSH_OFF, look: 'general' } },
  sow: { id: 'sow', name: '播种', kind: 'hard', caps: ['播种'], look: 'sown', brush: { ...BRUSH_OFF, look: 'sown' } },
  harvest: { id: 'harvest', name: '收割', kind: 'hard', caps: ['收割'], look: 'harvested', brush: { ...BRUSH_OFF, look: 'harvested' } },
  tidy: { id: 'tidy', name: '收拾', kind: 'hard', caps: ['收拾'], look: 'general', brush: { ...BRUSH_OFF, look: 'general' } },
  topdress: { id: 'topdress', name: '追肥', kind: 'soft', caps: ['追肥'], look: '不影响', brush: { ...BRUSH_OFF, look: 'mature' } },
  spray: { id: 'spray', name: '撒药', kind: 'soft', caps: ['撒药'], look: '不影响', brush: { ...BRUSH_OFF, look: 'mature' } },
  hill: { id: 'hill', name: '培土', kind: 'soft', caps: ['培土'], look: '不影响', brush: { ...BRUSH_OFF, look: 'mature' } },
  irrigate: { id: 'irrigate', name: '喷灌', kind: 'soft', caps: ['喷灌'], manual: true, look: '不影响', brush: { ...BRUSH_OFF, look: '不影响' } },
};

export const PREP_RECIPES = {};
installFieldBlocks(FIELD_BLOCK_LIST);

export const GROW_DAYS = 12;
// 1× 下的现实秒。12 世界日前段 × 720 现实秒/世界日。烂地和收获后不计入。
export const GROW_SECONDS = GROW_DAYS * DAY_SECONDS;
// 回库待机 1 世界日。和世界钟同一口：1× 下 1 世界日 = 12 现实分钟。
export const STANDBY_DAYS = 1;
export const STANDBY_SECONDS = STANDBY_DAYS * DAY_SECONDS;

export const PLANT_CROPS = {
  lastika: {
    id: 'lastika',
    name: '拉斯提卡',
    family: 'potato',
    tip: '12 世界日。第 4–6 日撒药，第 5–6 日追肥把产量翻倍，培土加 1 点品质，第 11–12 日收获。错过收获就进烂地。深垄田块上产量再 ×1.2。',
    grounds: ['general', 'deepridge'],
    growDays: GROW_DAYS,
    growSeconds: GROW_SECONDS,
    yieldBase: 100,
    qualityBase: 1,
    // 100% 跟收获硬窗起点走，不另记一条日数。超过 maxHarvest 不能开工收获。
    maturity: { maxHarvest: 120, rotLine: 120 },
    // along 是株距，4.2 m 格里 12 株。row 只给旧画面兜底，主进程行距读田地类型。
    visual: { shape: 'bush', tex: 'ridges', height: 0.7, row: 0.7, along: 0.35 },
    graph: {
      entry: { job: 'sow', to: 'seedling' },
      edges: [
        { from: 'seedling', to: 'develop', kind: 'natural' },
        { from: 'develop', to: 'mature', kind: 'natural' },
        { from: 'mature', to: 'after', kind: 'hard', job: 'harvest' },
        { from: 'mature', to: 'rot', kind: 'natural' },
        { from: 'rot', to: 'exit', kind: 'hard', job: 'tidy' },
        { from: 'after', to: 'exit', kind: 'hard', job: 'tidy' },
      ],
    },
    stages: [
      { id: 'seedling', name: '青苗', role: 'head', kind: 'time', look: 'sown', days: 2, color: '#51542c', display: { from: { color: '#4a4844', cover: 0.16 }, to: { color: '#51542c', cover: 0.42 } }, jobs: [] },
      { id: 'develop', name: '发育', role: 'node', kind: 'time', look: 'sown', days: 6, color: '#6a7340', display: { from: { color: '#51542c', cover: 0.42 }, to: { color: '#6a7340', cover: 0.72 } }, jobs: [
        { job: 'topdress', kind: 'soft', name: '追肥', from: 5, to: 6, yieldMul: 2 },
        { job: 'spray', kind: 'soft', name: '撒药', from: 4, to: 6 },
      ] },
      { id: 'mature', name: '成熟', role: 'node', kind: 'time', look: 'mature', days: 4, color: '#787c32', display: { from: { color: '#6a7340', cover: 0.72 }, to: { color: '#787c32', cover: 0.95 } }, jobs: [
        { job: 'hill', kind: 'soft', name: '培土', from: 8, to: 10, qualityAdd: 1 },
        { job: 'harvest', kind: 'hard', name: '收获', from: 11, to: 12 },
      ] },
      { id: 'rot', name: '烂地', role: 'rot', kind: 'rot', look: 'rot', color: '#5c4636', jobs: [
        { job: 'tidy', kind: 'hard', name: '收拾', full: true },
      ] },
      { id: 'after', name: '收获后', role: 'tail', kind: 'tail', look: 'harvested', color: '#b59a63', jobs: [
        { job: 'tidy', kind: 'hard', name: '收拾', full: true },
      ] },
    ],
  },
  soy: {
    id:'soy',name:'大豆',family:'legume',
    tip:'分枝后结荚，生长第 65 至 77 日收获。原豆能直售，也能进车间榨油。豆粕可售或调给培育层。',
    grounds:['general','deepridge'],growDays:77,growSeconds:77*DAY_SECONDS,
    yieldBase:120,qualityBase:1,
    maturity:{fullAt:65,maxHarvest:77/65*100,rotLine:77/65*100},
    visual:{shape:'bush',tex:'drill',height:.8,row:.5,along:.3},
    graph:{
      entry:{job:'sow',to:'branch'},
      edges:[
        {from:'branch',to:'pod',kind:'natural'},
        {from:'pod',to:'bean',kind:'natural'},
        {from:'bean',to:'after',kind:'hard',job:'harvest'},
        {from:'bean',to:'rot',kind:'natural'},
        {from:'rot',to:'exit',kind:'hard',job:'tidy'},
        {from:'after',to:'exit',kind:'hard',job:'tidy'},
      ],
    },
    stages:[
      {id:'branch',name:'出苗分枝',role:'head',kind:'time',look:'sown',days:20,color:'#627343',
        display:{from:{color:'#454a3c',cover:.12},to:{color:'#627343',cover:.50}},jobs:[]},
      {id:'pod',name:'开花结荚',role:'node',kind:'time',look:'sown',days:45,color:'#969449',
        display:{to:{color:'#969449',cover:.92}},jobs:[]},
      {id:'bean',name:'黄荚待收',role:'node',kind:'time',look:'mature',days:12,color:'#b3925b',
        display:{to:{color:'#b3925b',cover:.79}},jobs:[{job:'harvest',kind:'hard',name:'收获',from:65,to:77}]},
      {id:'rot',name:'失收',role:'rot',kind:'rot',look:'rot',color:'#685944',jobs:[{job:'tidy',kind:'hard',name:'收拾',full:true}]},
      {id:'after',name:'豆茬',role:'tail',kind:'tail',look:'harvested',color:'#887149',jobs:[{job:'tidy',kind:'hard',name:'收拾',full:true}]},
    ],
  },
  cabbage: {
    id:'cabbage',name:'结球甘蓝',family:'leaf',
    tip:'商店购苗，移栽后 56 至 66 日收获。仓库直售或采后 4 日内上鲜菜柜，柜位一次一批，12 日后收款。',
    grounds:['general','deepridge'],growDays:66,growSeconds:66*DAY_SECONDS,
    yieldBase:96,qualityBase:1,
    maturity:{fullAt:56,maxHarvest:66/56*100,rotLine:66/56*100},
    visual:{shape:'rosette',tex:'beds',height:.45,row:.7,along:.55},
    graph:{
      entry:{job:'sow',to:'transplant'},
      edges:[
        {from:'transplant',to:'leaf',kind:'natural'},
        {from:'leaf',to:'head',kind:'natural'},
        {from:'head',to:'after',kind:'hard',job:'harvest'},
        {from:'head',to:'rot',kind:'natural'},
        {from:'rot',to:'exit',kind:'hard',job:'tidy'},
        {from:'after',to:'exit',kind:'hard',job:'tidy'},
      ],
    },
    stages:[
      {id:'transplant',name:'缓苗',role:'head',kind:'time',look:'sown',days:14,color:'#577c60',
        display:{from:{color:'#46564a',cover:.12},to:{color:'#577c60',cover:.43}},jobs:[]},
      {id:'leaf',name:'莲座与结球',role:'node',kind:'time',look:'sown',days:42,color:'#729f88',
        display:{to:{color:'#729f88',cover:.91}},jobs:[]},
      {id:'head',name:'紧球待收',role:'node',kind:'time',look:'mature',days:10,color:'#97b890',
        display:{to:{color:'#97b890',cover:.97}},jobs:[{job:'harvest',kind:'hard',name:'收获',from:56,to:66}]},
      {id:'rot',name:'失收',role:'rot',kind:'rot',look:'rot',color:'#685944',jobs:[{job:'tidy',kind:'hard',name:'收拾',full:true}]},
      {id:'after',name:'残叶',role:'tail',kind:'tail',look:'harvested',color:'#858670',jobs:[{job:'tidy',kind:'hard',name:'收拾',full:true}]},
    ],
  },
  feed_barley: {
    id: 'feed_barley',
    name: '饲料大麦',
    family: 'grain',
    tip: '分蘖、灌浆后转金黄。生长第 43 至 51 日可收，不用培土。原粮可直售，也可在仓库制成饲料。深垄行疏，谷物没有薯类加成。',
    grounds: ['general', 'deepridge'],
    growDays: 51, growSeconds: 51 * DAY_SECONDS,
    yieldBase: 120, qualityBase: 1,
    maturity: { fullAt: 43, maxHarvest: 51 / 43 * 100, rotLine: 51 / 43 * 100 },
    visual: { shape: 'ear', tex: 'drill', height: 0.9, row: 0.4, along: 0.28 },
    graph: {
      entry: { job: 'sow', to: 'tiller' },
      edges: [
        { from: 'tiller', to: 'fill', kind: 'natural' },
        { from: 'fill', to: 'grain', kind: 'natural' },
        { from: 'grain', to: 'after', kind: 'hard', job: 'harvest' },
        { from: 'grain', to: 'rot', kind: 'natural' },
        { from: 'rot', to: 'exit', kind: 'hard', job: 'tidy' },
        { from: 'after', to: 'exit', kind: 'hard', job: 'tidy' },
      ],
    },
    stages: [
      { id: 'tiller', name: '分蘖', role: 'head', kind: 'time', look: 'sown', days: 15, color: '#77844b',
        display: { from: { color: '#4b4a40', cover: .14 }, to: { color: '#77844b', cover: .57 } }, jobs: [] },
      { id: 'fill', name: '灌浆', role: 'node', kind: 'time', look: 'sown', days: 28, color: '#c8a35c',
        display: { to: { color: '#c8a35c', cover: .94 } }, jobs: [] },
      { id: 'grain', name: '待收麦', role: 'node', kind: 'time', look: 'mature', days: 8, color: '#e2bd80',
        display: { to: { color: '#e2bd80', cover: .89 } },
        jobs: [{ job: 'harvest', kind: 'hard', name: '收获', from: 43, to: 51 }] },
      { id: 'rot', name: '失收', role: 'rot', kind: 'rot', look: 'rot', color: '#65513b',
        jobs: [{ job: 'tidy', kind: 'hard', name: '收拾', full: true }] },
      { id: 'after', name: '麦茬', role: 'tail', kind: 'tail', look: 'harvested', color: '#a58a52',
        jobs: [{ job: 'tidy', kind: 'hard', name: '收拾', full: true }] },
    ],
  },
  tuber: {
    id: 'tuber',
    name: '短季薯',
    family: 'potato',
    tip: '5 世界日的短循环。培土加品质，第 4–5 日收获。植株是朝向镜头的片子，用来和拉斯提卡的体积对照。深垄田块上产量 ×1.2。',
    grounds: ['general', 'deepridge'],
    growDays: 5,
    growSeconds: 5 * DAY_SECONDS,
    yieldBase: 80,
    qualityBase: 1,
    maturity: { maxHarvest: 120, rotLine: 120 },
    // 株距 0.42 m，一格 10 株。row 不驱动垄距。
    visual: { shape: 'bush', tex: 'ridges', height: 0.48, row: 0.7, along: 0.42 },
    paints: {
      raw: '#6f6a61',
      young: '#6a7340',
      ripe: '#81683f',
      straw: '#b59a63',
      sown: '#4a4844',
      mature: '#81683f',
      harvest: '#b59a63',
    },
    graph: {
      entry: { job: 'sow', to: 'sprout' },
      edges: [
        { from: 'sprout', to: 'bulking', kind: 'natural' },
        { from: 'bulking', to: 'after', kind: 'hard', job: 'harvest' },
        { from: 'bulking', to: 'rot', kind: 'natural' },
        { from: 'rot', to: 'exit', kind: 'hard', job: 'tidy' },
        { from: 'after', to: 'exit', kind: 'hard', job: 'tidy' },
      ],
    },
    stages: [
      { id: 'sprout', name: '出芽', role: 'head', kind: 'time', look: 'sown', days: 2, color: '#6a7340', display: { from: { color: '#4a4844', cover: 0.12 }, to: { color: '#6a7340', cover: 0.4 } }, jobs: [] },
      { id: 'bulking', name: '结薯', role: 'node', kind: 'time', look: 'mature', days: 3, color: '#81683f', display: { from: { color: '#6a7340', cover: 0.4 }, to: { color: '#81683f', cover: 0.86 } }, jobs: [
        { job: 'hill', kind: 'soft', name: '培土', from: 2, to: 4, qualityAdd: 1 },
        { job: 'harvest', kind: 'hard', name: '收获', from: 4, to: 5 },
      ] },
      { id: 'rot', name: '烂地', role: 'rot', kind: 'rot', look: 'rot', color: '#5c4636', jobs: [
        { job: 'tidy', kind: 'hard', name: '收拾', full: true },
      ] },
      { id: 'after', name: '收获后', role: 'tail', kind: 'tail', look: 'harvested', color: '#b59a63', jobs: [
        { job: 'tidy', kind: 'hard', name: '收拾', full: true },
      ] },
    ],
  },
};

export const OMNI = {
  id: 'omni',
  classId: 'self',
  className: '自走机',
  integral: true,
  name: '万能农机',
  caps: ['犁田', '播种', '收割', '收拾', '追肥', '培土', '喷灌'],
  origin: 3.2,
  // 1 格宽。1× 下 32 格/现实分钟：32 趟走完 32 格的田，大约半小时。
  width: CELL,
  workCells: 32 / 60,
  cruiseCells: cellsFromLegacyMps(28),
  workSpeed: mpsFromCells(32 / 60),
  cruiseSpeed: mpsFromCells(cellsFromLegacyMps(28)),
  powerOutKw: 80,
  energy: 'electric',
  energyKwh: 180,
};

// 拖拉机自己不带作业能力，犁挂上去才有犁田。幅宽乘速度低于一体机，一体机空闲时不会抢它的活。
export const TRACTOR = {
  id: 'tractor',
  classId: 'self',
  className: '自走机',
  integral: false,
  name: '拖拉机',
  caps: [],
  origin: 2.4,
  width: 3,
  workCells: cellsFromLegacyMps(12),
  cruiseCells: cellsFromLegacyMps(20),
  workSpeed: mpsFromCells(cellsFromLegacyMps(12)),
  cruiseSpeed: mpsFromCells(cellsFromLegacyMps(20)),
  powerOutKw: 55,
  energy: 'electric',
  energyKwh: 140,
};

export const PLOW = {
  id: 'plow',
  classId: 'hitch',
  className: '拖挂',
  name: '犁',
  caps: ['犁田'],
  width: 12,
  origin: 1.8,
  powerNeedKw: 35,
};

export function plotAddress(i, j, originI, originJ) {
  const x = i - originI;
  const y = j - originJ;
  return { hub: HUB_PLOT, x, y, code: `P(${x},${y})` };
}

export const BRUSH_FADE_DAYS = 2;

function hexRgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return [81, 84, 44];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function mixHex(a, b, t) {
  const u = Math.min(1, Math.max(0, t));
  const A = hexRgb(a);
  const B = hexRgb(b);
  const n = i => Math.round(A[i] + (B[i] - A[i]) * u).toString(16).padStart(2, '0');
  return `#${n(0)}${n(1)}${n(2)}`;
}

// 有时长的阶段：起点接到上一段终点，终点是本段 color。返回着色器的三段累计日和四节颜色。
export function stageDisplayStops(crop) {
  const timed = (crop?.stages || []).filter(stage => Number(stage.days) > 0);
  const colors = [];
  const covers = [];
  const stops = [];
  let prevColor = null;
  let prevCover = null;
  let acc = 0;
  for (const stage of timed) {
    const fromColor = stage.display?.from?.color || prevColor || stage.color || '#51542c';
    const toColor = stage.display?.to?.color || stage.color || fromColor;
    const fromCover = stage.display?.from?.cover ?? prevCover ?? 0.16;
    const toCover = stage.display?.to?.cover ?? fromCover;
    if (!colors.length) {
      colors.push(fromColor);
      covers.push(fromCover);
    }
    colors.push(toColor);
    covers.push(toCover);
    acc += Number(stage.days);
    stops.push(acc);
    prevColor = toColor;
    prevCover = toCover;
  }
  while (stops.length < 3) {
    stops.push(stops.at(-1) || 1);
    colors.push(colors.at(-1) || '#51542c');
    covers.push(covers.at(-1) ?? 0.5);
  }
  return { stops: stops.slice(0, 3), colors: colors.slice(0, 4), covers: covers.slice(0, 4) };
}

export function stageTint(crop, age) {
  const { stops, colors, covers } = stageDisplayStops(crop);
  const day = Math.max(0, age || 0);
  let t = 0;
  let a = colors[0];
  let b = colors[1];
  let ca = covers[0];
  let cb = covers[1];
  if (day <= stops[0]) t = day / Math.max(stops[0], 1e-6);
  else if (day <= stops[1]) {
    t = (day - stops[0]) / Math.max(stops[1] - stops[0], 1e-6);
    a = colors[1]; b = colors[2]; ca = covers[1]; cb = covers[2];
  } else {
    t = (day - stops[1]) / Math.max(stops[2] - stops[1], 1e-6);
    a = colors[2]; b = colors[3]; ca = covers[2]; cb = covers[3];
  }
  t = Math.min(1, Math.max(0, t));
  return { color: mixHex(a, b, t), cover: ca + (cb - ca) * t };
}

export function stageShadeG(field) {
  const crop = cropOfPlant(field);
  const stage = stageOf(crop, field?.plant?.stageId);
  if (crop && stage && Number(stage.days) > 0) {
    const cycle = cycleDays(crop) || 1;
    const age = Math.min(cycle, Math.max(0, growthAge(field)));
    return 2 + Math.min(0.999, age / cycle) * 3;
  }
  return lookG(field?.look, field?.heldFrac || 0);
}

export function lookG(look, growFrac = 0) {
  if (look === 'raw') return 0;
  if (look === 'general') return 1;
  if (look === 'sown') return 2 + Math.min(0.999, Math.max(0, growFrac)) * 3;
  if (look === 'mature') return 5;
  if (look === 'harvested') return 7;
  if (look === 'rot') return 8;
  return null;
}

// 空闲和做完：mask -1，整块一个颜色。作业中 sweep 把机具幅宽和趟进度交给着色器，next 是扫过之后的样子。
// 没下过第一道活的田 look 是 hold，空闲仍留开局定格冠层。犁地开工不换底：keep 表示未扫过继续用那套填充，扫过才换成下一道。做完整块才定稿。
export function fieldShader(unit) {
  if (!unit) return null;
  const sweep = unit.sweep;
  const sweeping = !!(sweep && sweep.width > 0);
  const g = unit.timed
    ? 2 + Math.min(0.999, Math.max(0, (unit.age || 0) / (unit.cycle || 1))) * 3
    : lookG(unit.look, unit.growFrac || 0);
  if (g == null && !sweeping) return null;
  if (!sweeping && unit.stageFade && unit.stageFade.span > 0 && unit.stageFade.left > 0) {
    const amt = Math.min(1, unit.stageFade.left / unit.stageFade.span);
    return { g: unit.stageFade.toG, fromG: unit.stageFade.fromG, mask: -5 - amt, next: null };
  }
  if (!sweeping && unit.brushFade && unit.brushFade.span > 0 && unit.brushFade.left > 0) {
    const amt = Math.min(1, unit.brushFade.left / unit.brushFade.span);
    return { g: g == null ? 2 : g, mask: -2 - amt, next: null };
  }
  if (sweeping) {
    const widthDm = Math.max(1, Math.round(sweep.width * 10));
    const along = Math.max(0, Math.min(1, sweep.alongFrac || 0));
    const prog = (sweep.pass || 0) + along;
    const nextG = lookG(sweep.look, 0);
    const next = nextG == null ? (g == null ? 0 : g) : nextG;
    const mask = widthDm * 100 + prog;
    if (g == null) return { keep: true, mask, next };
    return { g, mask, next };
  }
  return { g, mask: -1 };
}

export const TURN_SECONDS = 1.35;

export function hitchStub() {
  return {
    id: 'hitch-stub',
    classId: 'hitch',
    className: '拖挂',
    name: '挂具占位',
    caps: [],
    powerNeedKw: 0,
  };
}

export function createFarm() {
  return {
    fields: new Map(),
    machines: [],
    orders: [],
    queue: [],
    events: [],
    seq: 1,
  };
}

export function addField(farm, spec) {
  const field = {
    id: spec.id,
    length: spec.length > 0 ? spec.length : 128,
    width: spec.width > 0 ? spec.width : 128,
    soil: spec.soil || freshSoil(),
    get moisture() { return this.soil.moisture; },
    set moisture(n) { this.soil.moisture = n; },
    ground: spec.ground || 'raw',
    look: spec.look || 'raw',
    plot: spec.plot || null,
    prep: null,
    plant: null,
    lock: null,
  };
  farm.fields.set(field.id, field);
  return field;
}

export function addMachine(farm, spec) {
  const machine = {
    id: spec.id,
    classId: spec.classId,
    className: spec.className,
    integral: !!spec.integral,
    name: spec.name,
    caps: spec.caps.slice(),
    origin: spec.origin || 0,
    width: spec.width,
    workCells: spec.workCells != null ? spec.workCells : (spec.workSpeed != null ? cellsFromLegacyMps(spec.workSpeed) : 0),
    cruiseCells: spec.cruiseCells != null ? spec.cruiseCells : cellsFromLegacyMps(spec.cruiseSpeed || spec.workSpeed || 0),
    workSpeed: spec.workCells != null ? mpsFromCells(spec.workCells) : spec.workSpeed,
    cruiseSpeed: spec.cruiseCells != null ? mpsFromCells(spec.cruiseCells) : (spec.cruiseSpeed || spec.workSpeed),
    powerOutKw: spec.powerOutKw || 0,
    powerNeedKw: spec.powerNeedKw || 0,
    energy: spec.energy || null,
    energyKwh: spec.energyKwh || 0,
    energyLeft: spec.energyLeft != null ? spec.energyLeft : (spec.energyKwh || 0),
    hitchId: spec.hitchId || null,
    hostId: spec.hostId || null,
    busy: false,
  };
  farm.machines.push(machine);
  return machine;
}

export function mountHitch(farm, hitchId, hostId) {
  const hitch = farm.machines.find(m => m.id === hitchId);
  const host = farm.machines.find(m => m.id === hostId);
  if (!hitch || hitch.classId !== 'hitch') return { ok: false, reason: 'hitch' };
  if (!host || host.classId !== 'self') return { ok: false, reason: 'host' };
  if (hitch.hostId) return { ok: false, reason: 'mounted' };
  if ((host.powerOutKw || 0) < (hitch.powerNeedKw || 0)) return { ok: false, reason: 'power' };
  hitch.hostId = host.id;
  host.hitchId = hitch.id;
  return { ok: true };
}

function sparePlow(farm) {
  return farm.machines.find(m => m.classId === 'hitch' && m.caps.includes('犁田') && !m.hostId) || null;
}

function freeTractor(farm) {
  return farm.machines.find(m => m.classId === 'self' && !m.integral && !m.hitchId && (m.powerOutKw || 0) >= (PLOW.powerNeedKw || 0)) || null;
}

// 商店买进的拖拉机、犁、万能农机。拖拉机自己没有犁田，犁挂上才有。
export function installPlayerMachine(farm, kind, rigId) {
  if (!farm || rigId == null) return null;
  if (kind === 'omni') {
    const id = farm.machines.some(m => m.id === OMNI.id) ? `omni-${rigId}` : OMNI.id;
    addMachine(farm, { ...OMNI, id, caps: OMNI.caps.slice(), energyLeft: OMNI.energyKwh });
    return { id, role: '自走一体', caps: OMNI.caps.slice(), width: OMNI.width, hitchId: null, mounted: false };
  }
  if (kind === 'tractor') {
    const id = farm.machines.some(m => m.id === TRACTOR.id) ? `tractor-${rigId}` : TRACTOR.id;
    addMachine(farm, { ...TRACTOR, id, caps: TRACTOR.caps.slice(), energyLeft: TRACTOR.energyKwh });
    const plow = sparePlow(farm);
    if (plow && mountHitch(farm, plow.id, id).ok) {
      return { id, role: '拖拉机+犁', caps: PLOW.caps.slice(), width: PLOW.width, hitchId: plow.id, mounted: true };
    }
    return { id, role: '拖拉机', caps: [], width: TRACTOR.width, hitchId: null, mounted: false };
  }
  if (kind === 'plow') {
    const id = `plow-${rigId}`;
    addMachine(farm, { ...PLOW, id, caps: PLOW.caps.slice() });
    const host = freeTractor(farm);
    if (host && mountHitch(farm, id, host.id).ok) {
      return { id, role: '犁', caps: PLOW.caps.slice(), width: PLOW.width, hitchId: id, hostId: host.id, mounted: true };
    }
    return { id, role: '犁', caps: PLOW.caps.slice(), width: PLOW.width, hitchId: id, hostId: null, mounted: false };
  }
  return null;
}

function orderUsesMachine(order, machine) {
  if (!order || !machine) return false;
  if (order.machineId === machine.id) return true;
  if (machine.hitchId && order.hitchId === machine.hitchId) return true;
  if (machine.classId === 'hitch' && order.hitchId === machine.id) return true;
  return false;
}

export function removePlayerMachine(farm, machineId) {
  const machine = farm.machines.find(m => m.id === machineId);
  if (!machine) return { ok: true };
  const onOrder = farm.orders.some(order => orderUsesMachine(order, machine));
  // 硬作业「做完再待机」还挂在这台上。空闲、回库、已经开始的待机可以卖。
  if (onOrder || (machine.recall === 'wait' && machine.busy)) return { ok: false, reason: 'busy' };
  if (machine.classId === 'hitch') {
    const host = farm.machines.find(m => m.hitchId === machine.id);
    if (host && farm.orders.some(order => order.machineId === host.id || order.hitchId === machine.id)) {
      return { ok: false, reason: 'busy' };
    }
    if (host) host.hitchId = null;
    machine.hostId = null;
    farm.machines = farm.machines.filter(m => m.id !== machine.id);
    return { ok: true, hostId: host?.id || null };
  }
  if (machine.hitchId) {
    const hitch = farm.machines.find(m => m.id === machine.hitchId);
    if (hitch) hitch.hostId = null;
    machine.hitchId = null;
  }
  farm.machines = farm.machines.filter(m => m.id !== machine.id);
  return { ok: true };
}

function pushEvent(farm, ev) {
  farm.events.push(ev);
  if (farm.events.length > 40) farm.events.shift();
}

// 入仓由外层接到现有 warehouse。框架 B 不直接持有仓库数组。
let harvestSink = null;
export function setHarvestSink(fn) {
  harvestSink = typeof fn === 'function' ? fn : null;
}

function queued(farm, fieldId) {
  return farm.queue.some(item => item.fieldId === fieldId);
}

function fieldLocked(farm, field) {
  return !!field.defer || !!field.lock || queued(farm, field.id);
}

function clearCrop(farm, field) {
  delete field.bale;
  delete field.inputs;
  delete field.serviceFee;
  delete field.estimate;
  const fullAt = PLANT_CROPS[field.plant?.cropId]?.maturity?.fullAt || 10;
  field.heldFrac = field.plant
    ? Math.min(0.999, Math.max(0, growthAge(field) / fullAt))
    : (field.heldFrac || 0);
  for (const order of [...farm.orders]) {
    if (order.fieldId === field.id) releaseOrder(farm, order);
  }
  farm.queue = farm.queue.filter(item => item.fieldId !== field.id);
  field.lock = null;
  field.plant = null;
  field.prep = null;
  field.ridgeScale = 1;
  field.manual = [];
}

export function requestPrep(farm, fieldId, recipeId = 'clear_general') {
  const field = farm.fields.get(fieldId);
  const recipe = PREP_RECIPES[recipeId];
  if (!field || !recipe) return { ok: false, reason: 'field' };
  if (field.defer) return { ok: false, reason: 'lock' };
  const clearing = !!field.plant;
  if (!clearing && field.ground === recipe.target) return { ok: true, skipped: true, ground: field.ground };
  const job = JOBS[recipe.steps[0]];
  if (capableCount(farm, job.caps) < 1) return { ok: false, reason: 'machine' };
  if (clearing) clearCrop(farm, field);
  if (fieldLocked(farm, field)) return { ok: false, reason: 'lock' };
  field.prep = { recipeId: recipe.id, step: 0 };
  farm.queue.push({ id: farm.seq++, fieldId, jobId: job.id, caps: job.caps.slice(), lane: 'prep' });
  pushEvent(farm, { type: 'request', lane: 'prep', fieldId, recipeId: recipe.id, jobId: job.id });
  dispatch(farm);
  return { ok: true, queued: true, jobId: job.id };
}

function planReady(farm, field, crop) {
  if (!field || !crop || field.plant || field.prep || field.lock) return false;
  if (queued(farm, field.id)) return false;
  if (farm.orders.some(order => order.fieldId === field.id)) return false;
  return crop.grounds.includes(field.ground);
}

// 种植计划层：只在已整好、或尾阶段收拾后的就绪空地上，把下一轮作物写成播种工单。
function issuePlant(farm, field, crop) {
  if (!field || !crop) return { ok: false, reason: 'crop' };
  if (field.plant) return { ok: false, reason: 'busy' };
  if (fieldLocked(farm, field)) return { ok: false, reason: 'lock' };
  if (!crop.grounds.includes(field.ground)) return { ok: false, reason: 'ground' };
  const job = JOBS[crop.graph.entry.job];
  if (!job) return { ok: false, reason: 'crop' };
  if (capableCount(farm, job.caps) < 1) return { ok: false, reason: 'machine' };
  field.plant = {
    cropId: crop.id,
    index: 0,
    stageId: crop.graph.entry.job,
    grow: 0,
    need: 0,
    clock: false,
    yieldMul: 1,
  };
  if (field.nextCrop === crop.id) field.nextCrop = null;
  farm.queue.push({ id: farm.seq++, fieldId: field.id, jobId: job.id, caps: job.caps.slice(), lane: 'plant' });
  pushEvent(farm, { type: 'request', lane: 'plant', fieldId: field.id, cropId: crop.id, jobId: job.id });
  dispatch(farm);
  return { ok: true, queued: true, jobId: job.id };
}

function applyPlans(farm) {
  const issued = [];
  for (const field of farm.fields.values()) {
    const crop = PLANT_CROPS[field.nextCrop];
    if (!crop || !planReady(farm, field, crop)) continue;
    const result = issuePlant(farm, field, crop);
    if (result.ok) issued.push(field.id);
  }
  return issued;
}

export function setNextCrop(farm, fieldId, cropId) {
  const field = farm.fields.get(fieldId);
  if (!field) return { ok: false, reason: 'field' };
  if (field.defer) return { ok: false, reason: 'lock' };
  if (!field.plant && (!cropId || (PLANT_CROPS[cropId] && cropId !== 'feed_barley'))) delete field.bale;
  if (cropId == null || cropId === '') {
    field.nextCrop = null;
    return { ok: true, cleared: true };
  }
  const crop = PLANT_CROPS[cropId];
  if (!crop) return { ok: false, reason: 'crop' };
  field.nextCrop = crop.id;
  pushEvent(farm, { type: 'plan', fieldId, cropId: crop.id });
  const issued = applyPlans(farm);
  const queued = issued.includes(field.id);
  const waiting = !queued && !!field.nextCrop;
  return {
    ok: true,
    cropId: crop.id,
    queued,
    waiting,
    reason: waiting && planReady(farm, field, crop) ? 'machine' : null,
  };
}

export function requestPlant(farm, fieldId, cropId = 'lastika') {
  const field = farm.fields.get(fieldId);
  const crop = PLANT_CROPS[cropId];
  if (!field || !crop) return { ok: false, reason: 'crop' };
  return issuePlant(farm, field, crop);
}

function hitchOf(farm, machine) {
  if (!machine?.hitchId) return null;
  return farm.machines.find(m => m.id === machine.hitchId) || null;
}

function coveredBy(farm, machine, caps) {
  if (!machine || machine.classId === 'hitch' || machine.classId === 'air') return null;
  const hitch = hitchOf(farm, machine);
  const have = new Set(machine.caps);
  if (hitch) for (const cap of hitch.caps) have.add(cap);
  if (!caps.every(cap => have.has(cap))) return null;
  const fromHitch = caps.some(cap => !machine.caps.includes(cap));
  const width = fromHitch ? hitch?.width : machine.width;
  const origin = fromHitch ? (hitch?.origin || 0) : (machine.origin || 0);
  if (!(width > 0) || !(machine.workSpeed > 0)) return null;
  return {
    hitch,
    fromHitch,
    width,
    origin,
    // 这一单需要的能力全在车身上，才算一体。不看机型名字。
    integral: caps.every(cap => machine.caps.includes(cap)),
  };
}

// 机队里有几台结构上能做这组能力。忙闲不算，稀缺按这个数排。
function capableCount(farm, caps) {
  let count = 0;
  for (const machine of farm.machines) {
    if (coveredBy(farm, machine, caps)) count += 1;
  }
  return count;
}

// 自走机身体上的能力，加上已经挂住的拖挂。拖挂和飞行机不能单独出工。
// travelOf(machineId) 是到田的空跑时间，只在幅宽×速度打平的时候用来拆开。
export function chooseMachine(farm, caps, travelOf = null, field = null) {
  const need = caps || [];
  let best = null;
  for (const machine of farm.machines) {
    if (machine.contracted && !field?.serviceFee) continue;
    if (machine.busy || machine.hold || machine.standby > 0 || machine.recall) continue;
    const covered = coveredBy(farm, machine, need);
    if (!covered) continue;
    if (covered.hitch?.busy) continue;
    if (machine.energyLeft <= 0 && machine.energy) continue;
    const travel = travelOf ? travelOf(machine.id) : 0;
    const offer = {
      id: machine.id,
      machine,
      hitchId: covered.fromHitch ? covered.hitch.id : null,
      width: covered.width,
      origin: covered.origin,
      score: covered.width * machine.workSpeed,
      integral: covered.integral,
      travel: Number.isFinite(travel) ? travel : 0,
    };
    if (!best) { best = offer; continue; }
    if (offer.integral !== best.integral) {
      if (offer.integral) best = offer;
      continue;
    }
    if (offer.score !== best.score) {
      if (offer.score > best.score) best = offer;
      continue;
    }
    if (offer.travel < best.travel) best = offer;
  }
  return best;
}

// 作业耗电，一整块田大约 43 度。180 度电够四单，第五单用剩余的电做完就归零。
// 空闲、没有工单时回库补满，再参与下一轮分配。没有单数配额，也不再耗尽后永远停接。
function rechargeIdle(farm) {
  for (const machine of farm.machines) {
    if (!machine.energy || !(machine.energyKwh > 0)) continue;
    if (machine.busy) continue;
    if (farm.orders.some(order => order.machineId === machine.id || order.hitchId === machine.id)) continue;
    if (machine.energyLeft < machine.energyKwh) machine.energyLeft = machine.energyKwh;
  }
}

// 到最晚派机还剩多少模拟秒。已经派到收割机的单元不再占用预留名额。
export function harvestDue(field) {
  if (!field.plant?.clock || field.lock) return Infinity;
  const window = harvestWindow(cropOfPlant(field));
  return window ? Math.max(0, (window.to - growthAge(field)) * DAY_SECONDS) : Infinity;
}

// 预留能收割的机器。优先用剩余时间内能完成的工单，软作业只会占用到窗口结束。
function wouldMissHarvest(farm, item, field, best, env) {
  if (item.jobId === 'harvest' || !coveredBy(farm, best.machine, JOBS.harvest.caps)) return false;
  const windows = [];
  let firstHired = Infinity;
  const freeLifter = farm.contract && farm.machines.some(m => m.contracted && !m.busy);
  for (const f of farm.fields.values()) {
    const due = harvestDue(f);
    if (!Number.isFinite(due)) continue;
    // 只让空闲的专机替代本批最早的一次预留，不能给其他田虚增运力。
    if (freeLifter && f.serviceFee && due < firstHired) {
      if (Number.isFinite(firstHired)) windows.push(firstHired);
      firstHired = due;
    } else windows.push(due);
  }
  windows.sort((a,b) => a-b);
  if (!windows.length) return false;
  const others = farm.machines.filter(m => m !== best.machine && !m.contracted && !m.busy && !m.hold && !m.standby && !m.recall
    && coveredBy(farm, m, JOBS.harvest.caps)).length;
  const deadline = windows[others];
  if (deadline == null) return false;
  const passes = Math.ceil(field.width / best.width);
  const travel = env?.travel?.(farm, field.id, best.id) || 0;
  let cost = passes * field.length / workPace(best.machine, item.jobId, field) + (passes - 1) * TURN_SECONDS + travel;
  const row = item.lane === 'soft' && field.plant?.soft?.[item.jobId];
  if (row && !row.full && Number.isFinite(row.to)) cost = Math.min(cost, (row.to - growthAge(field)) * DAY_SECONDS);
  return cost + 45 >= deadline;
}

function dispatch(farm, env = null) {
  rechargeIdle(farm);
  // 调度只派队列里已有的工单，不决定下一种什么。下一轮作物由种植计划写成播种工单后再进这里。
  // 队列只放各田的下一刀。每轮按能做的机越少越先配，不再按入队先后挑车。
  const live = [];
  const waiting = [];
  for (const item of farm.queue) {
    const field = farm.fields.get(item.fieldId);
    if (!field) continue;
    if (field.lock || farm.orders.some(order => order.fieldId === item.fieldId)) waiting.push(item);
    else live.push(item);
  }
  live.sort((a, b) => {
    if (a.jobId === 'harvest' || b.jobId === 'harvest') {
      if (a.jobId !== b.jobId) return a.jobId === 'harvest' ? -1 : 1;
      const delta = harvestDue(farm.fields.get(a.fieldId)) - harvestDue(farm.fields.get(b.fieldId));
      if (delta) return delta;
    }
    const diff = capableCount(farm, a.caps) - capableCount(farm, b.caps);
    if (diff) return diff;
    return a.id - b.id;
  });
  for (const item of live) {
    const field = farm.fields.get(item.fieldId);
    if (farm.orders.some(order => order.fieldId === item.fieldId)) {
      waiting.push(item);
      continue;
    }
    const best = chooseMachine(farm, item.caps, (machineId) => {
      if (!env?.travel) return 0;
      const value = env.travel(farm, item.fieldId, machineId);
      return Number.isFinite(value) ? value : 0;
    }, field);
    if (!best) {
      waiting.push(item);
      continue;
    }
    if (wouldMissHarvest(farm, item, field, best, env)) {
      item.reserved = true;
      waiting.push(item);
      continue;
    }
    const job = JOBS[item.jobId];
    const soft = job?.kind === 'soft';
    const order = {
      id: farm.seq++,
      fieldId: field.id,
      jobId: item.jobId,
      machineId: best.id,
      hitchId: best.hitchId,
      lane: item.lane,
      width: best.width,
      origin: item.jobId === 'bale' ? STRAW.origin : isTransplant(field, item.jobId) ? TRANSPLANT.origin : best.origin,
      progress: 0,
      phase: 'cruise',
      pose: null,
    };
    writePose(farm, order);
    if (!soft) field.lock = order.id;
    best.machine.busy = true;
    if (best.hitchId) {
      const hitch = farm.machines.find(m => m.id === best.hitchId);
      if (hitch) hitch.busy = true;
    }
    farm.orders.push(order);
    pushEvent(farm, { type: 'dispatch', fieldId: field.id, jobId: item.jobId, machineId: best.id, hitchId: best.hitchId, width: order.width, origin: order.origin });
  }
  farm.queue = waiting;
}

function passesOf(order, field) {
  const span = order.width > 0 ? order.width : field.width;
  return Math.max(1, Math.ceil(field.width / span));
}

function metersOf(order, field) {
  return passesOf(order, field) * field.length;
}

export function poseAlong(field, order, progress) {
  const span = order.width;
  const passes = passesOf(order, field);
  const travel = Math.max(0, Math.min(1, progress)) * metersOf(order, field);
  const pass = Math.min(passes - 1, Math.floor(travel / field.length + 1e-9));
  let along = travel - pass * field.length;
  if (along < 0) along = 0;
  if (along > field.length) along = field.length;
  const forward = pass % 2 === 0;
  const uWork = forward ? along : field.length - along;
  const u = forward ? uWork - order.origin : uWork + order.origin;
  const v = Math.min(field.width - span * 0.5, (pass + 0.5) * span);
  return {
    u, v, pass, passes, heading: forward ? 0 : Math.PI,
    progress, width: order.width, origin: order.origin,
    along, alongFrac: field.length > 0 ? along / field.length : 0,
  };
}

export function writePose(farm, order, progress = order.progress) {
  const field = farm.fields.get(order.fieldId);
  order.pose = poseAlong(field, order, progress);
  return order.pose;
}

function endOfPassPose(field, order, pass) {
  const span = order.width;
  const forward = pass % 2 === 0;
  const along = field.length;
  const uWork = forward ? along : 0;
  const u = forward ? uWork - order.origin : uWork + order.origin;
  const v = Math.min(field.width - span * 0.5, (pass + 0.5) * span);
  return {
    u, v, pass, passes: passesOf(order, field),
    heading: forward ? 0 : Math.PI,
    progress: ((pass + 1) * field.length) / metersOf(order, field),
    width: order.width, origin: order.origin,
    along, alongFrac: 1,
  };
}

function beginTurn(order, field, pass) {
  const boundary = (pass + 1) * field.length / metersOf(order, field);
  order.progress = boundary;
  order.turnFrom = endOfPassPose(field, order, pass);
  order.turnTo = poseAlong(field, order, boundary);
  order.pose = order.turnFrom;
  order.phase = 'turn';
  order.turnT = 0;
}

function passIndex(order, field) {
  const travel = order.progress * metersOf(order, field);
  const passes = passesOf(order, field);
  return Math.min(passes - 1, Math.floor(travel / field.length + 1e-9));
}

function orderMachine(farm, order) {
  return farm.machines.find(m => m.id === order.machineId);
}

function secondsLeft(farm, order) {
  const field = farm.fields.get(order.fieldId);
  const machine = orderMachine(farm, order);
  const remain = (1 - order.progress) * metersOf(order, field);
  return remain / workPace(machine, order.jobId, field);
}

function secondsToTurn(farm, order) {
  const field = farm.fields.get(order.fieldId);
  const machine = orderMachine(farm, order);
  if (!field || !machine || order.phase !== 'work') return Infinity;
  const passes = passesOf(order, field);
  const cur = passIndex(order, field);
  if (cur >= passes - 1) return Infinity;
  const remain = (cur + 1) * field.length - order.progress * metersOf(order, field);
  if (remain <= 1e-8) return 0;
  return remain / workPace(machine, order.jobId, field);
}

function advanceWork(farm, order, slice) {
  const field = farm.fields.get(order.fieldId);
  const machine = orderMachine(farm, order);
  const total = metersOf(order, field);
  const travel0 = order.progress * total;
  const travel1 = Math.min(total, travel0 + workPace(machine, order.jobId, field) * slice);
  const passes = passesOf(order, field);
  const cur = Math.min(passes - 1, Math.floor(travel0 / field.length + 1e-9));
  if (cur < passes - 1) {
    const boundaryTravel = (cur + 1) * field.length;
    if (travel1 >= boundaryTravel - 1e-8) {
      beginTurn(order, field, cur);
      if (machine.powerOutKw > 0) machine.energyLeft = Math.max(0, machine.energyLeft - machine.powerOutKw * slice / 3600);
      return;
    }
  }
  order.progress = travel1 / total;
  writePose(farm, order);
  if (machine.powerOutKw > 0) machine.energyLeft = Math.max(0, machine.energyLeft - machine.powerOutKw * slice / 3600);
}

export function workSweepLook(job) {
  if (!job) return null;
  if (job.kind === 'hard' && job.look && job.look !== '不影响') return job.look;
  const brush = job.brush;
  if (brush?.enabled && brush.look && brush.look !== '不影响') return brush.look;
  return null;
}

function applyLook(field, job) {
  if (!job || !job.look || job.look === '不影响') return false;
  field.look = job.look;
  field.heldFrac = 0;
  field.brushFade = null;
  return true;
}

// 只有 brush.enabled 时才留下软刷色。不改阶段 look，残留按世界日淡出。
function commitSweep(field, job) {
  const brush = job?.brush;
  if (!field || !brush?.enabled || !brush.look || brush.look === '不影响') return null;
  if (lookG(brush.look) == null) return null;
  field.brushFade = { look: brush.look, left: BRUSH_FADE_DAYS, span: BRUSH_FADE_DAYS };
  return brush.look;
}

function fadeBrush(farm, dt) {
  const days = dt / DAY_SECONDS;
  if (!(days > 0)) return;
  for (const field of farm.fields.values()) {
    if (!field.brushFade) continue;
    field.brushFade.left -= days;
    if (!(field.brushFade.left > 1e-4)) field.brushFade = null;
  }
}

// 自然进阶段后的第一世界日。和软刷色不是一条：刷色仍只在 brush.enabled 时写。
function fadeStage(farm, dt) {
  const days = dt / DAY_SECONDS;
  if (!(days > 0)) return;
  for (const field of farm.fields.values()) {
    if (!field.stageFade) continue;
    field.stageFade.left -= days;
    if (!(field.stageFade.left > 1e-4)) field.stageFade = null;
  }
}

function cropOfPlant(field) {
  return field?.plant ? PLANT_CROPS[field.plant.cropId] : null;
}

function stageOf(crop, id) {
  return crop?.stages.find(stage => stage.id === id) || null;
}

function edgesFrom(crop, id) {
  return (crop?.graph?.edges || []).filter(edge => edge.from === id);
}

export function cycleDays(crop) {
  return (crop?.stages || []).reduce((sum, stage) => sum + (Number(stage.days) > 0 ? Number(stage.days) : 0), 0);
}

function stageOrigin(crop, stageId) {
  let age = 0;
  for (const stage of crop?.stages || []) {
    if (stage.id === stageId) return age;
    if (Number(stage.days) > 0) age += Number(stage.days);
  }
  return age;
}

export function growthAge(field) {
  const crop = cropOfPlant(field);
  const stage = stageOf(crop, field?.plant?.stageId);
  if (!crop || !stage) return 0;
  if (!(Number(stage.days) > 0)) return cycleDays(crop);
  return stageOrigin(crop, stage.id) + (field.plant.grow || 0);
}

export function harvestWindow(crop) {
  for (const stage of crop?.stages || []) {
    const job = (stage.jobs || []).find(item => item.kind === 'hard' && item.job === 'harvest' && item.from != null && item.to != null);
    if (job) return { from: Number(job.from), to: Number(job.to) };
  }
  return null;
}

export function maturityPercent(crop, age) {
  const win = harvestWindow(crop);
  const start = win && win.from > 0 ? win.from : 1;
  const end = win && win.to > start ? win.to : start + 1;
  const max = crop?.maturity?.maxHarvest > 0 ? crop.maturity.maxHarvest : 120;
  const day = Math.max(0, age || 0);
  if (day <= start) return (day / start) * 100;
  return 100 + ((day - start) / (end - start)) * (max - 100);
}

export function harvestAllowed(crop, age) {
  const max = crop?.maturity?.maxHarvest > 0 ? crop.maturity.maxHarvest : 120;
  return maturityPercent(crop, age) <= max + 1e-6;
}

export function qualityNow(crop, field) {
  const base = crop?.qualityBase ?? crop?.quality ?? 1;
  if (field?.plant && field.plant.quality != null) return field.plant.quality;
  return base;
}

function windowOpen(spec, age) {
  if (spec.full) return true;
  return age + 1e-6 >= spec.from && age < spec.to - 1e-6;
}

function windowOver(spec, age) {
  if (spec.full) return false;
  return age + 1e-4 >= spec.to;
}

function queueJob(farm, field, jobId, lane) {
  const job = JOBS[jobId];
  if (!job) return;
  if (farm.queue.some(item => item.fieldId === field.id && item.jobId === jobId)) return;
  if (farm.orders.some(item => item.fieldId === field.id && item.jobId === jobId)) return;
  farm.queue.push({ id: farm.seq++, fieldId: field.id, jobId, caps: job.caps.slice(), lane });
}

function enterStage(farm, field, stageId, how) {
  if (!field?.plant) return;
  if (stageId === 'exit') {
    delete field.bale;
    field.ground = 'general';
    field.plant = null;
    field.look = 'general';
    field.lock = null;
    field.stageFade = null;
    field.ridgeScale = 1;
    pushEvent(farm, { type: 'stage', fieldId: field.id, stageId: 'exit' });
    pushEvent(farm, { type: 'ground', fieldId: field.id, ground: 'general' });
    return;
  }
  const crop = cropOfPlant(field);
  const stage = stageOf(crop, stageId);
  if (!stage) return;
  const fromG = how === 'natural' ? (stageShadeG(field) ?? lookG(field.look, 0)) : null;
  for (const [jobId, row] of Object.entries(field.plant.soft || {})) expireSoft(farm, field, jobId, row);
  // 阶段切换会清空软作业表。只保留结算时的追肥进度，离开工坊后也能复盘。
  const topdress = field.plant.soft?.topdress;
  if (topdress) field.plant.topdress = topdress.progress;
  if (stage.role === 'rot') delete field.bale;
  if (stage.role === 'rot') recordSeason(field, { crop: crop.id, liters: 0, outcome: 'rot' });
  field.plant.stageId = stage.id;
  field.plant.soft = null;
  field.plant.clock = false;
  field.plant.grow = 0;
  field.plant.need = 0;
  field.brushFade = null;
  if (stage.look) field.look = stage.look;
  const toG = how === 'natural'
    ? (Number(stage.days) > 0 ? stageShadeG(field) : lookG(stage.look, 0))
    : null;
  if (how === 'natural' && fromG != null && toG != null && Math.abs(toG - fromG) > 0.35) {
    field.stageFade = { fromG, toG, left: 1, span: 1 };
  } else {
    field.stageFade = null;
  }
  pushEvent(farm, { type: 'stage', fieldId: field.id, stageId: stage.id });
  const days = Number(stage.days);
  if (days > 0) {
    field.plant.need = days;
    field.plant.clock = true;
    pushEvent(farm, { type: 'clock-start', fieldId: field.id, stageId: stage.id });
  }
  bindSoft(field);
  // 先确认实收，再派清田单。失收的麦田不能打捆。
  if (how === 'harvest') storePlantHarvest(farm, field, crop);
  openHard(farm);
}

function leaveByNatural(farm, field) {
  const crop = cropOfPlant(field);
  const natural = edgesFrom(crop, field.plant.stageId).find(edge => edge.kind === 'natural');
  if (!natural) {
    field.plant.clock = false;
    return;
  }
  const hard = edgesFrom(crop, field.plant.stageId).find(edge => edge.kind === 'hard');
  const started = hard && farm.orders.some(order => order.fieldId === field.id && order.jobId === hard.job);
  if (started) {
    field.plant.clock = false;
    return;
  }
  if (hard) farm.queue = farm.queue.filter(item => !(item.fieldId === field.id && item.jobId === hard.job));
  enterStage(farm, field, natural.to, 'natural');
}

// 行距在田地类型上。作物阶段文档里的 ridge / plant.row 不参与主进程。
// 整地还没跑完时，垄距先按这张工序的目标类型画。田面类型仍要等工序做完才落账。
export function paintGroundOf(field) {
  const recipe = field?.prep ? PREP_RECIPES[field.prep.recipeId] : null;
  if (recipe?.target) return recipe.target;
  return field?.ground || '';
}

export function groundRow(field) {
  const block = FIELD_BLOCKS[field?.ground];
  const row = Number(block?.row) > 0 ? Number(block.row) : Number(block?.ridgeWidth);
  return row > 0 ? row : 0;
}

export function groundRidge(field) {
  const block = FIELD_BLOCKS[field?.ground];
  return block?.ridge || null;
}

// 有效株数 = 面积 / (行距 × 株距)。没有作物时不算株。
export function standCount(field, crop) {
  const row = groundRow(field);
  const along = Number(crop?.visual?.along) / densityFactor(field);
  const length = Number(field?.length);
  const width = Number(field?.width);
  if (!(row > 0) || !(along > 0) || !(length > 0) || !(width > 0)) return 0;
  return (length * width) / (row * along);
}

// 以一般田地的行距为 1。深垄行更稀，株数变少，再乘类型上的产量倍率。
export function standDensity(field) {
  const row = groundRow(field);
  const ref = groundRow({ ground: 'general' });
  if (!(row > 0) || !(ref > 0)) return 1;
  return ref / row * densityFactor(field);
}

export function groundYieldMul(field, crop) {
  const block = FIELD_BLOCKS[field?.ground];
  const mul = Number(block?.yieldMul);
  if (!(mul > 0)) return 1;
  const families = block.families || [];
  if (families.length && !families.includes(crop?.family)) return 1;
  return mul;
}

// 硬收获做完、田面已是收获后，才入仓一次。升数等于信息框产量值 round(yieldBase × 作业倍数 × 田块倍数)。
// 旧薯田是 FIELD_HA × yieldL × yieldFactor，因为 yieldL 按公顷计。这里的 yieldBase 已是一整块田的产量，不再乘面积。
// 品质用解耦后的田块品质，不写成熟度。烂地走自然边，不经过这里。
function recordSeason(field, result) {
  if (Number.isFinite(field.estimate)) result.estimate = field.estimate;
  if (Number.isFinite(field.plant?.topdress)) result.topdress = field.plant.topdress;
  if (field.serviceFee) {
    result.serviceFee = field.serviceFee;
    delete field.serviceFee;
  }
  if (field.inputs) {
    result.inputs = field.inputs;
    delete field.inputs;
  }
  field.lastSeason = result;
  delete field.estimate;
}

function storePlantHarvest(farm, field, crop) {
  const plant = field?.plant;
  if (!plant || plant.stored || !crop) return;
  const stage = stageOf(crop, plant.stageId);
  if (stage?.role !== 'tail' || field.look !== 'harvested') return;
  const base = (crop.yieldBase || 0) * groundYieldMul(field, crop) * standDensity(field);
  const liters = Math.round(base * (plant.yieldMul || 1));
  if (!(liters > 0)) return;
  const quality = qualityNow(crop, field);
  plant.stored = true;
  const spec = {
    crop: crop.id,
    name: crop.name,
    liters,
    yieldBase: crop.yieldBase || liters,
    quality,
    fieldId: field.id,
  };
  recordSeason(field, { crop: crop.id, liters, baseLiters: Math.round(base), quality, outcome: 'stored' });
  pushEvent(farm, { type: 'harvest-store', fieldId: field.id, crop: crop.id, liters, quality });
  // 推演农场只记录自身收成，不能触发主场的仓库与销售事件。
  if (!farm.preview && harvestSink) harvestSink(spec);
}

function abandonOrder(farm, order) {
  const field = farm.fields.get(order.fieldId);
  const job = JOBS[order.jobId];
  if (job?.kind === 'soft') {
    const row = field?.plant?.soft?.[order.jobId];
    if (row && row.status !== '执行完' && row.status !== '过期') {
      row.status = '未执行';
      row.progress = 0;
    }
  }
  const lane = order.lane;
  const fieldId = order.fieldId;
  const jobId = order.jobId;
  releaseOrder(farm, order);
  if (job && job.kind !== 'soft' && field && !farm.queue.some(item => item.fieldId === fieldId && item.jobId === jobId) && !farm.orders.some(item => item.fieldId === fieldId && item.jobId === jobId)) {
    farm.queue.push({ id: farm.seq++, fieldId, jobId, caps: job.caps.slice(), lane: lane || 'plant' });
  }
}

function beginStandby(machine) {
  machine.recall = null;
  machine.hold = true;
  machine.busy = false;
  machine.standby = STANDBY_SECONDS;
}

function maybeStandby(farm, machine) {
  if (!machine || machine.recall !== 'wait') return;
  const still = farm.orders.some(order => order.machineId === machine.id && (order.phase === 'work' || order.phase === 'turn') && JOBS[order.jobId]?.kind === 'hard');
  if (still) return;
  beginStandby(machine);
}

export function standbyClock(machine) {
  if (!(machine?.standby > 0)) return '';
  const minutes = machine.standby / DAY_SECONDS * 1440;
  const hours = minutes / 60;
  if (hours > 22) return `${Math.max(1, Math.round(hours / 24))} d`;
  if (hours >= 1) return `${Math.ceil(hours)} h`;
  return `${Math.max(1, Math.ceil(minutes))} min`;
}

// 放弃软作业和还没开工的硬作业。正在做的硬作业做完才开始 1 世界日待机。
export function recallMachine(farm, machineId) {
  const machine = farm.machines.find(m => m.id === machineId);
  if (!machine || machine.classId === 'hitch' || machine.classId === 'air') return { ok: false, reason: 'machine' };
  if (machine.standby > 0) {
    machine.standby += STANDBY_SECONDS;
    return { ok: true, extended: true, waiting: false };
  }
  machine.hold = true;
  const mine = farm.orders.filter(order => order.machineId === machine.id);
  let waiting = false;
  for (const order of [...mine]) {
    const job = JOBS[order.jobId];
    if (job?.kind === 'hard' && (order.phase === 'work' || order.phase === 'turn')) {
      waiting = true;
      continue;
    }
    abandonOrder(farm, order);
  }
  if (waiting) {
    machine.recall = 'wait';
    machine.busy = true;
    return { ok: true, waiting: true };
  }
  beginStandby(machine);
  return { ok: true, waiting: false };
}

export function releaseStandby(farm, machineId) {
  const machine = farm.machines.find(m => m.id === machineId);
  if (!machine || !(machine.standby > 0)) return { ok: false, reason: 'idle' };
  machine.standby = 0;
  machine.hold = false;
  machine.recall = null;
  return { ok: true };
}

function tickStandby(farm, dt) {
  for (const machine of farm.machines) {
    if (!(machine.standby > 0)) continue;
    machine.standby -= dt;
    if (machine.standby <= 0) {
      machine.standby = 0;
      machine.hold = false;
      machine.recall = null;
    }
  }
}

function releaseOrder(farm, order) {
  const field = farm.fields.get(order.fieldId);
  const machine = orderMachine(farm, order);
  farm.orders = farm.orders.filter(item => item !== order);
  if (machine) machine.busy = false;
  if (order.hitchId) {
    const hitch = farm.machines.find(m => m.id === order.hitchId);
    if (hitch) hitch.busy = false;
  }
  if (field && field.lock === order.id) field.lock = null;
}

export function irrigate(field) {
  field.moisture = Math.max(0, Math.min(100, field.moisture + moistureDelta('irrigate')));
}

function finishOrder(farm, order, env) {
  const field = farm.fields.get(order.fieldId);
  const job = JOBS[order.jobId];
  const machine = orderMachine(farm, order);
  if (field?.prep && order.lane === 'prep') {
    const recipe = PREP_RECIPES[field.prep.recipeId];
    releaseOrder(farm, order);
    pushEvent(farm, { type: 'job-complete', fieldId: field.id, jobId: job?.id, look: job?.look, lane: 'prep' });
    if (job) applyLook(field, job);
    field.prep.step += 1;
    const nextId = recipe?.steps[field.prep.step];
    if (!nextId) {
      field.ground = recipe?.target || field.ground;
      field.prep = null;
      pushEvent(farm, { type: 'ground', fieldId: field.id, ground: field.ground });
    } else {
      const next = JOBS[nextId];
      if (next) farm.queue.push({ id: farm.seq++, fieldId: field.id, jobId: next.id, caps: next.caps.slice(), lane: 'prep' });
    }
    maybeStandby(farm, machine);
    return;
  }
  if (job?.id === 'irrigate') {
    if (field) irrigate(field);
    releaseOrder(farm, order);
    pushEvent(farm, { type: 'job-complete', fieldId: field?.id, jobId: job.id, look: '不影响', lane: 'manual', progress: 1, moisture: field?.moisture });
    maybeStandby(farm, machine);
    return;
  }
  if (job?.kind === 'soft') {
    const row = field?.plant?.soft?.[order.jobId];
    let painted = null;
    if (row && row.status !== '过期') {
      row.progress = 1;
      row.status = '执行完';
      if (row.yieldMul > 1) field.plant.yieldMul = Math.max(field.plant.yieldMul || 1, row.yieldMul);
      if (row.qualityAdd) {
        const base = field.plant.quality ?? cropOfPlant(field)?.qualityBase ?? 1;
        field.plant.quality = base + row.qualityAdd;
      }
      // 培土只把当前类型的垄顶抬高一截，不改田地类型。
      if (job.id === 'hill' && field) field.ridgeScale = Math.max(Number(field.ridgeScale) || 1, 1.18);
      const spec = (stageRow(field)?.jobs || []).find(item => item.job === job.id && item.kind === 'soft');
      const brushed = spec?.brush ? { ...job, brush: { ...(job.brush || {}), ...spec.brush } } : job;
      painted = commitSweep(field, brushed);
    }
    releaseOrder(farm, order);
    pushEvent(farm, {
      type: 'job-complete',
      fieldId: field?.id,
      jobId: job.id,
      look: painted || job.look,
      lane: order.lane,
      progress: row ? row.progress : 1,
    });
    maybeStandby(farm, machine);
    return;
  }
  releaseOrder(farm, order);
  pushEvent(farm, { type: 'job-complete', fieldId: field?.id, jobId: job.id, look: job.look, lane: order.lane });
  if (field) applyLook(field, job);
  if (field?.plant && order.lane === 'plant') {
    const crop = cropOfPlant(field);
    const entry = crop?.graph?.entry;
    if (entry && job.id === entry.job && field.plant.stageId === entry.job) {
      enterStage(farm, field, entry.to);
    } else {
      // 打捆与普通收拾共用离田边，只有整田完工才交货。推演只写副本的季报。
      const exitJob = job.id === 'bale' ? 'tidy' : job.id;
      const edge = edgesFrom(crop, field.plant.stageId).find(item => item.kind === 'hard' && item.job === exitJob);
      if (edge) {
        if (job.id === 'bale' && canBale(field)) {
          field.lastSeason.baled = true;
          pushEvent(farm, { type: 'baled', fieldId: field.id });
          if (!farm.preview) env?.onBale?.(field.id);
        }
        enterStage(farm, field, edge.to, job.look === 'harvested' ? 'harvest' : undefined);
      }
    }
  }
  maybeStandby(farm, machine);
}

function growthLeft(field) {
  if (!field.plant?.clock || field.lock) return null;
  return Math.max(0, field.plant.need - field.plant.grow);
}

function applyGrowth(farm, slice, skip) {
  for (const field of farm.fields.values()) {
    if (skip instanceof Set ? skip.has(field.id) : field.id === skip) continue;
    if (!field.plant?.clock || field.lock) continue;
    field.plant.grow += slice / DAY_SECONDS;
  }
}

function stageRow(field) {
  if (!field.plant) return null;
  return stageOf(cropOfPlant(field), field.plant.stageId);
}

function bindSoft(field) {
  const stage = stageRow(field);
  const specs = (stage?.jobs || []).filter(spec => spec.kind === 'soft' && JOBS[spec.job]?.kind === 'soft');
  if (!specs.length) return;
  if (!field.plant.soft) field.plant.soft = {};
  for (const spec of specs) {
    const job = JOBS[spec.job];
    if (field.plant.soft[spec.job]) continue;
    field.plant.soft[spec.job] = {
      name: spec.name || job.name,
      from: spec.from,
      to: spec.to,
      full: !!spec.full,
      yieldMul: spec.yieldMul || 1,
      qualityAdd: spec.qualityAdd || 0,
      progress: 0,
      status: '未执行',
    };
  }
}

export function settleSoft(farm, fieldId, jobId, progress) {
  const field = farm.fields.get(fieldId);
  const row = field?.plant?.soft?.[jobId];
  if (!row || row.status === '过期' || row.status === '执行完') return false;
  const done = progress >= 1 - 1e-6;
  row.progress = done ? 1 : Math.max(0, progress);
  row.status = done ? '执行完' : '执行中';
  if (!done) return true;
  if (row.yieldMul > 1) field.plant.yieldMul = Math.max(field.plant.yieldMul || 1, row.yieldMul);
  if (row.qualityAdd) {
    const base = field.plant.quality ?? cropOfPlant(field)?.qualityBase ?? 1;
    field.plant.quality = base + row.qualityAdd;
  }
  farm.queue = farm.queue.filter(item => !(item.fieldId === fieldId && item.jobId === jobId));
  pushEvent(farm, { type: 'job-complete', fieldId, jobId, look: '不影响', lane: 'soft', progress: 1 });
  return true;
}

function expireSoft(farm, field, jobId, row) {
  if (row.status === '执行完' || row.status === '过期') return;
  const order = farm.orders.find(item => item.fieldId === field.id && item.jobId === jobId);
  if (order) {
    row.progress = order.progress;
    releaseOrder(farm, order);
  }
  farm.queue = farm.queue.filter(item => !(item.fieldId === field.id && item.jobId === jobId));
  // 窗口结束只结算已做的部分，之后的 tick 与读档都不能再次发放。
  const fraction = Math.max(0, Math.min(1, row.progress || 0));
  if (fraction > 0 && row.yieldMul > 1) {
    field.plant.yieldMul = Math.max(field.plant.yieldMul || 1, 1 + (row.yieldMul - 1) * fraction);
  }
  if (fraction > 0 && row.qualityAdd) {
    field.plant.quality = Math.round((qualityNow(cropOfPlant(field), field) + fraction * row.qualityAdd) * 100) / 100;
  }
  row.status = '过期';
  pushEvent(farm, { type: 'job-missed', fieldId: field.id, jobId, progress: row.progress });
}

function touchSoft(farm) {
  for (const field of farm.fields.values()) {
    bindSoft(field);
    const book = field.plant?.soft;
    if (!book) continue;
    const age = growthAge(field);
    for (const [jobId, row] of Object.entries(book)) {
      if (row.status === '执行完' || row.status === '过期') continue;
      if (windowOver(row, age)) expireSoft(farm, field, jobId, row);
    }
    const order = farm.orders.find(item => item.fieldId === field.id && item.lane === 'soft');
    if (!order) continue;
    const row = book[order.jobId];
    if (!row || row.status === '过期' || row.status === '执行完') continue;
    row.status = '执行中';
    row.progress = order.progress;
  }
}

// 窗内的阶段软作业能派走时先派。派不走（没桁架、机器正忙）不挡住手动喷灌。
// 同一块田同时只出一单。喷灌不看田面和阶段。
function queueSoft(farm, env) {
  for (const field of farm.fields.values()) {
    if (field.lock) continue;
    if (farm.orders.some(item => item.fieldId === field.id)) continue;
    if (farm.queue.some(item => item.fieldId === field.id)) continue;
    let held = false;
    const book = field.plant?.soft;
    if (book && field.plant.clock) {
      const age = growthAge(field);
      const open = Object.entries(book).filter(([, row]) => row.status === '未执行' && windowOpen(row, age));
      for (const [jobId] of open) {
        const job = JOBS[jobId];
        if (!job) continue;
        if (env?.claimSoft?.(farm, field, job)) { held = true; break; }
        if (!chooseMachine(farm, job.caps)) continue;
        farm.queue.push({
          id: farm.seq++,
          fieldId: field.id,
          jobId: job.id,
          caps: job.caps.slice(),
          lane: 'soft',
        });
        held = true;
        break;
      }
    }
    if (held) continue;
    const nextId = (field.manual || []).find(id => JOBS[id]);
    if (!nextId) continue;
    const job = JOBS[nextId];
    if (env?.claimSoft?.(farm, field, job)) {
      field.manual = field.manual.filter(id => id !== nextId);
      continue;
    }
    if (!chooseMachine(farm, job.caps)) continue;
    farm.queue.push({
      id: farm.seq++,
      fieldId: field.id,
      jobId: job.id,
      caps: job.caps.slice(),
      lane: 'manual',
    });
    field.manual = field.manual.filter(id => id !== nextId);
  }
}

export function requestManual(farm, fieldId, jobId = 'irrigate') {
  const field = farm.fields.get(fieldId);
  const job = JOBS[jobId];
  if (!field || !job) return { ok: false, reason: 'field' };
  if (field.defer || field.lock || farm.orders.some(item => item.fieldId === fieldId)) return { ok: false, reason: 'lock' };
  if (!field.manual) field.manual = [];
  if (field.manual.includes(jobId) || farm.queue.some(item => item.fieldId === fieldId && item.jobId === jobId)) {
    return { ok: true, queued: true, jobId };
  }
  field.manual.push(jobId);
  pushEvent(farm, { type: 'request', lane: 'manual', fieldId, jobId });
  return { ok: true, queued: true, jobId };
}

function softHorizon(field) {
  const book = field.plant?.soft;
  if (!field.plant || !book) return Infinity;
  const age = growthAge(field);
  let wait = Infinity;
  for (const row of Object.values(book)) {
    if (row.status === '执行完' || row.status === '过期' || row.full) continue;
    if (age < row.from) wait = Math.min(wait, row.from - age);
    if (age < row.to) wait = Math.min(wait, row.to - age);
  }
  return wait;
}

function hardSpecs(field) {
  return (stageRow(field)?.jobs || []).filter(spec => spec.kind === 'hard' && JOBS[spec.job]);
}

function openHard(farm) {
  for (const field of farm.fields.values()) {
    if (!field.plant || field.lock) continue;
    if (farm.orders.some(item => item.fieldId === field.id && item.lane !== 'soft')) continue;
    const age = growthAge(field);
    const crop = cropOfPlant(field);
    const spec = hardSpecs(field).find(item => {
      if (item.job === 'harvest' && !harvestAllowed(crop, age)) return false;
      return windowOpen(item, age);
    });
    if (!spec) continue;
    if (spec.job === 'harvest') {
      // 尚未出发的手动喷灌回到待办，不挤掉收割工单。
      const delayed = farm.queue.filter(item => item.fieldId === field.id && item.lane === 'manual');
      for (const item of delayed) field.manual = [...new Set([...(field.manual || []), item.jobId])];
      farm.queue = farm.queue.filter(item => item.fieldId !== field.id || (item.lane !== 'manual' && item.lane !== 'soft'));
    }
    if (farm.queue.some(item => item.fieldId === field.id)) continue;
    queueJob(farm, field, spec.job === 'tidy' && canBale(field) ? 'bale' : spec.job, 'plant');
  }
}

function hardHorizon(field) {
  if (!field.plant) return Infinity;
  const age = growthAge(field);
  let wait = Infinity;
  for (const spec of hardSpecs(field)) {
    if (spec.full) continue;
    if (age < spec.from) wait = Math.min(wait, spec.from - age);
    if (age < spec.to) wait = Math.min(wait, spec.to - age);
  }
  return wait;
}

function finishGrowth(farm) {
  for (const field of farm.fields.values()) {
    if (!field.plant?.clock || field.lock) continue;
    if (field.plant.grow + 1e-6 < field.plant.need) continue;
    field.plant.grow = field.plant.need;
    leaveByNatural(farm, field);
  }
}

export function stepFarm(farm, dt, env = null) {
  if (!(dt > 0)) return farm;
  fadeBrush(farm, dt);
  fadeStage(farm, dt);
  let left = dt;
  for (let guard = 0; guard < 4096 && left > 1e-6; guard++) {
    applyPlans(farm);
    touchSoft(farm);
    queueSoft(farm, env);
    openHard(farm);
    dispatch(farm, env);
    touchSoft(farm);
    for (const order of farm.orders) {
      if (order.phase === 'work') {
        const field = farm.fields.get(order.fieldId);
        const passes = passesOf(order, field);
        const cur = passIndex(order, field);
        if (cur < passes - 1) {
          const remain = (cur + 1) * field.length - order.progress * metersOf(order, field);
          if (remain <= 1e-8) beginTurn(order, field, cur);
        }
      }
      if (order.phase === 'cruise') {
        const eta = env?.eta ? env.eta(farm, order) : 0;
        if (!(eta > 1e-4)) {
          order.phase = 'work';
          writePose(farm, order);
        }
      }
    }
    let machineH = Infinity;
    for (const order of farm.orders) {
      if (order.phase === 'cruise') machineH = Math.min(machineH, env.eta(farm, order));
      if (order.phase === 'work') machineH = Math.min(machineH, secondsLeft(farm, order), secondsToTurn(farm, order));
      if (order.phase === 'turn') machineH = Math.min(machineH, Math.max(0, TURN_SECONDS - (order.turnT || 0)));
    }
    let growthH = Infinity;
    for (const field of farm.fields.values()) {
      const wait = growthLeft(field);
      if (wait != null) growthH = Math.min(growthH, wait * DAY_SECONDS);
      growthH = Math.min(growthH, softHorizon(field) * DAY_SECONDS, hardHorizon(field) * DAY_SECONDS);
    }
    // 生长刚好到点时余量是 0。若在这里直接停步，开往的车永远分不到时间，调度板却一直写「开往」。
    if (!(growthH > 1e-6)) {
      finishGrowth(farm);
      touchSoft(farm);
      growthH = Infinity;
      for (const field of farm.fields.values()) {
        const wait = growthLeft(field);
        if (wait != null && wait > 1e-8) growthH = Math.min(growthH, wait * DAY_SECONDS);
        const soft = softHorizon(field) * DAY_SECONDS;
        const hard = hardHorizon(field) * DAY_SECONDS;
        if (soft > 1e-6) growthH = Math.min(growthH, soft);
        if (hard > 1e-6) growthH = Math.min(growthH, hard);
      }
    }
    // 待机结束、预约开工和桁架交接同样是调度边界。所有参与方只用本段时间。
    for (const m of farm.machines) if (m.standby > 0) machineH = Math.min(machineH, m.standby);
    const horizon = Math.min(machineH, growthH, env?.nextEvent?.() ?? Infinity);
    if (!isFinite(horizon)) env?.idle?.(farm, left);
    const slice = Math.min(left, Math.max(horizon, 0));
    if (!(slice > 1e-8)) break;
    const skip = new Set();
    for (const order of [...farm.orders]) {
      if (order.phase === 'cruise' && env?.cruise) env.cruise(farm, order, slice);
      if (order.lane !== 'soft' && order.lane !== 'manual' && (order.phase === 'work' || order.phase === 'cruise')) skip.add(order.fieldId);
      // 走完这一垄才开始转弯，不能把刚用过的行进时间再算一次。
      if (order.phase === 'work') advanceWork(farm, order, slice);
      else if (order.phase === 'turn') {
        order.turnT = (order.turnT || 0) + slice;
        if (order.turnT >= TURN_SECONDS - 1e-6) {
          order.phase = 'work';
          order.pose = order.turnTo;
          order.turnT = 0;
        }
      }
    }
    tickStandby(farm, slice);
    env?.move?.(slice);
    applyGrowth(farm, slice, skip);
    left -= slice;
    for (const order of [...farm.orders]) {
      if (order.phase === 'work' && order.progress >= 1 - 1e-9) finishOrder(farm, order, env);
    }
    finishGrowth(farm);
    env?.elapsed?.(slice);
  }
  applyPlans(farm);
  touchSoft(farm);
  queueSoft(farm, env);
  openHard(farm);
  dispatch(farm, env);
  return farm;
}

export function fieldWork(farm, fieldId) {
  const order = farm.orders.find(item => item.fieldId === fieldId);
  if (!order) return null;
  return {
    jobId: order.jobId,
    phase: order.phase,
    lane: order.lane,
    width: order.width,
    origin: order.origin,
    progress: order.progress,
    pose: order.pose,
    machineId: order.machineId,
    hitchId: order.hitchId || null,
  };
}

const BADGE = {
  plow: { wait: '等待整地', cruise: '整地中', run: '犁地中' },
  sow: { wait: '等待播种', cruise: '播种中', run: '播种中' },
  harvest: { wait: '等待收割', cruise: '收割中', run: '收割中' },
  bale: { wait: '等待打捆', cruise: '前往打捆', run: '打捆中' },
  tidy: { wait: '等待收拾', cruise: '收拾中', run: '收拾中' },
  topdress: { wait: '等待追肥', cruise: '追肥中', run: '追肥中' },
  hill: { wait: '等待培土', cruise: '培土中', run: '培土中' },
};

// 名称旁的短状态。没有工单就返回 null，田面和阶段仍走原来的 stat。
export function fieldBadge(farm, fieldId) {
  const field = farm.fields.get(fieldId);
  if (!field) return null;
  const work = fieldWork(farm, fieldId);
  const row = work ? BADGE[work.jobId] : null;
  if (row) return work.phase === 'work' || work.phase === 'turn' ? row.run : row.cruise;
  const queued = farm.queue.find(item => item.fieldId === fieldId);
  if (queued && BADGE[queued.jobId]) return BADGE[queued.jobId].wait;
  const hung = field.plant?.soft && Object.values(field.plant.soft).some(item => item.status === '过期');
  return hung ? '工单挂起提示' : null;
}

// 田块浮标只写短状态。有工单时与信息框名称旁的 badge 相同；空闲不把操作说明拼进浮标。
export function fieldFloat(farm, fieldId) {
  const badge = fieldBadge(farm, fieldId);
  if (badge) return badge;
  const field = farm.fields.get(fieldId);
  if (!field) return '';
  if (field.look === 'hold') return '定格冠层';
  const crop = field.plant ? PLANT_CROPS[field.plant.cropId] : null;
  if (crop) {
    const stage = stageOf(crop, field.plant.stageId);
    const name = stage?.name || (field.plant.stageId === crop.graph?.entry?.job ? '播种' : '');
    return name ? `${crop.name} · ${name}` : crop.name;
  }
  if (field.ground && field.ground !== 'raw' && GROUNDS[field.ground]) return `田块 · ${GROUNDS[field.ground].name}`;
  return '未整地';
}

export function describeField(farm, fieldId) {
  const field = farm.fields.get(fieldId);
  if (!field) return null;
  const work = fieldWork(farm, fieldId);
  const job = work ? JOBS[work.jobId] : null;
  const pct = work ? Math.round(work.progress * 100) : 0;
  const machine = work ? farm.machines.find(m => m.id === work.machineId) : null;
  const crop = field.plant ? PLANT_CROPS[field.plant.cropId] : null;
  let stat = GROUNDS[field.ground]?.name || field.ground;
  if (field.look === 'raw' && !work) stat = '未整地 · 整地后成为田块';
  else if (field.ground && field.ground !== 'raw' && !field.plant && !work) {
    const crops = Object.values(PLANT_CROPS).filter(crop => (crop.grounds || []).includes(field.ground)).map(crop => crop.name);
    stat = `田块 · ${GROUNDS[field.ground]?.name || field.ground}${crops.length ? ' · 可以种植' + crops.join('、') : ''}`;
  }
  if (work && job) {
    const prepName = work.lane === 'prep' ? (PREP_RECIPES[field.prep?.recipeId]?.name || '清地') : '';
    const name = crop ? crop.name + ' · ' : (prepName ? prepName + ' · ' : '');
    const who = machine ? machine.name + ' · ' : '';
    const where = work.phase === 'cruise' ? '正在开来' : work.phase === 'turn' ? '地头转弯' : `${job.name} ${pct}%`;
    stat = `${name}${who}${where}`;
  }
  const stage = crop && field.plant ? stageOf(crop, field.plant.stageId) : null;
  const age = crop ? growthAge(field) : 0;
  const cycle = crop ? cycleDays(crop) : 0;
  if (field.plant?.clock) {
    stat = `${crop.name} · ${stage?.name || ''} · ${age.toFixed(1)} / ${cycle} 世界日`;
  } else if (field.plant && !work) {
    const name = stage?.name || (field.plant.stageId === crop.graph?.entry?.job ? '播种' : '');
    stat = `${crop.name} · ${name}`;
  }
  const jobs = (stage?.jobs || []).map(spec => {
    if (spec.kind === 'soft') {
      const row = field.plant.soft?.[spec.job];
      const active = work && work.jobId === spec.job && row && row.status !== '过期' && row.status !== '执行完';
      return {
        id: spec.job, name: spec.name, kind: 'soft',
        from: spec.from, to: spec.to, full: !!spec.full,
        status: active ? (work.phase === 'cruise' ? '开来' : work.phase === 'turn' ? '转弯' : '执行中') : (row?.status || '未执行'),
        note: row?.note || '',
        pct: active ? pct : Math.round((row?.progress || 0) * 100),
      };
    }
    const order = farm.orders.find(item => item.fieldId === field.id && item.jobId === spec.job);
    const queued = farm.queue.some(item => item.fieldId === field.id && item.jobId === spec.job);
    let status = '未到';
    let rowPct = 0;
    if (order) {
      status = order.phase === 'cruise' ? '开来' : order.phase === 'turn' ? '转弯' : '执行中';
      rowPct = Math.round(order.progress * 100);
    } else if (queued) status = '等待';
    else if (windowOver(spec, age)) status = '过期';
    else if (windowOpen(spec, age)) status = '可派';
    return { id: spec.job, name: spec.name, kind: 'hard', from: spec.from, to: spec.to, full: !!spec.full, status, pct: rowPct };
  });
  const expired = jobs.find(item => item.status === '过期');
  const suspend = expired ? { title: '工单挂起提示' } : null;
  const showingAfter = stage?.role === 'tail';
  const finite = crop ? crop.stages.filter(item => Number(item.days) > 0) : [];
  const tail = crop
    ? (showingAfter ? crop.stages.find(item => item.role === 'tail') : crop.stages.find(item => item.role === 'rot'))
    : null;
  const barStages = [...finite, tail].filter(Boolean).map(item => ({
    id: item.id,
    name: item.name,
    color: item.color || '#6f6a61',
    days: Number(item.days) > 0 ? Number(item.days) : 0,
    infinite: !(Number(item.days) > 0),
    on: item.id === field.plant?.stageId,
    jobs: (item.jobs || []).map(spec => {
      const live = item.id === field.plant?.stageId ? jobs.find(row => row.id === spec.job) : null;
      return {
        id: spec.job,
        name: spec.name,
        kind: spec.kind,
        from: spec.from,
        to: spec.to,
        full: !!spec.full,
        status: live?.status || '窗口',
        pct: live?.pct || 0,
      };
    }),
  }));
  const rotten = stage?.role === 'rot';
  const maturity = !crop || rotten ? null : maturityPercent(crop, Math.min(age, cycle || age));
  const yieldValue = crop ? Math.round((crop.yieldBase || 0) * (field.plant?.yieldMul || 1) * groundYieldMul(field, crop) * standDensity(field)) : 0;
  const stands = crop ? Math.round(standCount(field, crop)) : 0;
  const quality = crop && field.plant ? qualityNow(crop, field) : null;
  const locked = fieldLocked(farm, field);
  const next = field.nextCrop ? PLANT_CROPS[field.nextCrop] : null;
  const actions = [
    { id: 'prep', name: '整地', enabled: !locked },
    { id: 'plant', name: '种植', enabled: !locked && !field.plant && !!FIELD_BLOCKS[field.ground] },
    { id: 'irrigate', name: '喷灌', enabled: !locked && !(field.manual || []).includes('irrigate') },
  ];
  const chips = barStages.map(item => ({ name: item.name, on: item.on }));
  const bar = work ? work.progress : (field.plant?.clock && field.plant.need ? field.plant.grow / field.plant.need : 0);
  return {
    plot: field.plot,
    ground: field.ground,
    groundName: GROUNDS[field.ground]?.name || field.ground,
    look: field.look,
    stat,
    badge: fieldBadge(farm, fieldId),
    float: fieldFloat(farm, fieldId),
    jobs,
    suspend,
    chips,
    bar,
    age,
    cycle,
    maturity,
    yieldValue,
    row: groundRow({ ground: paintGroundOf(field) }) || groundRow(field),
    along: Number(((crop?.visual?.along || 0) / densityFactor(field)).toFixed(4)),
    stands,
    ridgeScale: Number(field.ridgeScale) > 0 ? Number(field.ridgeScale) : 1,
    quality,
    showMaturity: maturity != null,
    stageName: stage?.name || '',
    barStages,
    actions,
    canPrep: !locked && (field.ground !== 'general' || !!field.plant),
    canPlant: !field.plant && !locked && !!FIELD_BLOCKS[field.ground],
    crop: crop ? crop.name : null,
    nextCrop: next?.id || null,
    nextName: next?.name || null,
  };
}
