// =====================================================================
//  环穗 (Ringsheaf) · v3.1 「环带殖民卫星」（轨道制图 × 冷静工业）
//  _shared.js —— 色板 / 作物参数 / 农场布局 / 自动化模拟（纯数据与逻辑，不含渲染）
// =====================================================================
import { emptyKitchen, validKitchen, kitchenWatch, kitchenPlan, bookKitchen, dropKitchen, runKitchen } from './kitchen.js';
import { blankRack, validRack, rackPlan, clearTrays, cutLot, plantTray, routePower, TRAY, trayName } from './rack.js';
import { clearWatch, validWatch, sameCell } from './culture.js';
import { validRequest, availableSite, validRequests, issueQuote, issueBalance, sourceName } from './requisitions.js';
import { basalPlan } from './inputs.js';
import { productById, recipeById, deviceById, shopRows, utilityCost, LOOP_OFFSETS } from './products.js';
import { emptyFreight, validFreight, freightBoard, bookFreight, unloadFreight, advanceFreight } from './freight.js';
import { pickPlan } from './picking.js';
import { supplyPacking, validStraw } from './straw.js';
import { emptyCompost, validCompost, compostBoard, chargeCompost, releaseCompost, reserveCompost, unreserveCompost, setRush } from './compost.js';
import { validCooling, chillBin, coldQuote } from './cold.js';
import { emptyFresh, validFresh, freshBoard, consignFresh, settleFresh, COLD, FRESH } from './fresh.js';
import { splitNeeds } from './split-needs.js';
import { sendSplit, returnSupply, emptyHaul, haulBoard, assignHaul, catchHarvest, sendHaul, settleHaul, validHaul } from './haul.js';
import { supplyOffer } from './supply.js';
import { grainBalance, feedLine, lines, plannedLine, millInput, millQuote, takeStock, validMillJob, pressLine, selectStock, mealStock } from './mill.js';
import { SAVE_VERSION } from './save-contract.js';
import { fieldShader, PLANT_CROPS, setHarvestSink } from './framework-b.js';
import { WORLD_MIN_PER_REAL_MIN, DAY_SECONDS } from './world-clock.js';
export { WORLD_MIN_PER_REAL_MIN, DAY_SECONDS };
import {
  UNIT as MOD_UNIT, ROAD as MOD_ROAD, PLOT_UNITS, SECTOR_PLOTS, PLOTS_ALONG, WORK_LANE, SHELL,
  RING_CIRC as MOD_CIRC, RING_R as MOD_R, MODULUS_ID, CELL, cellsFromLegacyMps, inHubWedge,
} from './modulus.js';
import { bindBuildZone, bindOccupy, exportWorks, loadWorks, clearWorks, listWorks } from './build/works.js';
import { claimStall, stallTotal } from './build/garage.js';
import { planRoute, NAV_RETRY_S } from './build/nav.js';
import { exportTruss, loadTruss, clearTruss } from './truss.js';
import { worldCell } from './build/placement.js';
export { MODULUS_ID };
import {
  bindGrid as bindLand, inspect as inspectLand, buy as commitLandBuy, sell as commitLandSell,
  price as landPrice, sellPrice as landSellPrice, canSell as canSellLand, buyReason as landBuyReason,
  reset as resetLand, exportState as exportLand, loadState as loadLand, isLocalHub, LOCAL_PLAYER,
} from './land-buy.js';
import { cropDef, rigProfile, rigCan, rigHas, hitchPlan, hitchHasModes, droneCan, JOB_PENALTY, UNLOAD_WHILE_MOVING, BIN_LANES, UNLOAD_SECONDS, TRAILER_CARGO_CAP, HITCH_SWAP_S, RELOAD_S, MODE_SWITCH_S, SURFACE_CROPS, workWidthOf, lanesForWidth, binCapOf } from './surface-crops.js';
export { cropDef, rigProfile, JOB_PENALTY, UNLOAD_WHILE_MOVING, BIN_LANES, SURFACE_CROPS, workWidthOf, lanesForWidth };

// ---------- ① 色板（来自 art-ref 报告 5.4 节，只允许使用这些键名） ----------
export const PALETTE = {
  // 环境中性色（画面约 70%）
  void: '#0a0c14', deep: '#17181c', metalDk: '#28292b', regoDk: '#4a4844',
  rego: '#6f6a61', regoLt: '#a2998a', haze: '#bcc3c4', paper: '#e8d8d0',
  // 作物色（约 25%，三个色相家族：黄绿 / 赭黄 / 灰青）
  oliveDp: '#51542c', olive: '#787c32', moss: '#3e7a37',
  ochre: '#81683f', straw: '#b59a63', rust: '#9e543a',
  sage: '#8fbbad', tealGy: '#52747e', steel: '#6f93a0',
  // 信号色（≤5%，只给会动或需要注意的东西）
  harvest: '#d8693c', zone: '#e49680', data: '#85eed9', skyRim: '#5995c7', alert: '#c8383a',
};

// ---------- ② 参数化作物 ----------
// family : 色相家族（只能是 grain 赭黄 / green 黄绿 / teal 灰青）
// young / ripe : 幼苗色 → 成熟色（同一家族里只沿明度/彩度移动）
// stub : 收割后残茬色    height : 株高(米)，决定长影长度与近景单株高度
// row  : 行距(米)        along : 株距(米)    tex : 远景田垄纹理    shape : 近景单株造型
// grow : 邻区定格冠层的参考相位（秒），不驱动玩家的世界钟。
// plantable : 表层四作物可种。其余条目只给环带色块。饲料大麦加在末尾，权重 0，不进邻区抽选，旧存档的作物下标不变。
// weight : 环带上的占比（邻区快照仍用原来的纹理，色板才和美术小样一致）
// 土豆B：薯播写完蒙版才起算，成熟待收是生长链走到 D。yieldL / price 只作一茬营收的量级。
export const CROPS = [
  { id: 'wheat',   name: '麦色冠层', analog: '小麦', family: 'grain', young: 'olive',   ripe: 'straw',  stub: 'regoLt', height: 1.0, row: 0.45, along: 0.30, tex: 'drill',  shape: 'ear',     grow: 260, season: 22, plantable: false, weight: 0.27 },
  { id: 'maize',   name: '高秆冠层', analog: '玉米', family: 'green', young: 'oliveDp', ripe: 'olive',  stub: 'ochre',  height: 2.6, row: 0.80, along: 0.32, tex: 'wide',   shape: 'stalk',   grow: 320, season: 26, plantable: false, weight: 0.17 },
  { id: 'soy',     name: '大豆', analog: '大豆', family: 'green', young: 'oliveDp', ripe: 'oliveDp',stub: 'regoDk', height: 0.8, row: 0.50, along: 0.30, tex: 'drill',  shape: 'bush',    grow: 240, season: 87, plantable: true, yieldL: 3200, price: 520, weight: 0.15, days: 77 },
  { id: 'potato',  name: '中熟商品薯', analog: '商品薯', family: 'grain', young: 'oliveDp', ripe: 'ochre', stub: 'rust', height: 0.55, row: 0.90, along: 0.40, tex: 'ridges', shape: 'bush', grow: 280, season: 96, plantable: true, yieldL: 44000, price: 412, weight: 0.10, days: 77 },
  { id: 'rice',    name: '水田冠层', analog: '水稻', family: 'teal',  young: 'tealGy',  ripe: 'tealGy', stub: 'regoDk', height: 0.8, row: 0.40, along: 0.30, tex: 'paddy',  shape: 'tuft',    grow: 300, season: 24, plantable: false, weight: 0.08 },
  { id: 'cabbage', name: '结球甘蓝', analog: '甘蓝', family: 'teal',  young: 'tealGy',  ripe: 'sage',   stub: 'regoDk', height: 0.45,row: 0.70, along: 0.55, tex: 'beds',   shape: 'rosette', grow: 220, season: 76, plantable: true, yieldL: 48000, price: 96, weight: 0.08, days: 66 },
  { id: 'alfalfa', name: '银叶苜', analog: '苜蓿', family: 'teal',  young: 'tealGy',  ripe: 'steel',  stub: 'regoDk', height: 0.7, row: 0.30, along: 0.25, tex: 'drill',  shape: 'tuft',    grow: 200, season: 18, plantable: false, weight: 0.10 },
  { id: 'sorghum', name: '锈穗粱', analog: '高粱', family: 'grain', young: 'olive',   ripe: 'rust',   stub: 'ochre',  height: 1.8, row: 0.75, along: 0.30, tex: 'wide',   shape: 'stalk',   grow: 300, season: 24, plantable: false, weight: 0.05 },
  { id: 'feed_barley', name: '饲料大麦', analog: '大麦', family: 'grain', young: 'olive', ripe: 'straw', stub: 'ochre', height: 0.9, row: 0.4, along: 0.28, tex: 'drill', shape: 'ear', grow: 240, season: 65, plantable: true, yieldL: 5200, price: 180, weight: 0, days: 57 },
  // 权重 0：不进邻区抽选，旧作物下标不变。尺寸来自框架 B 的拉斯提卡，不跟商品薯。
  { id: 'lastika', name: '拉斯提卡', analog: '拉斯提卡', family: 'green', young: 'oliveDp', ripe: 'olive', stub: 'straw', height: PLANT_CROPS.lastika.visual.height, row: PLANT_CROPS.lastika.visual.row, along: PLANT_CROPS.lastika.visual.along, tex: PLANT_CROPS.lastika.visual.tex, shape: PLANT_CROPS.lastika.visual.shape, grow: 1, season: 1, plantable: false, weight: 0 },
  { id: 'tuber', name: '短季薯', analog: '短季薯', family: 'green', young: 'oliveDp', ripe: 'olive', stub: 'straw', ...PLANT_CROPS.tuber.visual, grow: 1, season: 1, plantable: false, weight: 0 },
];
export const TEX_ID = { drill: 0, wide: 1, ridges: 2, paddy: 3, beds: 4 };

// ---------- ③ 色彩工具（OKLab 明度，用于相邻作物明度差检查） ----------
export function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function oklabL(hex) {
  const lin = hexToRgb(hex).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  const l = Math.cbrt(0.4122214708 * lin[0] + 0.5363325363 * lin[1] + 0.0514459929 * lin[2]);
  const m = Math.cbrt(0.2119034982 * lin[0] + 0.6806995451 * lin[1] + 0.1073969566 * lin[2]);
  const s = Math.cbrt(0.0883024619 * lin[0] + 0.2817188376 * lin[1] + 0.6299787005 * lin[2]);
  return 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
}

// ---------- ④ 环带布局（1 单位 = 1 米） ----------
// 第一块可耕地是一颗「环带殖民卫星」：农田铺在一条旋转环带的内表面上。
// 平面坐标约定：x = 沿环方向（周向，首尾相接），z = 跨环方向（环带宽度，两侧是环壁），y = 指向环轴的「上」。
// 渲染时顶点着色器把平面坐标卷成圆柱面（见 glsl.js 的 curveWorld），所以模拟和数据完全是平面的、好写好改。
// 田面、道路、地块数都从 modulus 来。地块之间的路和单元之间的路是同一条 12.6 m。
export const L = {
  FIELD: MOD_UNIT, ROAD: MOD_ROAD, PER: PLOT_UNITS, TRUNK: MOD_ROAD,
  NBX: PLOTS_ALONG, NBZ: SECTOR_PLOTS, LANE: WORK_LANE,
};
L.LANES = Math.round(L.FIELD / L.LANE);
L.BLOCK = L.PER * L.FIELD + (L.PER - 1) * L.ROAD;
L.BP = L.BLOCK + L.TRUNK;
L.NFX = L.NBX * L.PER; L.NFZ = L.NBZ * L.PER;   // 480 × 28 = 13440 块田
L.HUBX = Math.floor(L.NBX / 2); L.HUBZ = Math.floor(L.NBZ / 2);   // 中枢区
// 让中枢区中心正好落在原点（x、z 两个方向的网格同相位 → 一张 ROADS 表两个方向通用）
L.X0 = -L.HUBX * L.BP - L.BLOCK / 2;
L.Z0 = -L.HUBZ * L.BP - L.BLOCK / 2;
// 环带几何
export const RING = {
  CIRC: MOD_CIRC,                      // 16 个区段拼一周，共用边界路，网格闭合
  R: MOD_R,
  APRON: SHELL.apron,
  WALL_H: SHELL.wall,
  LIP: SHELL.lip,
  HULL: SHELL.hull,
};
RING.Z_IN = L.Z0 - L.TRUNK;                              // 农田区 z 下界
RING.Z_OUT = L.Z0 + L.NBZ * L.BP;                         // 农田区 z 上界
RING.WALL_A = RING.Z_IN - RING.APRON; RING.WALL_B = RING.Z_OUT + RING.APRON;   // 两侧环壁内表面
RING.W = RING.WALL_B - RING.WALL_A;
// 视觉自旋按新半径维持约 1g。镜头钉在环架上，转的是星空，不是脚下的田。
// 经营日是 world-clock，不跟这次自旋。日照仍靠扇区镜。
const SPIN_G = 9.80665;
export const RING_RPM = Math.sqrt(SPIN_G / RING.R) * 60 / (2 * Math.PI);
export const RING_OMEGA = RING_RPM * 2 * Math.PI / 60;
// 南极轴端镜组相对环带一天扫一圈。昼区 180°，晨昏各 8°（落在 5–10° 半影里）。
export const DAY_SECTOR = Math.PI;
export const PENUMBRA = 8 * Math.PI / 180;
L.CURVE_R = RING.R;
// 这一切片只经营一个人的田区：环带宽约 4 km，沿环再取 7 个区 ≈ 3.9 km。
// 中枢落在这片田区里。环上其余田块是邻区的冻结快照（不生长、不入账），留给以后的异步多人。
export const PLOT = {
  id: 'nongshen-viii/plot-01',
  index: 1,
  bi0: L.HUBX - 3,
  bi1: L.HUBX + 3,
  bj0: 0,
  bj1: L.NBZ - 1,
};
PLOT.x0 = L.X0 + PLOT.bi0 * L.BP;
PLOT.x1 = L.X0 + (PLOT.bi1 + 1) * L.BP;
PLOT.z0 = L.Z0;
PLOT.z1 = L.Z0 + L.NBZ * L.BP;
PLOT.along = PLOT.x1 - PLOT.x0;
PLOT.across = L.NBZ * L.BP - L.TRUNK;
export const FIELD_HA = (L.FIELD * L.FIELD) / 10000;
export function inPlotBlock(bi, bj) { return bi >= PLOT.bi0 && bi <= PLOT.bi1 && bj >= PLOT.bj0 && bj <= PLOT.bj1; }
// 每个玩家一块 7 地块宽的田，中枢在正中。环上 16 个区段，每段一座中枢，正好排完。
export const HUB_SITES = (() => {
  const span = 7;
  const n = Math.floor(L.NBX / span);
  const sites = [];
  for (let k = 0; k < n; k++) {
    const bi = (L.HUBX + k * span) % L.NBX;
    sites.push({ bi, bj: L.HUBZ, local: bi === L.HUBX });
  }
  return sites;
})();
export function quote(crop) {
  const c = CROPS[crop];
  // 平行版试行牌价，按标准一季计价。拉斯提卡由新种植系统管理。
  if (c?.id === 'lastika' || c?.id === 'tuber') return productById(c.id).sellPrice;
  if (!c?.plantable) return 0;
  const listed = productById(c.id)?.sellPrice;
  if (listed != null) return listed;
  return Math.round(FIELD_HA * c.yieldL * c.price / 1000);
}
// ---------- ④b 垂直分层（地表 + 地下各层）。新增一层：在这里加一项，并在 main.js 的 DECK_BUILDERS 里给它写内容 ----------
// top / floor：该层顶板底面与地板面的高度（米，地表 = 0，向下为负）；slab：顶板厚度（含土层）
export const LAYERS = [
  { id: 'surface', name: '地表农田', en: 'SURFACE FIELDS', top: 0, floor: 0, slab: 0 },
  { id: 'grow', name: '地下培育层', en: 'GROW DECK', top: -4.5, floor: -17, slab: 4.5, content: 'protein' },
  { id: 'equip', name: '设备层', en: 'EQUIPMENT DECK', top: -21, floor: -40, slab: 4, content: 'machinery' },
  { id: 'hull', name: '承压外壳', en: 'PRESSURE HULL', top: -44, floor: -RING.HULL, slab: 4 },
];
// 剖面（cutaway）：在镜头所指处挖一个台阶状的「剖切盒」——外圈露出培育层，内圈再下一层露出设备层
export const CUT = { AX: 200, AZ: 136, IX: 96, IZ: 104 };
export const wrapX = x => L.X0 + ((((x - L.X0) % RING.CIRC) + RING.CIRC) % RING.CIRC);
export const fieldOrigin = (i, j) => [
  L.X0 + Math.floor(i / L.PER) * L.BP + (i % L.PER) * (L.FIELD + L.ROAD),
  L.Z0 + Math.floor(j / L.PER) * L.BP + (j % L.PER) * (L.FIELD + L.ROAD)];
// 道路中线（所有路贯穿全场，构成网格；x、z 同相位，所以同一张表两个方向都能用）
export const ROADS = (() => {
  const a = [];
  for (let b = 0; b <= L.NBX; b++) {
    a.push(L.X0 + b * L.BP - L.TRUNK + L.ROAD / 2);                  // 主干走廊靠田一侧的服务车道
    if (b < L.NBX) for (let k = 1; k < L.PER; k++) a.push(L.X0 + b * L.BP + k * (L.FIELD + L.ROAD) - L.ROAD / 2);
  }
  return a.sort((x, y) => x - y);
})();
export const TRUNKS_X = Array.from({ length: L.NBX + 1 }, (_, b) => L.X0 + b * L.BP - L.TRUNK / 2);   // 跨环方向的走廊（x 常数）
export const TRUNKS_Z = Array.from({ length: L.NBZ + 1 }, (_, b) => L.Z0 + b * L.BP - L.TRUNK / 2);   // 沿环方向的走廊（z 常数）
const nearestRoad = v => { let best = ROADS[0]; for (const r of ROADS) if (Math.abs(r - v) < Math.abs(best - v)) best = r; return best; };

// 环带是人造结构，没有陨坑；保留接口（一个远在环外的占位）以便以后加「自然保留地」之类的不可耕区域
const HUBX = 0;
export const CRATERS = [[0, 9e6, 1]];
export const inCrater = (x, z, pad = 0) => CRATERS.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + pad);
// ---------- ⑤ 随机数（固定种子，画面可复现） ----------
let seed = 20261008;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------- ⑥ 田块 ----------
// state: 0 翻耕裸土 / 1 生长中 / 2 成熟待收 / 3 收割中 / 4 残茬
export const fields = [];
const pickCrop = () => { let r = rnd(), acc = 0; for (let k = 0; k < CROPS.length; k++) { acc += CROPS[k].weight; if (r < acc) return k; } return 0; };
const LRIPE = CROPS.map(c => oklabL(PALETTE[c.ripe]));
// 每个区（4×4 田块）有一个主作物和一个副作物，生长相位沿大尺度的「波」分布 → 远看是成片的收获浪潮，而不是拼布
const blockPlan = [];
for (let b = 0; b < L.NBX * L.NBZ; b++) blockPlan.push([pickCrop(), pickCrop(), rnd()]);
const phaseAt = (x, z) => {
  const w = Math.sin(x / 2300 + 1.3) * 0.5 + Math.sin((x * 0.6 + z) / 1700) * 0.35 + Math.sin(z / 3100 - 0.4) * 0.4;
  return w * 0.45;
};
const PH0 = 0.7 - phaseAt(HUBX + 900, HUBX - 900);   // 让中枢附近正好处在收获期（演示时一打开就有作业）
const phaseOf = (x, z) => ((phaseAt(x, z) + PH0 + 10) % 1 + 1) % 1;
for (let j = 0; j < L.NFZ; j++) for (let i = 0; i < L.NFX; i++) {
  const bi = Math.floor(i / L.PER), bj = Math.floor(j / L.PER);
  const hub = bi === L.HUBX && bj === L.HUBZ;
  const depot = !hub && bi % 3 === 1 && bj % 3 === 1 && i % L.PER === 0 && j % L.PER === 0;   // 区站堆场
  let crop = -1;
  const [fx0, fz0] = fieldOrigin(i, j);
  const wild = inCrater(fx0 + L.FIELD / 2, fz0 + L.FIELD / 2, 40);
  const reservoir = !hub && !depot && !wild && blockPlan[bj * L.NBX + bi][2] < 0.05 && i % L.PER >= 2 && j % L.PER >= 2;   // 蓄水池
  if (wild) crop = -2; else if (reservoir) crop = -3;
  else if (!hub && !depot) {
    const [pc, sc] = blockPlan[bj * L.NBX + bi], k = rnd();
    crop = k < 0.62 ? pc : k < 0.88 ? sc : pickCrop();
  }
  const [x0, z0] = fieldOrigin(i, j);
  const f = { i, j, idx: j * L.NFX + i, x0, z0, crop, dir: (bi + bj) % 2 === 0 ? (rnd() < 0.8 ? 0 : 1) : (rnd() < 0.8 ? 1 : 0), state: 1, g: 0, s: 0, timer: 0, claimed: false, growT: crop >= 0 ? CROPS[crop].grow * (0.8 + rnd() * 0.5) : 1 };
  if (crop >= 0) {
    const ph = (phaseOf(x0, z0) + (rnd() - 0.5) * 0.12 + 1) % 1;
    if (ph < 0.5) { f.state = 1; f.g = 0.05 + ph / 0.5 * 0.94; }
    else if (ph < 0.68) { f.state = 2; f.g = 1; }
    else if (ph < 0.76) { f.state = 3; f.g = 1; }
    else if (ph < 0.9) { f.state = 4; f.g = 1; f.s = L.LANES; f.timer = rnd() * 40; }
    else { f.state = 0; f.g = 0; f.timer = rnd() * 25; }
  }
  fields.push(f);
}
export const depots = fields.filter(f => f.crop === -1 && !(Math.floor(f.i / L.PER) === L.HUBX && Math.floor(f.j / L.PER) === L.HUBZ)).map((f, id) => ({ id, x: f.x0 + L.FIELD / 2, z: f.z0 + L.FIELD / 2, bi: Math.floor(f.i / L.PER), bj: Math.floor(f.j / L.PER) }));
export const fieldAt = (i, j) => (i < 0 || j < 0 || i >= L.NFX || j >= L.NFZ) ? null : fields[j * L.NFX + i];

// 田块局部坐标（u 沿作物行，v 跨行）→ 世界坐标
export const toWorld = (f, u, v) => f.dir === 0 ? [f.x0 + u, f.z0 + v] : [f.x0 + v, f.z0 + u];

// ---------- ⑦ 玩家田区：一口世界钟上的中熟商品薯 ----------
// 1×：一真实分钟 = 120 世界分钟（2 世界时）。一世界日 = 12 真实分钟。一真实日约 120 世界日。
// 倍率仍同时加快这口钟和农机。暂停把两者都停住。
// 农机按田里约 3 km/h，乘上这口钟的 120 倍，再 ÷10。标定在格/秒，米/秒只是格乘格子边长。
export const MACHINE_CELLS = cellsFromLegacyMps((3000 / 3600) * WORLD_MIN_PER_REAL_MIN / 10);
export const MACHINE_MPS = MACHINE_CELLS * CELL;
export const SIM = { CUT: MACHINE_MPS, MOVE: MACHINE_MPS, STUBBLE: 8, TILL: 0 };
const potatoDef = cropDef('potato');
export const POTATO_DAYS = potatoDef.maturity;
// 成熟之后留在田里等收获。过了这扇窗口还没人收，就算烂在地里，不入仓。
export const POTATO_HOLD = potatoDef.hold;
export const POTATO_ROT_AT = potatoDef.rotAt;
// 满电能走的米数，是原先 4200 的五倍。一趟田加来回路程只占几个百分点。
// 出库门槛是满电。人已经在田上、电还够走，就接着去下一块，不回库补满。
export const BATT_RANGE = 21000;
export const BATT_LEAVE = 1;
export const RECHARGE_S = 24;
// 软上限。maxSlots / maxLiters 为 null 时不拒收。以后把这两个数填上，warehouseCanStore 就会拦住。
export const WAREHOUSE_CAP = { maxSlots: null, maxLiters: null };
export function passWorldDays() {
  return (L.LANES * L.FIELD) / (MACHINE_MPS * DAY_SECONDS);
}
// 重开和没有存档的新局都从这一笔营收开始，早期买得起基站和无人机。
export const START_REVENUE = 1000000;
export const economy = { revenue: START_REVENUE, timeScale: 1 };
// 一块田用一份种薯、一份肥料。新游戏只带这一份，之后到商店买。价格是占位，和营收同一记账单位。
const fieldRecipe = recipeById('potato-field');
export const SEED_PER_FIELD = fieldRecipe.inputs.find(i => i.id === 'seed').qty;
export const FERT_PER_FIELD = fieldRecipe.inputs.find(i => i.id === 'fertilizer').qty;
export const SHOP = shopRows();
const START_FERTILIZER = FERT_PER_FIELD;
const START_SPRAY = 6;
const START_FEED = 2;
export const stores = { seed: SEED_PER_FIELD, fertilizer: START_FERTILIZER, spray: START_SPRAY, feed: START_FEED, straw: 0, peel: 0, frass: 0, seed_soy: 0, seed_barley: 0, seedling_cabbage: 0, plate: 80 };
// 培育层两种蛋白。天数取自发表的幼虫历期，牌价读产品表。
// 蛴螬：白星花金龟 Protaetia brevitarsis 幼虫，30°C 发酵基质上幼虫期 64.8 日，这里记 65 日。
// 黑水虻：Hermetia illucens，30°C 配方饲料上幼虫期 12.8 日，这里记 13 日。
export const CULTURES = [
  { id: 'grub', name: productById('grub').nameZh, days: recipeById('grub-culture').timeDays, price: productById('grub').sellPrice },
  { id: 'bsf', name: productById('bsf').nameZh, days: 13, price: productById('bsf').sellPrice },
];
export const DECK_CLIMATE = { temp: 30, rh: 70 };
export const TANK_COUNT = 4;
export const tanks = Array.from({ length: TANK_COUNT }, (_, id) => ({ id, species: null, startedAt: 0, tended: false, request:null }));
// 培育槽不放在中枢。四口槽排在中枢东侧那一区、同一排小格上，臂沿这排走。中枢只留设备。
export const CULTURE_CELLS = Array.from({ length: TANK_COUNT }, (_, i) => ({ bi: L.HUBX + 1, bj: L.HUBZ, fi: i, fj: 1 }));
export const BUILDING_KINDS = {
  warehouse: { id: 'warehouse', name: '仓库' },
  garage: { id: 'garage', name: '机库' },
  process: { id: 'process', name: '加工棚' },
  shed: { id: 'shed', name: '仓棚' },
  drone_base: { id: 'drone_base', name: '无人机基站', price: 8000 },
};
export const warehouse = [];
export const buildings = [];
export const devices = [];
let nextLot = 1;
let nextBuilding = 1;
let nextDevice = 1;
let planSeq = 1;
export let paused = false;
export function setPaused(v) { paused = !!v; }
export let simTime = 0;
export let worldDay = 0;
let suppliedCycle = -1;
let compost=emptyCompost();
export const compostWatch=()=>compostBoard(compost,worldDay,stores,economy);
export const loadCompost=source=>chargeCompost(compost,worldDay,stores,economy,source);
export const sellStraw=()=>supplyPacking(stores,economy);
export const holdCompost=source=>reserveCompost(compost,worldDay,stores,economy,source);
export const dropCompost=()=>unreserveCompost(compost,worldDay,stores,economy);
export const rushCompost=on=>setRush(compost,worldDay,on);
export const takeCompost=()=>releaseCompost(compost,worldDay,stores,true);
let fresh=emptyFresh();
let rack=blankRack();
export const rackSite=()=>rack.site;
export function rackWatch(){
  const rows=rackPlan(rack,worldDay);
  return {site:rack.site,mode:rack.mode,rows,locked:worldDay<rack.since-1e-9};
}
function rackFree(site,slots,sites){
  if(!slots.every(t=>t&&typeof t==='object')||!sites.every(d=>d&&typeof d==='object'))return false;
  const occupied=slots.filter(t=>t.species||t.request).map(t=>({...t,...tankSite(t)}));
  return availableSite(site,null,occupied,sites.find(d=>d.kind==='mill'),PLOT,issueHub);
}
export function rackSpot(){
  if(rack.site)return rack.site;
  for(let bj=PLOT.bj0;bj<=PLOT.bj1;bj++)for(let bi=PLOT.bi0;bi<=PLOT.bi1;bi++){
    if(rackFree({bi,bj},tanks,devices))return {bi,bj};
  }
  return null;
}
export function installRack(){
  const site=rackSpot();
  if(!site || rack.site || !(economy.revenue>=TRAY.cost))return false;
  economy.revenue-=TRAY.cost;
  rack.site=site;rack.since=worldDay;
  return true;
}
export const powerRack=mode=>routePower(rack,worldDay,mode);
export const sowRack=i=>plantTray(rack,worldDay,economy,i);
function harvestRack(){
  if(!rack.site)return;
  for(const row of clearTrays(rack,worldDay)){
    const lot=cutLot(row,nextLot++);
    warehouse.push(lot);
    log.push({type:'store',crop:lot.crop,name:lot.name+' · '+trayName(row.i),t:lot.t});
  }
}
let kitchen=emptyKitchen();
export const mealWatch=()=>kitchenWatch(kitchen,worldDay);
export const mealQuote=id=>kitchenPlan(kitchen,worldDay,warehouse,rackWatch().rows,millWatch().mill?.job,economy.revenue,id);
export const cancelMeal=()=>dropKitchen(kitchen);
function checkKitchen(){
  const event=runKitchen(kitchen,warehouse,economy,worldDay);
  if(event)log.push({...event,crop:'kitchen'});
}
export function orderMeal(id){
  if(!bookKitchen(kitchen,worldDay,id))return false;
  checkKitchen();
  return true;
}
// 预约交接点与其他时钟共用同一个生产步，跨日快进也能按成熟时刻领料。
function nextMealEvent(){
  if(kitchen.job)return kitchen.job.at;
  const m=millWatch().mill;
  const times=[mealWatch().end,...rackWatch().rows.map(r=>r.due),m?.job?.doneAt];
  if(fresh.run)times.push(fresh.run.start+FRESH.days);
  return Math.min(...times.filter(t=>Number.isFinite(t)&&t>worldDay+1e-9));
}
let haul=emptyHaul();
export const haulWatch=()=>haulBoard(haul,worldDay);
export const haulSupply=b=>returnSupply(b,worldDay,warehouse,suppliedCycle);
export const haulNeeds=b=>splitNeeds(b.bins,worldDay,warehouse,freightWatch(),millWatch().mill?.next,suppliedCycle);
export const coldWatch=()=>coldQuote(haulWatch(),worldDay,warehouse,freshWatch(),economy.revenue);
export function chillHaul(id){
  if(!chillBin(haul,worldDay,economy,id))return false;
  log.push({type:'utility',name:'甘蓝 · 随车预冷',crop:'cabbage',pay:COLD.fee,t:worldDay});
  return true;
}
export const requestHaul=filter=>assignHaul(haul,filter);
export const dispatchHaul=to=>Array.isArray(to)?sendSplit(haul,to,worldDay):sendHaul(haul,to,worldDay);
function checkHaul(){
  const result=settleHaul(haul,worldDay);
  if(!result)return;
  const {receipt:r,unload}=result;
  if(r.to==='hub'){
    economy.revenue+=r.pay;
    log.push({type:'sale',name:'中枢收货 · 挂车',crop:'haul',pay:r.pay,t:r.at});
  }
  for(const lot of unload){
    if(lot.id===null)lot.id=nextLot++;
    lot.receivedAt=r.via?.at??r.at;
    warehouse.push(lot);
    log.push({type:'store',name:lot.name+' · 挂车到仓',crop:lot.crop,pay:0,listPrice:lot.listPrice,i:lot.i,j:lot.j,t:lot.receivedAt});
  }
}
export function freshWatch(){return freshBoard(fresh,warehouse,worldDay);}
function checkFresh(){
  const sale=settleFresh(fresh,worldDay);
  if(!sale)return;
  economy.revenue+=sale.pay;
  log.push({type:'sale',crop:sale.crop||'cabbage',name:'鲜菜柜 · 寄售结清',pay:sale.pay,t:sale.start+FRESH.days});
}
export function sendFresh(id){
  checkFresh();
  return consignFresh(fresh,warehouse,worldDay,id);
}
let freight = emptyFreight();
export function freightWatch() { return freightBoard(freight,warehouse,worldDay); }
function checkFreight() {
  if (!freight.order) return;
  const result = advanceFreight(freight,warehouse,worldDay);
  if (!result) return;
  economy.revenue += result.pay;
  log.push({ type:result.sent ? 'sale' : 'return', pay:result.pay,
    crop:'freight', name:result.name + (result.sent ? ' · 联供已发运' : ' · 缺货退仓'), t:result.at });
}
export function reserveFreight(id) {
  checkFreight();
  return bookFreight(freight,warehouse,worldDay,id);
}
export function cancelFreight() {
  checkFreight();
  return unloadFreight(freight,warehouse);
}
export function supplyWatch() { return supplyOffer(warehouse, worldDay, suppliedCycle); }
export function deliverSupply() { return shipSupply(supplyWatch()); }
export const previewPick=request=>pickPlan(warehouse,worldDay,suppliedCycle,request);
export function commitPick(request,token,action){
  const p=previewPick(request);
  if(!p || p.token!==token)return {ok:false,reason:'changed'};
  if(action==='supply' && p.offer)return shipSupply(p.offer);
  if(action!=='sell'||!p.canSell)return {ok:false,reason:'empty'};
  takeStock(warehouse,p.sale);
  economy.revenue+=p.pay;
  log.push({type:'sale',name:p.name+' · 拣货直售',pay:p.pay,crop:p.crop,t:worldDay});
  return {ok:true,pay:p.pay,retained:p.target};
}
function shipSupply(offer){
  if (!offer.ready) return { ok: false, reason: offer.filled ? 'filled' : 'stock' };
  takeStock(warehouse, offer.input);
  suppliedCycle = offer.cycle;
  economy.revenue += offer.price;
  log.push({ type: 'sale', pay: offer.price, crop: 'tuber', name: '鲜薯补给', t: worldDay });
  return { ok: true, pay: offer.price };
}
export function setWorldDay(day) {
  worldDay = +day || 0;
  simTime = worldDay;
  collectDuty();
  releaseCompost(compost,worldDay,stores);
  harvestRack();
  checkFresh();
  checkFreight();
  checkKitchen();
}
// 昼区中心在环向上的角。一世界日走一整圈，加速时跟这口钟，不跟墙钟。
export function dayCenter(day = worldDay) {
  const tau = Math.PI * 2;
  let a = (day % 1) * tau;
  if (a < 0) a += tau;
  return a;
}
// 地块日照 0–1。圆心角 DAY_SECTOR 为昼，边界两侧各 PENUMBRA 是晨昏。
export function sectorLight(x, day = worldDay) {
  const tau = Math.PI * 2;
  const circ = RING.CIRC;
  let u = x % circ;
  if (u < 0) u += circ;
  const ang = (u / circ) * tau;
  let d = Math.abs(ang - dayCenter(day));
  if (d > Math.PI) d = tau - d;
  const half = DAY_SECTOR * 0.5;
  const inner = half - PENUMBRA;
  const outer = half + PENUMBRA;
  if (d <= inner) return 1;
  if (d >= outer) return 0;
  const t = (d - inner) / (outer - inner);
  const s = t * t * (3 - 2 * t);
  return 1 - s;
}
export function sectorWord(x, day = worldDay) {
  const light = sectorLight(x, day);
  if (light > 0.82) return '昼';
  if (light < 0.18) return '夜';
  return '晨昏';
}
export const log = [];
export const focus = { x: 0, z: 0, i: 0, j: 0 };
export const signals = [];
export const harvesters = [];
export const rigs = [];
let nextRigId = 0;
let garageOrigin = { x: 0, z: 0 };
export const contractPad = () => ({ x: garageOrigin.x, z: garageOrigin.z - 14 });
export function setTimeScale(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return;
  economy.timeScale = Math.min(10000, n);
}
// 右上角和 F2 都读 economy.timeScale。整数不带小数，2.5 仍显示 2.5×。
export function formatTimeScale(v = economy.timeScale) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return '1×';
  const shown = Math.abs(n - Math.round(n)) < 1e-6 ? String(Math.round(n)) : String(Math.round(n * 100) / 100);
  return `${shown}×`;
}
export const PHASE_LABEL = { plan: '待播种', rot: '烂在地里' };
function decorateStages(def) {
  return def.stages.map(s => {
    const mine = def.jobs.filter(j => j.stage === s.id);
    const named = mine.filter(j => !j.auto).map(j => j.name);
    const machine = named.join('、') || (mine.some(j => j.auto) ? '水网' : null);
    return { ...s, machine, machineAt: machine ? s.from : null };
  });
}
for (const c of CROPS) {
  const def = cropDef(c.id);
  if (!def) {
    c.stages = [];
    c.yieldNote = `邻区色块。这一季不能种。参考季长 ${c.season} 日。`;
    continue;
  }
  c.days = def.maturity;
  c.season = def.rotAt;
  c.stages = decorateStages(def);
  for (const s of c.stages) PHASE_LABEL[s.id] = s.name;
  const seedName = productById(def.seed)?.nameZh || '种子';
  c.yieldNote = yieldNoteFor(c, def, seedName);
}
function yieldNoteFor(_c, def, seedName) {
  const origin = def.stageOrigin === 'workshop' ? '阶段来自工坊覆写。' : '阶段来自仓库默认。';
  return `总周期 ${def.cycle} 日。第 ${def.maturity} 日进入待收获，第 ${def.rotAt} 日还没收就烂在地里。${seedName}只从商店来。播种写完才起算。${origin}`;
}
// 工坊覆写换过土豆的 stages / jobs 之后调用。CROPS 上的条和 PHASE_LABEL 跟着这份定义走。
export function bindPotatoClock() {
  const c = CROPS.find(x => x.id === 'potato');
  const def = cropDef('potato');
  if (!c || !def) return;
  c.days = def.maturity;
  c.season = def.rotAt;
  c.name = def.displayName || '中熟商品薯';
  const visual = def.visual || {};
  const rows = Math.max(4, Math.min(16, Math.round(+visual.rows) || 8));
  const plantRow = Number.isFinite(+visual.plantRow) ? +visual.plantRow : 0.9;
  c.row = plantRow * (8 / rows);
  c.along = Number.isFinite(+visual.plantAlong) ? +visual.plantAlong : 0.4;
  c.height = Number.isFinite(+visual.plantHeight) ? +visual.plantHeight : 0.55;
  const decorated = decorateStages(def);
  c.stages.splice(0, c.stages.length, ...decorated);
  for (const s of c.stages) PHASE_LABEL[s.id] = s.name;
  const seedName = productById(def.seed)?.nameZh || '种子';
  c.yieldNote = yieldNoteFor(c, def, seedName);
}
export function bindSurfaceClock(id) {
  if (id === 'potato') { bindPotatoClock(); return; }
  const c = CROPS.find(x => x.id === id);
  const def = cropDef(id);
  if (!c || !def) return;
  c.days = def.maturity;
  c.season = def.rotAt;
  if (def.displayName) c.name = def.displayName;
  const decorated = decorateStages(def);
  c.stages.splice(0, c.stages.length, ...decorated);
  for (const s of c.stages) PHASE_LABEL[s.id] = s.name;
  const seedName = productById(def.seed)?.nameZh || '种子';
  c.yieldNote = yieldNoteFor(c, def, seedName);
}
// 进度条和「作物」页共用。入仓量仍是整块，再乘漏做的惩罚。
export const POTATO_STAGES = CROPS.find(c => c.id === 'potato').stages;
const FIELD_RECIPE = { potato: 'potato-field', soy: 'soy-field', feed_barley: 'barley-field', cabbage: 'cabbage-field' };
// 农机店。拖拉机进库后按作业回库换挂。联合收割、结球收、移栽是自走平台，侧卸另派有挂车的拖拉机。
// 农机店只卖这三样。万能农机沿用开局购入价。犁单独计价，卖掉仍是购入价的一半。
export const MACHINE_SHOP = [
  { id: 'tractor', name: '拖拉机', price: 12000 },
  { id: 'plow', name: '犁', price: 8000 },
  { id: 'omni', name: '万能农机', price: 24000 },
];
// 无人机不进机库。基站在中枢买下之后，侦察和植保从基站起飞。
export const DRONE_SHOP = [
  { id: 'drone_scout', name: '侦察无人机', price: 4500 },
  { id: 'drone_treat', name: '植保无人机', price: 5200 },
];
export const DRONE_MPS = 18;
export const DRONE_PARK_Y = 0.28;
export const DRONE_WORK_Y = 8;
export const DRONE_CRUISE_Y = 12;
export const workDrones = [];
let nextDroneId = 1;
export function droneBase() {
  return buildings.find(b => b.kind === 'drone_base') || null;
}
export function potatoPhase(day) {
  const stages = POTATO_STAGES;
  if (day >= POTATO_ROT_AT) return 'rot';
  for (const s of stages) if (day < s.to) return s.id;
  return 'rot';
}
export function stageNum(day) {
  if (day >= POTATO_ROT_AT) return 8;
  const i = POTATO_STAGES.findIndex(s => day < s.to);
  return i < 0 ? 8 : i + 1;
}
export function cropDossier(id) {
  const c = typeof id === 'number' ? CROPS[id] : CROPS.find(x => x.id === id);
  if (!c) return null;
  const stages = (c.stages || []).map(s => ({
    id: s.id, name: s.name, from: s.from, to: s.to, days: s.to - s.from, color: s.color,
    machine: s.machine, machineAt: s.machineAt, effect: s.effect,
  }));
  const recipe = FIELD_RECIPE[c.id] ? recipeById(FIELD_RECIPE[c.id]) : null;
  const inputs = [];
  const outputs = [];
  if (recipe) {
    for (const row of recipe.inputs) {
      const p = productById(row.id);
      inputs.push({ id: row.id, name: p?.nameZh || row.id, qty: row.qty, unit: row.unit || p?.unit || '', charged: true });
    }
    for (const key of Object.keys(recipe.utilities || {})) {
      const p = productById(key);
      inputs.push({ id: key, name: p?.nameZh || key, qty: recipe.utilities[key], unit: p?.unit || '', charged: !recipe.stub });
    }
    outputs.push({
      id: c.id, name: c.name, liters: Math.round(FIELD_HA * (c.yieldL || 0)), unit: 'L',
      price: quote(CROPS.indexOf(c)), batch: recipe.outputs[0]?.unit || '',
    });
  }
  return {
    id: c.id, name: c.name, analog: c.analog, plantable: !!c.plantable,
    days: c.days || c.season, family: c.family, stages, yieldNote: c.yieldNote || '',
    inputs, outputs,
  };
}
function cropOf(f) {
  if (!f || f.crop < 0) return null;
  return cropDef(CROPS[f.crop]?.id);
}
function fieldDay(f) {
  if (!f || f.plantedAt == null) return 0;
  return Math.max(0, worldDay - f.plantedAt);
}
function blankJobs(f) {
  const jobs = {};
  const def = f ? cropOf(f) : null;
  if (def) for (const j of def.jobs) jobs[j.id] = 0;
  return jobs;
}
function ensureJobs(f) {
  if (!f.jobS) f.jobS = blankJobs(f);
  const def = cropOf(f);
  if (!def) return;
  for (const j of def.jobs) if (f.jobS[j.id] == null) f.jobS[j.id] = 0;
}
function passWidth(f, jobId) {
  const w = f?.laneW?.[jobId];
  return w > 0 ? w : L.LANE;
}
function passLanes(f, jobId) {
  return lanesForWidth(passWidth(f, jobId), L.FIELD);
}
function stampWidth(f, jobId, width) {
  if (!f.laneW) f.laneW = {};
  const next = width > 0 ? width : L.LANE;
  // 还没走开的工序跟当前机具。已经走出进度的，保持开工时盖上的幅宽，避免半路改垄数。
  const prog = f.jobS?.[jobId] || 0;
  if (!(f.laneW[jobId] > 0) || prog < 1e-3) f.laneW[jobId] = next;
  return f.laneW[jobId];
}
function seenLanes(f, jobId, prog) {
  const n = passLanes(f, jobId);
  return n > 0 ? prog / n * L.LANES : prog;
}
// 幅宽按分米封进百位，趟进度留在个位。3.2 m 旋耕是 3200 + 进度，不会再被压成 12.8 m 的视觉垄。
function packMask(f, jobId, prog) {
  const code = Math.max(1, Math.round(passWidth(f, jobId) * 10));
  return code * 100 + Math.max(0, prog);
}
function settleTone(f, base, masked) {
  if (!f) return base || '';
  if (base) f.restTone = base;
  else if (masked) f.restTone = '';
  return base || (masked ? '' : (f.restTone || ''));
}
function jobDone(f, id) {
  return (f?.jobS?.[id] || 0) >= passLanes(f, id) - 1e-3;
}
function plantJob(f) {
  return cropOf(f)?.jobs.find(j => j.plant) || null;
}
function plantJobDone(f) {
  const job = plantJob(f);
  if (!job) return true;
  return jobDone(f, job.id);
}
function preplantJob(job) {
  if (!job || job.auto || job.spray || job.drone || job.window?.when === 'after') return false;
  return job.window?.when === 'before' || !!job.writesMask;
}
// 钟还没起时，已经走起来的那一趟优先。排在前面但进度还是 0 的工，不能把后面的薯播蒙版盖住。
function preplantFront(f, def) {
  let idle = null;
  let base = '';
  for (const job of def.jobs) {
    if (!preplantJob(job)) continue;
    const prog = f.jobS[job.id] || 0;
    const done = prog >= passLanes(f, job.id) - 1e-3;
    if (done) {
      if (job.variant) base = job.variant;
      continue;
    }
    if (prog > 1e-3) return { job, lanes: seenLanes(f, job.id, prog), base };
    if (!idle) idle = { job, lanes: 0, base };
  }
  return idle;
}
function variantName(def, id) {
  if (!id) return '';
  for (const stage of def.stages || []) {
    const hit = (stage.variants || []).find(v => v.id === id);
    if (hit) return hit.name || id;
  }
  return id;
}
// 有变体色或会写蒙版的工序才换田面颜色，灌溉这种自动工序也算。车没动不提前换色。
// 做完的一道留在 base，下一道只盖扫过的垄。
// 没变体的地面工序（起薯、碎残）不换色，但正在走的时候仍按机具幅宽刷一条深色，不能改成 12.8 m 视觉垄。
function paintsField(job) {
  if (!job) return false;
  return !!(job.variant || job.writesMask);
}
function bareGroundJob(job) {
  return !!(job && !job.auto && !job.drone && !job.spray && !paintsField(job));
}
function bareSweepOpen(job, f, clock, day) {
  const when = job.window?.when;
  if (when === 'after') return !!f.harvested;
  if (when === 'clock') return clock && day >= (job.window?.from || 0);
  if (when === 'before') return true;
  return false;
}
function groundSweep(f, def) {
  ensureJobs(f);
  const clock = f.plantedAt != null;
  const day = clock ? fieldDay(f) : 0;
  let base = '';
  let masked = false;
  for (const job of def.jobs) {
    if (bareGroundJob(job)) {
      const prog = f.jobS[job.id] || 0;
      const done = prog >= passLanes(f, job.id) - 1e-3;
      // 没开工的碎残/起薯不挡住后面的变体色。正在走才按机具幅宽占住刷色。
      if (!done && prog > 1e-3 && bareSweepOpen(job, f, clock, day)) {
        return {
          coat: '',
          base: settleTone(f, base, masked),
          lanes: seenLanes(f, job.id, prog),
          mask: packMask(f, job.id, prog),
        };
      }
      continue;
    }
    if (!paintsField(job)) continue;
    const when = job.window?.when;
    if (when === 'after') {
      if (!f.harvested) break;
    } else if (when === 'clock') {
      if (!clock || day < (job.window?.from || 0)) break;
    } else if (when !== 'before') continue;
    const prog = f.jobS[job.id] || 0;
    const done = prog >= passLanes(f, job.id) - 1e-3;
    if (clock && when === 'before') {
      if (!done) continue;
      if (job.writesMask) { base = ''; masked = true; }
      else if (job.variant) base = job.variant;
      continue;
    }
    if (done) {
      if (job.writesMask) { base = ''; masked = true; }
      else if (job.variant) base = job.variant;
      continue;
    }
    if (prog > 1e-3) {
      return {
        coat: job.writesMask ? 'sow' : (job.variant || ''),
        base: settleTone(f, base, masked),
        lanes: seenLanes(f, job.id, prog),
        mask: packMask(f, job.id, prog),
      };
    }
    if (when !== 'before') break;
  }
  return { coat: '', base: settleTone(f, base, masked), lanes: 0, mask: 0 };
}
// 作业前沿只跟着真正在走的那一趟。灌溉和水网不算，免得整块被涂成已收。
// 做完的一趟不再把整块标成已扫，否则间隙和收工都会被盖成作业带。
function visualFront(f) {
  const def = cropOf(f);
  if (!def) return 0;
  ensureJobs(f);
  if (f.plantedAt == null) {
    const front = preplantFront(f, def);
    return front ? front.lanes : 0;
  }
  const day = fieldDay(f);
  for (const job of def.jobs) {
    if (job.auto || job.spray || job.drone || job.window?.when === 'before') continue;
    if (job.window?.when === 'after') {
      if (!f.harvested) break;
    } else if (day < job.window.from) break;
    const prog = f.jobS[job.id] || 0;
    if (prog < passLanes(f, job.id) - 1e-3) return seenLanes(f, job.id, prog);
  }
  return 0;
}
// 整地（preplant）和清田（after）不占生长链。土豆的画面阶段从 2 起：1 是还没写完蒙版的裸土。
function clockStages(def) {
  return def.stages.filter(s => !s.preplant && !s.after);
}
function stageBlend(def, day) {
  const rows = clockStages(def);
  const slotted = !!def.slotted;
  if (day >= def.rotAt) return slotted ? 9.05 : rows.length;
  const row = rows.find(s => day < s.to) || rows[rows.length - 1];
  const st = rows.indexOf(row) + (slotted ? 2 : 1);
  if (!row || row.to <= row.from) return st;
  const frac = Math.min(0.999, Math.max(0, (day - row.from) / (row.to - row.from)));
  return st + frac;
}
export function fieldVisual(f) {
  const shade = f?.bUnit ? fieldShader(f.bUnit) : null;
  if (shade && !shade.keep) {
    const cropId = f.bUnit.cropId || 'lastika';
    return {
      crop: CROPS.findIndex(c => c.id === cropId), g: shade.g, s: 0, dir: f.dir, mask: shade.mask, next: shade.next, fromG: shade.fromG,
      ground: f.bUnit?.paintGround || f.bUnit?.ground || '', ridgeScale: f.bUnit?.ridgeScale || 1,
    };
  }
  const vis = fieldVisualHeld(f);
  if (!shade?.keep) return vis;
  return {
    ...vis,
    mask: shade.mask,
    next: shade.next,
    holdSweep: true,
    ground: f.bUnit?.paintGround || f.bUnit?.ground || '',
    ridgeScale: f.bUnit?.ridgeScale || 1,
  };
}
function fieldVisualHeld(f) {
  const id = f && f.crop >= 0 ? CROPS[f.crop]?.id : null;
  const potato = id === 'potato';
  if (f?.failed === 'rot') {
    return { crop: f.crop, g: potato ? 9.05 : 0, s: 0, dir: f.dir };
  }
  const def = cropOf(f);
  if (f && f.live && !f.paid && def) {
    const sweep = groundSweep(f, def);
    const active = sweep.lanes > 0 && !!sweep.coat;
    // 没变体的工序也在扫：蒙版是幅宽分米×100 + 趟进度，不再改写成 12.8 m 的视觉垄。
    const bareSweep = !sweep.coat && sweep.mask > 20;
    const coat = active ? sweep.coat : '';
    const base = sweep.base || '';
    const front = !active && !bareSweep && f.plantedAt != null ? visualFront(f) : 0;
    const s = active || bareSweep ? sweep.lanes : front;
    // 没在扫、也没有收割前沿时，整田铺上一道留下的颜色。负蒙版只给着色器，s 仍是 0。
    const mask = (active || bareSweep) ? sweep.mask : (base && front <= 1e-3 ? -1 : 0);
    if (f.plantedAt == null || !plantJobDone(f)) {
      // g 仍是 1：蒙版还没写完，生长钟不起。没在扫的时候也停在 1，避免做完一道就掉进 g<0.01 的暗褐裸土。
      return { crop: f.crop, g: potato ? 1 : 0, s, dir: f.dir, coat, base, mask };
    }
    const day = fieldDay(f);
    // 有变体色的作业自己带垄。没变体的（起薯）仍用前沿，收工后前沿归零，不把整块涂成已扫。
    if (potato) return { crop: f.crop, g: stageBlend(def, day), s, dir: f.dir, coat, base, mask };
    const g = Math.min(0.95, def.maturity > 0 ? day / def.maturity : 0.5);
    return { crop: f.crop, g, s, dir: f.dir, coat, base, mask };
  }
  return { crop: f.crop, g: f.state === 0 ? 0 : f.g, s: (f.state === 3 || f.state === 4) ? f.s : 0, dir: f.dir };
}
export function cropWatch(f) {
  const def = cropOf(f);
  if (f?.failed === 'rot') {
    const days = def?.rotAt || POTATO_ROT_AT;
    return { day: days, phase: 'rot', label: '烂在地里', front: 0, days, waiting: false, failed: true };
  }
  if (!f?.live || f.paid || !def) return null;
  const days = def.rotAt;
  if (f.plantedAt == null) {
    const sweep = groundSweep(f, def);
    const swept = sweep.lanes;
    const prep = def.stages.find(s => s.preplant);
    if (swept > 0 && (prep || sweep.coat)) {
      let label = prep ? (PHASE_LABEL[prep.id] || prep.name) : '整地';
      let work = 'prep';
      if (sweep.coat === 'sow') {
        const dest = clockStages(def)[0];
        label = dest?.name || '播种后';
        work = 'sow';
      } else if (sweep.coat) {
        label = variantName(def, sweep.coat);
        work = 'variant';
      }
      return { day: 0, phase: prep?.id || 'O', label, front: swept, days, waiting: true, work };
    }
    if (sweep.base) {
      return { day: 0, phase: prep?.id || 'O', label: variantName(def, sweep.base), front: 0, days, waiting: true, work: 'rest' };
    }
    return { day: 0, phase: 'plan', label: '待播种', front: 0, days, waiting: true };
  }
  const day = fieldDay(f);
  let phase = 'rot';
  if (day < def.rotAt) {
    const row = clockStages(def).find(s => day < s.to);
    phase = row ? row.id : 'rot';
  }
  return { day, phase, label: PHASE_LABEL[phase] || phase, front: visualFront(f), days, waiting: false, planted: plantJobDone(f) };
}
// 选中田块时，当前阶段里要派的工。执行中看车或无人机是不是还在这道工上。
export function stageBoard(f) {
  const def = cropOf(f);
  if (!f?.live || f.paid || !def) return null;
  const watch = cropWatch(f);
  let stageId = watch?.phase;
  if (watch?.waiting || f.plantedAt == null) {
    stageId = def.stages.find(s => s.preplant)?.id || stageId;
  } else if (f.harvested) {
    stageId = def.stages.find(s => s.after)?.id || stageId;
  }
  const stage = def.stages.find(s => s.id === stageId);
  const jobs = def.jobs.filter(j => j.stage === stageId).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  ensureJobs(f);
  return {
    stageId,
    stageName: stage?.name || watch?.label || stageId || '',
    jobs: jobs.map(job => {
      const rigOn = rigs.some(r => r.f === f && r.job === job.id && (r.mode === 'work' || r.mode === 'turn' || r.mode === 'travel'));
      const droneOn = workDrones.some(d => d.f === f && d.job === job.id && d.mode !== 'park');
      let status = '未执行';
      if (jobDone(f, job.id)) status = '执行完';
      if (rigOn || droneOn) status = '执行中';
      const lanes = passLanes(f, job.id);
      const prog = f.jobS?.[job.id] || 0;
      let pct = 0;
      if (status === '执行完') pct = 100;
      else if (status === '执行中' && lanes > 0) pct = Math.max(0, Math.min(100, Math.round(prog / lanes * 100)));
      return { id: job.id, name: job.name, status, pct };
    }),
  };
}
// 农时。这一站没有季节，播种窗口始终开着。以后接到地球历，在这里按日拦住。
export function seasonAllowsSow(_field, _day = worldDay) {
  return true;
}
// 中耕弃作、改土这一季没做。
export function fieldOps() {
  return { cultivate: false, amend: false, note: '中耕弃作和改土还没接上' };
}

// 与 v3.1 相同次数的随机数，好让后面的运输车 / 无人机还落在原来的位置上
for (const f of fields) if (f.state === 3) { rnd(); rnd(); }

// 可操作缓存只由买地模块写。种植、调度、农机工单只读 f.owned。
// 建造区 = 本地中枢梯形 + F4 转成的设备单元。摆放不进调度。
bindLand(L);
function cellInBuildZone(x, z) {
  if (inHubWedge(x, z, 0)) return true;
  for (const f of fields) {
    if (!f.equip) continue;
    if (x >= f.x0 && x < f.x0 + L.FIELD && z >= f.z0 && z < f.z0 + L.FIELD) return true;
  }
  return false;
}
bindBuildZone(cellInBuildZone);
bindOccupy(piece => rigs.filter(r => r.garageId === piece.id).length);
function stampLand(f) {
  const info = inspectLand(f.i, f.j);
  f.landPlayer = info.player;
  f.landZone = info.zone;
  f.landHub = info.hub;
  f.owned = info.operable && f.crop >= 0;
  f.frozen = !f.owned;
}
for (const f of fields) {
  const bi = Math.floor(f.i / L.PER), bj = Math.floor(f.j / L.PER);
  f.inPlot = inPlotBlock(bi, bj);
  stampLand(f);
  f.live = false;
  f.hold = true;
  f.plantedAt = 0;
  f.claimed = false;
  // 没有机器跟着的半截收割，收成完整冠层，避免邻区或定格田永远缺一角
  if (f.owned && f.state === 3) { f.state = 2; f.s = 0; f.g = 1; }
}

function laneV(l, width = L.LANE) { return (l + 0.5) * width; }
function placeRig(h) {
  const dirp = h.lane % 2 === 0;
  const [x, z] = toWorld(h.f, h.u, laneV(h.lane));
  h.x = x; h.z = z;
  const ua = dirp ? 0 : Math.PI;
  h.ang = h.f.dir === 0 ? ua : (dirp ? Math.PI / 2 : -Math.PI / 2);
  h.vert = h.f.dir === 0;
}
function armCutter(f, lane, u) {
  if (!f) return null;
  f.claimed = true; f.state = 3; f.g = 1; f.live = true; f.hold = false; f.frozen = false;
  f.s = lane + Math.min(0.95, Math.max(0, u / L.FIELD));
  const h = { id: harvesters.length, f, mode: 'cut', lane, u, path: null, x: 0, z: 0, ang: 0, turnT: 0, prog: 0.4, idleT: 0 };
  placeRig(h);
  harvesters.push(h);
  return h;
}
// 偶数行朝 +u，奇数行朝 −u。车头是模型的 +X，ang 0 朝世界 +X。
function laneForward(f, dirp) {
  const along = dirp ? 0 : Math.PI;
  return f.dir === 0 ? along : (dirp ? Math.PI / 2 : -Math.PI / 2);
}
function workPose(f, lane, u, width = L.LANE) {
  const [x, z] = toWorld(f, u, laneV(lane, width));
  return { x, z, ang: laneForward(f, lane % 2 === 0) };
}
// 地头 U 形：从这一行的尽头绕到下一行，车头跟着弯道，结束时正对下一行。a 为 0–1。
function headlandSample(f, lane, a, width = L.LANE) {
  const dirp = lane % 2 === 0;
  const radius = width / 2;
  const sweep = Math.min(1, Math.max(0, a)) * Math.PI;
  const bulge = dirp ? 1 : -1;
  const u0 = dirp ? L.FIELD : 0;
  const v0 = laneV(lane, width);
  const cv = v0 + radius;
  const u = u0 + bulge * Math.sin(sweep) * radius;
  const v = cv - Math.cos(sweep) * radius;
  const [x, z] = toWorld(f, u, v);
  let heading;
  if (a >= 1 - 1e-6) heading = laneForward(f, !dirp);
  else if (a <= 1e-6) heading = laneForward(f, dirp);
  else {
    const du = bulge * Math.cos(sweep) * radius;
    const dv = Math.sin(sweep) * radius;
    const dx = f.dir === 0 ? du : dv;
    const dz = f.dir === 0 ? dv : du;
    heading = Math.atan2(dz, dx);
  }
  return { x, z, ang: heading };
}
const potatoLive = [];
function syncPotatoLive() {
  potatoLive.length = 0;
  for (const f of fields) if (f.live && !f.paid && cropOf(f)) potatoLive.push(f);
}
function trackPotato(f) { if (!potatoLive.includes(f)) potatoLive.push(f); }
function dropPotato(f) {
  const i = potatoLive.indexOf(f);
  if (i >= 0) potatoLive.splice(i, 1);
}
function jobOpen(f, job) {
  if (!f?.live || f.paid || f.failed === 'rot' || !job) return false;
  ensureJobs(f);
  if (jobDone(f, job.id)) return false;
  const w = job.window;
  if (!w) return false;
  if (w.when === 'after') return !!f.harvested;
  if (w.when === 'before') return f.plantedAt == null;
  if (f.plantedAt == null) return false;
  const day = fieldDay(f);
  return day >= w.from && day < w.to;
}
function rankBetter(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] < b[i]) return true;
    if (a[i] > b[i]) return false;
  }
  return false;
}
function fieldBusy(f, self) {
  for (const r of rigs) {
    if (r === self || r.f !== f) continue;
    if (r.intent === 'unload' || r.intent === 'deliver') continue;
    if (r.mode === 'work' || r.mode === 'turn' || r.mode === 'travel' || r.mode === 'need_unload' || r.mode === 'unload') return true;
  }
  return false;
}
function pickAssignment(r) {
  if (!rigProfile(r.kind)) return null;
  let best = null;
  let bestKey = null;
  for (const f of potatoLive) {
    if (fieldBusy(f, r)) continue;
    const def = cropOf(f);
    if (!def) continue;
    for (const job of def.jobs) {
      if (!jobOpen(f, job) || !rigCan(r.kind, job)) continue;
      if (job.spray && f.boomBusy) continue;
      const plan = hitchPlan(r.kind, r.hitch, job);
      if (!plan) continue;
      const key = [
        r.f === f ? 0 : 1,
        f.plantedAt == null ? 1 : 0,
        f.plantedAt == null ? (f.planSeq || f.idx) : f.plantedAt,
        job.window ? job.window.from : job.from,
        job.order,
        job.required ? 0 : 1,
        f.idx,
        plan.swap || (job.load && r.load !== job.load) ? 1 : 0,
        Math.hypot((f.x0 + L.FIELD / 2) - r.x, (f.z0 + L.FIELD / 2) - r.z),
      ];
      if (!best || rankBetter(key, bestKey)) { best = { f, job }; bestKey = key; }
    }
  }
  return best;
}
function bootRig(r) {
  const profile = rigProfile(r.kind);
  r.hitch = profile?.defaultHitch || null;
  r.load = profile?.defaultLoad || null;
  r.modeParam = profile?.defaultMode || null;
  r.tank = null;
  r.pending = null;
  r.serviceT = 0;
  r.switchT = 0;
}
function facePark(r) {
  r.x = r.parkX; r.z = r.parkZ; r.ang = r.parkAng != null ? r.parkAng : -Math.PI / 2;
}
function parkRig(r, refill = false) {
  r.busy = false; r.f = null; r.intent = null; r.route = null; r.ri = 0; r.partner = null;
  r.routeBlocked = false; r.navFail = '';
  facePark(r);
  if (refill || r.charge == null) r.charge = 1;
  if (refill) bootRig(r);
  r.mode = r.charge < 1 ? 'charge' : 'park';
}
function workTarget(f, jobId) {
  ensureJobs(f);
  const width = passWidth(f, jobId);
  const lanes = passLanes(f, jobId);
  const s = Math.min(Math.max(f.jobS[jobId] || 0, 0), lanes - 1e-4);
  const lane = Math.floor(s);
  const frac = s - lane;
  const dirp = lane % 2 === 0;
  const u = dirp ? frac * L.FIELD : (1 - frac) * L.FIELD;
  return workPose(f, lane, u, width);
}
function beginJob(r, f, job) {
  const def = cropOf(f);
  job = job || def?.jobs.find(j => j.id === r.job);
  if (!f || !job) { goHome(r); return; }
  ensureJobs(f);
  r.job = job.id;
  // 生长链不在开工时记。播种写完蒙版见 finishPass。
  r.laneW = stampWidth(f, job.id, workWidthOf(r.kind, r.hitch, job));
  r.binCap = binCapOf(r.kind, r.hitch);
  const lanes = passLanes(f, job.id);
  const s = Math.min(Math.max(f.jobS[job.id] || 0, 0), lanes - 1e-4);
  const lane = Math.floor(s);
  const frac = s - lane;
  const dirp = lane % 2 === 0;
  r.f = f; r.busy = true; r.mode = 'work'; r.intent = 'job'; r.lane = lane;
  r.u = dirp ? frac * L.FIELD : (1 - frac) * L.FIELD;
  const pose = workPose(f, lane, r.u, r.laneW);
  r.x = pose.x; r.z = pose.z; r.ang = pose.ang;
  r.route = null; r.ri = 0;
}
function travelBlocked(px, pz) {
  for (const piece of listWorks()) {
    if (piece.kind === 'service') continue;
    const hw = piece.w * CELL / 2 + 1.5;
    const hh = piece.h * CELL / 2 + 1.5;
    if (Math.abs(px - piece.x) <= hw && Math.abs(pz - piece.z) <= hh) return true;
  }
  return false;
}
function travelCheap(px, pz) {
  let cost = 2.6;
  for (const road of ROADS) {
    if (Math.abs(road - px) < 7 || Math.abs(road - pz) < 7) { cost = 1.15; break; }
  }
  const cell = worldCell(px, pz);
  for (const piece of listWorks()) {
    if (piece.kind !== 'service') continue;
    if (cell.gx >= piece.gx && cell.gx < piece.gx + piece.w && cell.gz >= piece.gz && cell.gz < piece.gz + piece.h) return 1;
  }
  return cost;
}
function finishRoute(x, z, ex, ez, pts) {
  const plan = planRoute(x, z, ex, ez, pts, travelBlocked, travelCheap);
  const out = plan.pts.length ? plan.pts : [[ex, ez]];
  out.blocked = !!plan.blocked;
  return out;
}
function classicRoad(x, z, ex, ez) {
  const sx = nearestRoad(x), sz = nearestRoad(z);
  const startVert = Math.abs(sx - x) <= Math.abs(sz - z);
  const exr = nearestRoad(ex), ezr = nearestRoad(ez);
  const endVert = Math.abs(exr - ex) <= Math.abs(ezr - ez);
  const ax = startVert ? sx : x;
  const az = startVert ? z : sz;
  const bx = endVert ? exr : ex;
  const bz = endVert ? ez : ezr;
  const pts = [];
  if (Math.hypot(ax - x, az - z) > 1.2) pts.push([ax, az]);
  for (const c of manhattan(ax, az, startVert, bx, bz, endVert)) pts.push(c);
  if (Math.hypot((pts.length ? pts[pts.length - 1][0] : bx) - ex, (pts.length ? pts[pts.length - 1][1] : bz) - ez) > 1.2) pts.push([ex, ez]);
  const out = [];
  let px = x, pz = z;
  for (const p of pts) {
    if (Math.hypot(p[0] - px, p[1] - pz) < 1.2) continue;
    out.push(p);
    px = p[0]; pz = p[1];
  }
  if (!out.length) out.push([ex, ez]);
  return out;
}
export function roadRoute(x, z, ex, ez) {
  return finishRoute(x, z, ex, ez, classicRoad(x, z, ex, ez));
}
function shiftRoute(r, pts) {
  const bias = ((r.id % 5) - 2) * 1.15;
  if (!pts || pts.length < 2 || Math.abs(bias) < 0.1) return pts;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (i === pts.length - 1) { out.push(pts[i]); continue; }
    const nxt = pts[Math.min(i + 1, pts.length - 1)];
    const dx = nxt[0] - pts[i][0], dz = nxt[1] - pts[i][1];
    const len = Math.hypot(dx, dz) || 1;
    out.push([pts[i][0] + (-dz / len) * bias, pts[i][1] + (dx / len) * bias]);
  }
  return out;
}
function routeTo(r, ex, ez, intent, f) {
  r.intent = intent;
  r.f = f || null;
  r.busy = true;
  r.mode = 'travel';
  const dist = Math.hypot(r.x - ex, r.z - ez);
  const raw = dist < 36 ? [[ex, ez]] : classicRoad(r.x, r.z, ex, ez);
  const route = finishRoute(r.x, r.z, ex, ez, shiftRoute(r, raw));
  r.route = route;
  r.routeBlocked = !!route.blocked;
  r.routeGoal = { x: ex, z: ez };
  r.navFail = '';
  r.ri = 0;
}
function routeToJob(r, f, job) {
  r.job = job.id;
  const plan = hitchPlan(r.kind, r.hitch, job);
  const hitch = plan?.hitch || r.hitch;
  r.laneW = stampWidth(f, job.id, workWidthOf(r.kind, hitch, job));
  r.binCap = binCapOf(r.kind, hitch);
  const pose = workTarget(f, job.id);
  routeTo(r, pose.x, pose.z, 'job', f);
}
function dispatchJob(r, f, job) {
  const plan = hitchPlan(r.kind, r.hitch, job);
  if (!plan) return false;
  const reload = !!(job.load && r.load !== job.load);
  const tankBlock = !!(job.tank && r.tank && r.tank !== job.tank && (r.bin || 0) > 0);
  if (tankBlock) {
    enterNeedUnload(r);
    return true;
  }
  if (plan.swap || reload) {
    r.pending = { f, job: job.id, hitch: plan.hitch, load: job.load || r.load || null, mode: job.mode || null, tank: job.tank || null };
    r.job = job.id;
    r.serviceKind = plan.swap ? 'hitch' : 'reload';
    routeTo(r, r.parkX, r.parkZ, 'service', f);
    return true;
  }
  if (job.tank) r.tank = job.tank;
  routeToJob(r, f, job);
  return true;
}
function dispatchUnload(r, waiting) {
  if (r.hitch !== 'impl_trailer') {
    r.pending = { f: waiting.f, job: null, hitch: 'impl_trailer', load: r.load || null, mode: null, tank: null, unload: waiting.id };
    r.partner = waiting.id;
    r.serviceKind = 'hitch';
    r.job = null;
    routeTo(r, r.parkX, r.parkZ, 'service', waiting.f);
    return;
  }
  r.partner = waiting.id;
  const p = sidePoint(waiting);
  routeTo(r, p.x, p.z, 'unload', waiting.f);
}
function considerUnload(r) {
  if (!rigHas(r.kind, 'impl_trailer')) return false;
  const waiting = waitingHarvester();
  if (!waiting || waiting === r) return false;
  dispatchUnload(r, waiting);
  return true;
}
function afterWork(r) {
  if (considerUnload(r)) return;
  if ((r.charge ?? 1) <= 0) { goHome(r); return; }
  const nxt = pickAssignment(r);
  if (!nxt) { goHome(r); return; }
  dispatchJob(r, nxt.f, nxt.job);
}
function goHome(r) {
  const dist = Math.hypot(r.x - r.parkX, r.z - r.parkZ);
  if (dist < 1.5) { parkRig(r, false); return; }
  routeTo(r, r.parkX, r.parkZ, 'home', null);
}
function useCharge(r, meters) {
  r.charge = Math.max(0, (r.charge ?? 1) - meters / BATT_RANGE);
  return r.intent !== 'home' && r.intent !== 'deliver' && r.charge <= 0;
}
function atGarage(r) {
  return Math.hypot(r.x - r.parkX, r.z - r.parkZ) < 2;
}
function sidePoint(h) {
  const side = h.ang + Math.PI / 2;
  return { x: h.x + Math.cos(side) * 7, z: h.z + Math.sin(side) * 7 };
}
function waitingHarvester() {
  return rigs.find(h => h.mode === 'need_unload' && !rigs.some(t => t.partner === h.id && (t.mode === 'unload' || t.intent === 'unload')));
}
function deliverTrailer(r) {
  routeTo(r, r.parkX, r.parkZ, 'deliver', null);
}
function assignIdleRigs() {
  for (const r of rigs) {
    if (r.bDrive) continue;
    if (r.mode === 'work' || r.mode === 'turn' || r.mode === 'travel' || r.mode === 'need_unload' || r.mode === 'unload' || r.mode === 'service' || r.mode === 'switch' || r.mode === 'stuck') continue;
    const home = atGarage(r);
    if (home && (r.charge ?? 1) < BATT_LEAVE) {
      r.mode = 'charge'; r.busy = false; r.f = null; r.intent = null;
      continue;
    }
    if (rigHas(r.kind, 'impl_trailer') && (r.cargo || 0) >= TRAILER_CARGO_CAP) {
      deliverTrailer(r);
      continue;
    }
    if (considerUnload(r)) continue;
    const next = pickAssignment(r);
    if (!next) {
      if (!home) goHome(r);
      else r.mode = (r.charge ?? 1) < 1 ? 'charge' : 'park';
      continue;
    }
    dispatchJob(r, next.f, next.job);
  }
}
function enterNeedUnload(r) {
  r.mode = 'need_unload';
  r.busy = true;
  r.intent = 'unload_wait';
  r.route = null;
}
function resumeHarvest(r) {
  r.bin = 0;
  r.partner = null;
  const f = r.f;
  const key = r.job;
  if (!f || !key || !f.live) { goHome(r); return; }
  if (jobDone(f, key)) {
    storeHarvest(f);
    maybeRelease(f);
    if (!f.live) { goHome(r); return; }
    afterWork(r);
    return;
  }
  const lanes = passLanes(f, key);
  const width = r.laneW || passWidth(f, key);
  const s = f.jobS[key] || 0;
  const lane = Math.min(lanes - 1, Math.floor(s + 1e-6));
  const dirp = lane % 2 === 0;
  r.lane = lane;
  r.laneW = width;
  r.u = dirp ? 0 : L.FIELD;
  r.mode = 'work';
  r.intent = 'job';
  r.busy = true;
  const pose = workPose(f, lane, r.u, width);
  r.x = pose.x; r.z = pose.z; r.ang = pose.ang;
}
// 薯播进度跨过整田，蒙版 M 就算写下。生长链从这一刻起算，不从规划、基肥、旋耕或播种开工起算。
// 最后一条垄在到头之前就会越过完成线，不能只等 finishPass。
function noteMask(f, job) {
  if (!job?.writesMask || !f || f.plantedAt != null) return;
  if ((f.jobS?.[job.id] || 0) < passLanes(f, job.id) - 1e-3) return;
  f.plantedAt = worldDay;
}
function finishPass(r) {
  const f = r.f;
  const key = r.job;
  const job = f && key ? cropOf(f)?.jobs.find(j => j.id === key) : null;
  if (f?.jobS && key) f.jobS[key] = passLanes(f, key);
  if (f && job?.writesMask) f.restTone = '';
  else if (f && job?.variant) f.restTone = job.variant;
  noteMask(f, job);
  if (job?.spray && f && !f.sprayed) {
    f.sprayed = true;
    if (stores.spray > 0) stores.spray -= 1;
  }
  if (job?.harvest) {
    if ((r.bin || 0) > 0 && !UNLOAD_WHILE_MOVING) { enterNeedUnload(r); return; }
    storeHarvest(f);
    maybeRelease(f);
  }
  if (job?.afterHarvest) releaseField(f);
  if (!f?.live) { goHome(r); return; }
  afterWork(r);
}
function assignmentLegal(r) {
  const f = r.f;
  const job = f && r.job ? cropOf(f)?.jobs.find(j => j.id === r.job) : null;
  if (!job) return false;
  return jobOpen(f, job) && rigCan(r.kind, job);
}
// 已经出门的机器也要重新核对。窗口关掉、或者这台机器根本没有这项能力，就停下，不能把培土机留在成熟待收的田里。
function releaseIllegal(r) {
  if (r.intent === 'home' || r.intent === 'unload' || r.intent === 'deliver' || r.intent === 'service') return false;
  if (assignmentLegal(r)) return false;
  r.job = null;
  afterWork(r);
  return true;
}
function stepWork(r, dt) {
  if (releaseIllegal(r)) return;
  const f = r.f;
  const key = r.job;
  if (!f || !key || !f.live || f.paid) { goHome(r); return; }
  if ((r.charge ?? 1) <= 0) { goHome(r); return; }
  ensureJobs(f);
  const job = cropOf(f)?.jobs.find(j => j.id === key);
  const width = r.laneW || passWidth(f, key);
  const lanes = passLanes(f, key);
  r.laneW = width;
  const pace = hitchPlan(r.kind, r.hitch, job)?.speed || 1;
  let rem = MACHINE_MPS * pace * dt;
  const dirp = r.lane % 2 === 0;
  const dest = dirp ? L.FIELD : 0;
  const room = Math.abs(dest - r.u);
  const leg = Math.min(rem, room);
  const write = () => {
    f.jobS[key] = r.lane + (dirp ? r.u / L.FIELD : (L.FIELD - r.u) / L.FIELD);
    noteMask(f, job);
    const pose = workPose(f, r.lane, r.u, width);
    r.x = pose.x; r.z = pose.z; r.ang = pose.ang;
  };
  if (useCharge(r, leg)) {
    r.u += (dirp ? 1 : -1) * leg;
    write();
    goHome(r);
    return;
  }
  if (rem < room - 1e-8) {
    r.u += (dirp ? 1 : -1) * rem;
    write();
    return;
  }
  r.u = dest;
  f.jobS[key] = r.lane + 1;
  noteMask(f, job);
  rem -= room;
  if (job?.harvest && !UNLOAD_WHILE_MOVING) {
    r.bin = (r.bin || 0) + 1;
    if (r.bin >= (r.binCap || BIN_LANES) || r.lane + 1 >= lanes) {
      enterNeedUnload(r);
      return;
    }
  }
  if (r.lane + 1 >= lanes) {
    finishPass(r);
    if (r.mode === 'travel' && rem > 0) stepTravel(r, rem / MACHINE_MPS);
    return;
  }
  r.mode = 'turn'; r.turnDist = 0; r.turnLen = Math.PI * (width / 2);
  const pose = headlandSample(f, r.lane, 0, width);
  r.x = pose.x; r.z = pose.z; r.ang = pose.ang;
  if (rem > 0) stepTurn(r, rem / MACHINE_MPS);
}
function stepTurn(r, dt) {
  if (releaseIllegal(r)) return;
  const f = r.f;
  const key = r.job;
  if (!f || !key || !f.live || f.paid) { goHome(r); return; }
  if ((r.charge ?? 1) <= 0) { goHome(r); return; }
  let rem = MACHINE_MPS * dt;
  const left = r.turnLen - r.turnDist;
  const leg = Math.min(rem, Math.max(0, left));
  if (useCharge(r, leg)) { goHome(r); return; }
  if (rem < left - 1e-8) {
    r.turnDist += rem;
    const pose = headlandSample(f, r.lane, r.turnDist / r.turnLen, r.laneW || passWidth(f, key));
    r.x = pose.x; r.z = pose.z; r.ang = pose.ang;
    return;
  }
  rem -= Math.max(0, left);
  r.lane += 1;
  const dirp = r.lane % 2 === 0;
  r.u = dirp ? 0 : L.FIELD;
  r.mode = 'work';
  f.jobS[key] = r.lane;
  noteMask(f, cropOf(f)?.jobs.find(j => j.id === key));
  const pose = workPose(f, r.lane, r.u, r.laneW || passWidth(f, key));
  r.x = pose.x; r.z = pose.z; r.ang = pose.ang;
  if (rem > 0) stepWork(r, rem / MACHINE_MPS);
}
function crowded(r) {
  for (const o of rigs) {
    if (o === r || o.id > r.id) continue;
    if (o.mode !== 'travel' && o.mode !== 'turn' && o.mode !== 'work') continue;
    if (Math.hypot(o.x - r.x, o.z - r.z) < 1.6) return true;
  }
  return false;
}
function markStuck(r) {
  const fresh = r.mode !== 'stuck';
  r.mode = 'stuck';
  r.busy = true;
  r.route = null;
  r.routeBlocked = false;
  r.navFail = '路被建筑挡住，绕不过去';
  if (fresh) r.navRetry = 0;
}
function retryStuck(r) {
  r.navRetry = 0;
  const goal = r.routeGoal;
  if (r.intent === 'job' && r.f && r.job) {
    const job = cropOf(r.f)?.jobs.find(item => item.id === r.job);
    if (job) { routeToJob(r, r.f, job); return; }
  }
  if (!goal || r.intent === 'home' || !r.intent) { goHome(r); return; }
  routeTo(r, goal.x, goal.z, r.intent, r.f);
}
function arriveTravel(r) {
  if (r.routeBlocked && r.routeGoal && Math.hypot(r.x - r.routeGoal.x, r.z - r.routeGoal.z) > 6) {
    markStuck(r);
    return;
  }
  r.routeBlocked = false;
  r.navFail = '';
  if (r.intent === 'home') { parkRig(r, false); return; }
  if (r.intent === 'deliver') { r.cargo = 0; parkRig(r, false); return; }
  if (r.intent === 'service') {
    const pending = r.pending || {};
    const swap = !!(pending.hitch && pending.hitch !== r.hitch);
    const reload = !!(pending.load && pending.load !== r.load);
    r.mode = 'service';
    r.serviceT = (swap ? HITCH_SWAP_S : 0) + (reload ? RELOAD_S : 0);
    if (r.serviceT <= 0) r.serviceT = HITCH_SWAP_S;
    facePark(r);
    r.busy = true;
    r.route = null;
    return;
  }
  if (r.intent === 'unload') {
    const h = rigs.find(x => x.id === r.partner);
    if (!h || h.mode !== 'need_unload') { r.partner = null; goHome(r); return; }
    r.mode = 'unload';
    r.unloadT = UNLOAD_SECONDS;
    r.ang = h.ang;
    h.mode = 'unload';
    h.unloadT = UNLOAD_SECONDS;
    h.partner = r.id;
    return;
  }
  const job = r.f && cropOf(r.f)?.jobs.find(j => j.id === r.job);
  if (job?.mode && hitchHasModes(r.hitch) && r.modeParam !== job.mode) {
    r.mode = 'switch';
    r.switchT = MODE_SWITCH_S;
    r.busy = true;
    return;
  }
  if (job?.tank) r.tank = job.tank;
  beginJob(r, r.f);
}
function stepService(r, dt) {
  r.serviceT = (r.serviceT || 0) - dt;
  facePark(r);
  if (r.serviceT > 0) return;
  const pending = r.pending;
  if (pending?.hitch) r.hitch = pending.hitch;
  if (pending?.load) r.load = pending.load;
  if (pending?.mode && hitchHasModes(r.hitch)) r.modeParam = pending.mode;
  if (pending?.tank) r.tank = pending.tank;
  r.pending = null;
  r.mode = 'park';
  r.busy = false;
  r.intent = null;
  r.route = null;
  r.job = null;
  r.f = null;
  r.partner = null;
}
function stepSwitch(r, dt) {
  if (releaseIllegal(r)) return;
  r.switchT = (r.switchT || 0) - dt;
  if (r.switchT > 0) return;
  const job = r.f && cropOf(r.f)?.jobs.find(j => j.id === r.job);
  if (job?.mode) r.modeParam = job.mode;
  beginJob(r, r.f);
}
function stepTravel(r, dt) {
  if (crowded(r)) return;
  if (r.intent === 'job' && !assignmentLegal(r)) {
    r.job = null;
    const nxt = (r.charge ?? 1) > 0 ? pickAssignment(r) : null;
    if (!nxt) { goHome(r); return; }
    routeToJob(r, nxt.f, nxt.job);
    return;
  }
  if ((r.charge ?? 1) <= 0 && r.intent !== 'home' && r.intent !== 'deliver') { goHome(r); return; }
  if (!r.route || r.ri >= r.route.length) { arriveTravel(r); return; }
  const [tx, tz] = r.route[r.ri];
  const dx = tx - r.x, dz = tz - r.z;
  const dist = Math.hypot(dx, dz);
  const step = MACHINE_MPS * dt;
  const leg = Math.min(step, dist);
  if (useCharge(r, leg)) {
    if (dist > 1e-6) {
      r.x += dx / dist * leg; r.z += dz / dist * leg; r.ang = Math.atan2(dz, dx);
    }
    goHome(r);
    return;
  }
  if (dist < 1.1 || step >= dist - 1e-6) {
    r.x = tx; r.z = tz; r.ri++;
    const extra = step > dist ? (step - dist) / MACHINE_MPS : 0;
    if (r.ri >= r.route.length) {
      arriveTravel(r);
      if (extra > 0 && r.mode === 'work') stepWork(r, extra);
      return;
    }
    if (extra > 0) stepTravel(r, extra);
    return;
  }
  r.x += dx / dist * step; r.z += dz / dist * step; r.ang = Math.atan2(dz, dx);
}
function stepUnload(r, dt) {
  if (r.unloadT == null) return;
  r.unloadT -= dt;
  if (r.unloadT > 0) return;
  if (!rigHas(r.kind, 'impl_trailer')) return;
  const h = rigs.find(x => x.id === r.partner);
  r.cargo = (r.cargo || 0) + 1;
  r.partner = null;
  r.unloadT = 0;
  log.push({ type: 'unload', pay: 0, name: '侧卸', i: h?.f?.i ?? null, j: h?.f?.j ?? null, t: worldDay });
  if (h) resumeHarvest(h);
  if (r.cargo >= TRAILER_CARGO_CAP) deliverTrailer(r);
  else {
    const more = waitingHarvester();
    if (more) {
      r.partner = more.id;
      const p = sidePoint(more);
      routeTo(r, p.x, p.z, 'unload', more.f);
    } else goHome(r);
  }
}
let boom = null;
function stepBoom(dt) {
  for (const f of potatoLive) if (!boom || f !== boom.f) f.boomBusy = false;
  if (boom) {
    const still = boom.f.live && jobOpen(boom.f, boom.job);
    if (!still) { boom.f.boomBusy = false; boom = null; }
    else if (fieldBusy(boom.f, null)) { boom.f.boomBusy = false; return; }
  }
  if (!boom) {
    for (const f of potatoLive) {
      if (fieldBusy(f, null)) continue;
      const job = cropOf(f)?.jobs.find(j => j.spray && jobOpen(f, j) && !rigs.some(r => r.f === f && r.job === j.id && (r.mode === 'work' || r.mode === 'turn' || r.mode === 'travel')));
      if (job) { boom = { f, job }; break; }
    }
  }
  if (!boom) return;
  boom.f.boomBusy = true;
  const key = boom.job.id;
  stampWidth(boom.f, key, workWidthOf(null, 'impl_sprayer'));
  const lanes = passLanes(boom.f, key);
  boom.f.jobS[key] = Math.min(lanes, (boom.f.jobS[key] || 0) + (MACHINE_MPS * dt) / L.FIELD);
  if (boom.f.jobS[key] >= lanes - 1e-3) {
    boom.f.jobS[key] = lanes;
    boom.f.boomBusy = false;
    if (!boom.f.sprayed) {
      boom.f.sprayed = true;
      if (stores.spray > 0) stores.spray -= 1;
    }
    boom = null;
  }
}
export function boomWatch() {
  if (!boom?.f) return null;
  const key = boom.job?.id;
  const s = key ? (boom.f.jobS?.[key] || 0) : 0;
  const lanes = key ? passLanes(boom.f, key) : L.LANES;
  const width = key ? passWidth(boom.f, key) : L.LANE;
  const lane = Math.min(lanes - 1, Math.max(0, Math.floor(s)));
  const frac = Math.max(0, s - lane);
  const pose = workPose(boom.f, lane, frac * L.FIELD, width);
  return { x: pose.x, z: pose.z, ang: pose.ang, f: boom.f };
}
const DRONE_MARKS = [[-2.15, 0.45], [2.15, 0.45], [-2.15, 1.55], [2.15, 1.55], [0, 1.55], [0, 0.45], [-3.2, 0.45], [3.2, 0.45]];
function canonDroneKind(kind) {
  return kind === 'drone_spray' ? 'drone_treat' : kind;
}
function dronePad(d) {
  const base = droneBase();
  const i = Math.max(0, workDrones.indexOf(d));
  if (!base) return { x: d.homeX ?? d.x, z: d.homeZ ?? d.z };
  const [ox, oz] = DRONE_MARKS[i % DRONE_MARKS.length];
  const ang = base.ang || 0;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return { x: base.x + ox * c - oz * s, z: base.z + ox * s + oz * c };
}
function parkDrone(d) {
  const pad = dronePad(d);
  d.homeX = pad.x; d.homeZ = pad.z;
  d.x = pad.x; d.z = pad.z; d.y = DRONE_PARK_Y; d.ang = d.kind === 'drone_treat' ? -0.35 : 0.4;
  d.mode = 'park'; d.busy = false; d.f = null; d.job = null; d.intent = null;
}
export function buyDrone(kind) {
  const item = DRONE_SHOP.find(s => s.id === kind);
  if (!item) return { ok: false, reason: 'kind' };
  if (!droneBase()) return { ok: false, reason: 'base' };
  if (workDrones.length >= 8) return { ok: false, reason: 'full' };
  if (!(economy.revenue >= item.price)) return { ok: false, reason: 'money', cost: item.price };
  economy.revenue -= item.price;
  const d = {
    id: nextDroneId++, kind, label: item.name, logicId: kind,
    load: kind === 'drone_treat' ? 'pest' : null,
    mode: 'park', busy: false, f: null, job: null, intent: null,
    lane: 0, u: 0, x: 0, y: DRONE_PARK_Y, z: 0, ang: 0, charge: 1,
  };
  workDrones.push(d);
  parkDrone(d);
  return { ok: true, cost: item.price, name: item.name, drone: d };
}
function restoreWorkDrones(list) {
  workDrones.length = 0;
  nextDroneId = 1;
  if (!Array.isArray(list)) return;
  for (const item of list) {
    const kind = canonDroneKind(item?.kind);
    if (!DRONE_SHOP.some(s => s.id === kind)) continue;
    const spec = DRONE_SHOP.find(s => s.id === kind);
    const d = {
      id: nextDroneId++, kind: spec.id, label: spec.name, logicId: spec.id,
      load: spec.id === 'drone_treat' ? 'pest' : null,
      mode: 'park', busy: false, f: null, job: null, intent: null,
      lane: 0, u: 0, x: 0, y: DRONE_PARK_Y, z: 0, ang: 0, charge: 1,
    };
    workDrones.push(d);
    parkDrone(d);
  }
}
function droneFieldBusy(f, self) {
  return workDrones.some(o => o !== self && o.f === f && (o.mode === 'work' || o.mode === 'travel' || o.mode === 'reload'));
}
function pickDroneAssignment(d) {
  let best = null;
  let bestKey = null;
  for (const f of potatoLive) {
    if (droneFieldBusy(f, d)) continue;
    const def = cropOf(f);
    if (!def) continue;
    for (const job of def.jobs) {
      if (!job.drone || !jobOpen(f, job) || !droneCan(d.kind, job)) continue;
      const key = [d.f === f ? 0 : 1, job.order, f.idx];
      if (!best || rankBetter(key, bestKey)) { best = { f, job }; bestKey = key; }
    }
  }
  return best;
}
function launchDrone(d, f, job) {
  d.f = f;
  d.job = job.id;
  d.busy = true;
  d.mode = 'travel';
  if (job.load && d.load !== job.load) {
    d.intent = 'reload';
    d.pendingLoad = job.load;
    return;
  }
  d.intent = 'job';
  d.laneW = stampWidth(f, job.id, workWidthOf(d.kind, null));
  const pose = workTarget(f, job.id);
  d.tx = pose.x; d.tz = pose.z;
}
function stepDroneFly(d, dt, x, z) {
  const dx = x - d.x, dz = z - d.z;
  const dist = Math.hypot(dx, dz);
  const leg = DRONE_MPS * dt;
  d.y = dist < 4 && (d.intent === 'reload' || d.intent === 'home') ? DRONE_PARK_Y : DRONE_CRUISE_Y;
  if (dist < 1.4 || leg >= dist - 1e-6) {
    d.x = x; d.z = z;
    if (dist > 0.2) d.ang = Math.atan2(dz, dx);
    return true;
  }
  d.x += dx / dist * leg;
  d.z += dz / dist * leg;
  d.ang = Math.atan2(dz, dx);
  return false;
}
function beginDronePass(d) {
  const f = d.f;
  const job = f && cropOf(f)?.jobs.find(j => j.id === d.job);
  if (!f || !job || !jobOpen(f, job)) { d.intent = 'home'; d.mode = 'travel'; return; }
  d.laneW = stampWidth(f, job.id, workWidthOf(d.kind, null));
  const lanes = passLanes(f, job.id);
  const s = Math.min(Math.max(f.jobS[job.id] || 0, 0), lanes - 1e-4);
  d.lane = Math.floor(s);
  const frac = s - d.lane;
  const dirp = d.lane % 2 === 0;
  d.u = dirp ? frac * L.FIELD : (1 - frac) * L.FIELD;
  d.mode = 'work';
  d.intent = 'job';
  const pose = workPose(f, d.lane, d.u, d.laneW);
  d.x = pose.x; d.z = pose.z; d.ang = pose.ang; d.y = DRONE_WORK_Y;
}
// 田块是齐的模块，机具幅宽盖得住，不做地边地角补喷。
function stepDroneWork(d, dt) {
  const f = d.f;
  const key = d.job;
  const job = f && cropOf(f)?.jobs.find(j => j.id === key);
  if (!f || !job || !jobOpen(f, job)) { d.mode = 'travel'; d.intent = 'home'; return; }
  ensureJobs(f);
  const dirp = d.lane % 2 === 0;
  const dest = dirp ? L.FIELD : 0;
  const room = Math.abs(dest - d.u);
  const leg = Math.min(DRONE_MPS * dt, room);
  d.u += (dirp ? 1 : -1) * leg;
  const width = d.laneW || passWidth(f, key);
  const lanes = passLanes(f, key);
  const pose = workPose(f, d.lane, d.u, width);
  d.x = pose.x; d.z = pose.z; d.ang = pose.ang; d.y = DRONE_WORK_Y;
  f.jobS[key] = d.lane + (dirp ? d.u / L.FIELD : (L.FIELD - d.u) / L.FIELD);
  if (leg < room - 1e-6) return;
  f.jobS[key] = d.lane + 1;
  if (d.lane + 1 >= lanes) {
    f.jobS[key] = lanes;
    d.mode = 'travel';
    d.intent = 'home';
    return;
  }
  d.lane += 1;
  d.u = d.lane % 2 === 0 ? 0 : L.FIELD;
  const next = workPose(f, d.lane, d.u, width);
  d.x = next.x; d.z = next.z; d.ang = next.ang;
}
function stepWorkDrones(dt) {
  if (!droneBase()) {
    for (const d of workDrones) if (d.mode !== 'park') parkDrone(d);
    return;
  }
  for (const d of workDrones) {
    if (d.mode !== 'park') continue;
    const next = pickDroneAssignment(d);
    if (next) launchDrone(d, next.f, next.job);
  }
  for (const d of workDrones) {
    if (d.mode === 'reload') {
      d.serviceT -= dt;
      d.y = DRONE_PARK_Y;
      const pad = dronePad(d);
      d.x = pad.x; d.z = pad.z;
      if (d.serviceT > 0) continue;
      if (d.pendingLoad) d.load = d.pendingLoad;
      d.mode = 'travel';
      d.intent = 'job';
      const pose = d.f && d.job ? workTarget(d.f, d.job) : null;
      if (!pose) { d.intent = 'home'; continue; }
      d.tx = pose.x; d.tz = pose.z;
    } else if (d.mode === 'travel') {
      if (d.intent === 'job' && d.tx == null && d.f && d.job) {
        const pose = workTarget(d.f, d.job);
        d.tx = pose.x; d.tz = pose.z;
      }
      const pad = dronePad(d);
      const dest = d.intent === 'job' ? { x: d.tx, z: d.tz } : pad;
      if (!stepDroneFly(d, dt, dest.x, dest.z)) continue;
      if (d.intent === 'reload') { d.mode = 'reload'; d.serviceT = RELOAD_S; continue; }
      if (d.intent === 'home') {
        const nxt = pickDroneAssignment(d);
        if (nxt && (!nxt.job.load || d.load === nxt.job.load)) launchDrone(d, nxt.f, nxt.job);
        else parkDrone(d);
        continue;
      }
      beginDronePass(d);
    } else if (d.mode === 'work') stepDroneWork(d, dt);
  }
}
function stepRigs(dt) {
  for (const r of rigs) {
    if (r.bDrive) continue;
    if ((r.mode === 'work' || r.mode === 'turn') && r.f && (!r.f.live || r.f.paid)) goHome(r);
    if ((r.mode === 'park' || r.mode === 'charge') && atGarage(r) && (r.charge ?? 1) < 1) {
      r.charge = Math.min(1, (r.charge ?? 1) + dt / RECHARGE_S);
      r.mode = r.charge >= 1 ? 'park' : 'charge';
      facePark(r);
    }
  }
  assignIdleRigs();
  for (const r of rigs) {
    if (r.mode === 'stuck') {
      r.navRetry = (r.navRetry || 0) + dt;
      if (r.navRetry >= NAV_RETRY_S) retryStuck(r);
    }
    if (r.bDrive) continue;
    if (r.mode === 'work') stepWork(r, dt);
    else if (r.mode === 'turn') stepTurn(r, dt);
    else if (r.mode === 'travel') stepTravel(r, dt);
    else if (r.mode === 'service') stepService(r, dt);
    else if (r.mode === 'switch') stepSwitch(r, dt);
    else if (r.mode === 'unload' && rigHas(r.kind, 'impl_trailer')) stepUnload(r, dt);
  }
  stepBoom(dt);
  stepWorkDrones(dt);
}
function settlePotatoCalendar() {
  for (let i = potatoLive.length - 1; i >= 0; i--) {
    const f = potatoLive[i];
    if (!f.live || f.paid || f.bUnit) { potatoLive.splice(i, 1); continue; }
    const def = cropOf(f);
    if (!def || f.plantedAt == null) continue;
    ensureJobs(f);
    if (!f.penalized) f.penalized = {};
    if (f.yieldFactor == null) f.yieldFactor = 1;
    const day = fieldDay(f);
    for (const job of def.jobs) {
      if (job.auto && job.window?.when === 'clock' && day >= job.window.from) f.jobS[job.id] = passLanes(f, job.id);
    }
    for (const job of def.jobs) {
      if (!job.required || job.auto || f.penalized[job.id]) continue;
      const w = job.window;
      const due = w?.when === 'after'
        ? (f.harvested && day >= w.to)
        : w?.when === 'before'
          ? true
          : w?.when === 'clock' && day >= w.to;
      if (!due) continue;
      f.penalized[job.id] = true;
      if (!jobDone(f, job.id)) f.yieldFactor = Math.max(0, f.yieldFactor - (job.penalty || JOB_PENALTY));
    }
    if (!f.queued) f.queued = {};
    for (const job of def.jobs) {
    if (job.auto || job.spray || !jobOpen(f, job) || f.queued[job.id]) continue;
    const covered = job.drone ? workDrones.some(d => droneCan(d.kind, job)) : rigs.some(r => rigCan(r.kind, job));
    if (covered) continue;
      f.queued[job.id] = true;
      log.push({ type: 'queue', pay: 0, name: job.name, i: f.i, j: f.j, t: worldDay });
    }
    const harvest = def.jobs.find(j => j.harvest);
    if (!f.harvested && harvest && day >= def.rotAt && !jobDone(f, harvest.id)) {
      markRot(f);
      potatoLive.splice(i, 1);
    }
  }
}
function maybeRelease(f) {
  if (!f?.live || !f.stored || f.failed === 'rot') return;
  const def = cropOf(f);
  if (!def) return;
  if (def.jobs.some(j => j.afterHarvest && !jobDone(f, j.id))) return;
  releaseField(f);
}
function storeHarvest(f) {
  if (!f?.live || f.failed === 'rot' || f.stored) return;
  const def = cropOf(f);
  if (def && fieldDay(f) >= def.rotAt) { markRot(f); dropPotato(f); return; }
  const crop = CROPS[f.crop];
  const factor = f.yieldFactor == null ? 1 : f.yieldFactor;
  const lot = {
    id: nextLot++, crop: crop.id, name: crop.name,
    liters: Math.max(0, Math.round(FIELD_HA * crop.yieldL * factor)),
    listPrice: Math.max(0, Math.round(quote(f.crop) * factor)),
    quality: factor,
    i: f.i, j: f.j, t: worldDay,
  };
  warehouse.push(lot);
  log.push({ type: 'store', pay: 0, listPrice: lot.listPrice, crop: crop.id, name: crop.name, i: f.i, j: f.j, t: worldDay });
  f.stored = true;
  f.harvested = true;
}
// 框架 B 硬收获。批次和 storeHarvest 同一形：crop / name / liters / listPrice / quality，外加 grade 供仓库格显示品质。
// 原料牌价按标准一季折算。培土提高品质，影响远航口粮的加工溢价。
function storeFrameworkHarvest(spec) {
  const liters = Math.max(0, Math.round(+spec?.liters || 0));
  if (!(liters > 0) || !spec?.crop) return null;
  const parts = typeof spec.fieldId === 'string' ? spec.fieldId.split(':') : [];
  const indexed = parts.length === 2 && parts.every(part => /^\d+$/.test(part));
  const i = indexed ? +parts[0] : null;
  const j = indexed ? +parts[1] : null;
  const idx = CROPS.findIndex(c => c.id === spec.crop);
  const listed = idx >= 0 ? quote(idx) : 0;
  const base = +spec.yieldBase > 0 ? +spec.yieldBase : liters;
  const lot = {
    id: nextLot++,
    crop: spec.crop,
    name: spec.name || CROPS[idx]?.name || spec.crop,
    liters,
    listPrice: Math.max(0, Math.round(listed * (liters / base))),
    quality: spec.quality,
    grade: true,
    unit: 'L',
    fieldId: spec.fieldId || null,
    i, j, t: worldDay,
  };
  if(catchHarvest(haul,lot))return lot;
  warehouse.push(lot);
  log.push({ type: 'store', pay: 0, listPrice: lot.listPrice, crop: lot.crop, name: lot.name, i, j, t: worldDay });
  checkFreight();
  return lot;
}
setHarvestSink(storeFrameworkHarvest);
function markRot(f) {
  f.paid = false;
  f.live = false;
  f.hold = true;
  f.state = 0;
  f.g = 0;
  f.s = 0;
  f.claimed = false;
  f.plantedAt = null;
  f.failed = 'rot';
  f.cycle = false;
  delete f.jobS;
  delete f.restTone;
  log.push({ type: 'rot', pay: 0, name: '烂在地里', i: f.i, j: f.j, t: worldDay });
}
function fillCycleSupplies(f, autoBuy) {
  const def = (f && cropOf(f)) || cropDef('potato');
  const seedId = def?.seed || 'seed';
  const qty = def?.seedQty || SEED_PER_FIELD;
  const seedNeed = Math.max(0, qty - (stores[seedId] || 0));
  const fertNeed = Math.max(0, Math.ceil(fertPlan().fromFert - stores.fertilizer - 1e-9));
  if ((seedNeed > 0 || fertNeed > 0) && !autoBuy) return false;
  if (seedNeed > 0 && !buyItem(seedId, seedNeed).ok) return false;
  if (fertNeed > 0 && !buyItem('fertilizer', fertNeed).ok) return false;
  return (stores[seedId] || 0) >= qty && stores.fertilizer + 1e-9 >= fertPlan().fromFert;
}
function releaseField(f) {
  if (!f?.live || f.failed === 'rot') return;
  const cycle = !!f.cycle;
  const autoBuy = !!f.autoBuy;
  const cropId = CROPS[f.crop]?.id || 'potato';
  f.paid = true;
  f.live = false;
  f.hold = true;
  f.state = 0;
  f.g = 0;
  f.s = 0;
  f.claimed = false;
  f.plantedAt = null;
  f.failed = null;
  f.harvested = false;
  f.stored = false;
  delete f.jobS;
  delete f.restTone;
  dropPotato(f);
  f.cycle = cycle;
  f.autoBuy = autoBuy;
  if (cycle && seasonAllowsSow(f)) {
    if (!fillCycleSupplies(f, autoBuy)) return;
    plantField(f, cropId, { cycle, autoBuy });
  }
}
// 清地：已种也停。这一季不入仓，种苗不退。机器离开这块田。
export function abandonField(f) {
  if (!f?.owned) return { ok: false, reason: 'plot' };
  for (const r of rigs) if (r.f === f) goHome(r);
  for (const d of workDrones) {
    if (d.f !== f) continue;
    d.intent = 'home';
    d.mode = 'travel';
    d.busy = true;
  }
  if (boom?.f === f) { f.boomBusy = false; boom = null; }
  f.live = false;
  f.hold = true;
  f.paid = false;
  f.plantedAt = null;
  f.failed = null;
  f.harvested = false;
  f.stored = false;
  f.claimed = false;
  f.sprayed = false;
  f.cycle = false;
  f.state = 0;
  f.g = 0;
  f.s = 0;
  f.yieldFactor = 1;
  delete f.jobS;
  delete f.restTone;
  delete f.laneW;
  delete f.penalized;
  dropPotato(f);
  return { ok: true };
}
export function rigReadout(r) {
  if (!r) return null;
  if (r.bRead) return r.bRead;
  const aerial = r.kind === 'drone_scout' || r.kind === 'drone_treat';
  const light = aerial ? sectorLight(r.x, worldDay) : null;
  const moving = !paused && (r.mode === 'work' || r.mode === 'turn' || r.mode === 'travel');
  const job = r.f && cropOf(r.f)?.jobs.find(j => j.id === r.job);
  const pace = !aerial && job ? (hitchPlan(r.kind, r.hitch, job)?.speed || 1) : 1;
  const speed = moving ? (aerial ? DRONE_MPS : MACHINE_MPS * pace) * economy.timeScale : 0;
  let doing = r.navFail || (aerial ? '停在基站' : '停在机库');
  if (aerial && r.mode === 'reload') doing = '在基站装药';
  else if (r.mode === 'turn') doing = '地头转弯';
  else if (r.mode === 'need_unload') doing = '等侧卸';
  else if (r.mode === 'unload') doing = '侧卸';
  else if (r.mode === 'service') doing = r.serviceKind === 'reload' ? '装料' : '换挂具';
  else if (r.mode === 'switch') doing = '换模式';
  else if (r.mode === 'travel') {
    if (r.intent === 'home') doing = aerial ? '返回基站' : '返回机库';
    else if (r.intent === 'reload') doing = '回基站装药';
    else if (r.intent === 'service') doing = '回库换装';
    else if (r.intent === 'unload') doing = '去侧卸';
    else if (r.intent === 'deliver') doing = '运往机库';
    else doing = '开往田块';
  } else if (r.mode === 'charge') doing = '充电';
  else if (r.mode === 'work') {
    doing = job?.name || '作业';
  }
  let frac = 0;
  if (r.f?.jobS && r.job) frac = Math.max(0, Math.min(1, (r.f.jobS[r.job] || 0) / passLanes(r.f, r.job)));
  return { speed, doing, frac, charge: r.charge ?? 1, job: r.job || null, light };
}

// 镜头落在中枢旁一块可播种的裸地上。远处留一台不入账的收割机，近景镜头仍有机器可读。
{
  const bare = fieldAt((L.HUBX + 1) * L.PER + 1, L.HUBZ * L.PER + 1);
  bare.state = 0; bare.g = 0; bare.s = 0; bare.timer = 0; bare.owned = true; bare.live = false; bare.hold = true; bare.frozen = false; bare.paid = false; bare.sprayed = false;
  focus.x = bare.x0 + L.FIELD / 2; focus.z = bare.z0 + L.FIELD / 2; focus.i = bare.i; focus.j = bare.j;
  let maize = null, best = 1e9;
  for (const f of fields) {
    if (!f.owned || f === bare) continue;
    const d = Math.hypot(f.x0 + L.FIELD / 2, f.z0 + L.FIELD / 2);
    if (d < 620 || d > 1400) continue;
    const score = d + (CROPS[f.crop]?.id === 'maize' ? 0 : 4000);
    if (score < best) { best = score; maize = f; }
  }
  if (maize) { maize.crop = CROPS.findIndex(c => c.id === 'maize'); maize.demo = true; armCutter(maize, 3, 48); }
  const hubPad = (di, dj) => {
    const f = fieldAt(L.HUBX * L.PER + di, L.HUBZ * L.PER + dj);
    return { x: f.x0 + L.FIELD / 2, z: f.z0 + L.FIELD / 2 };
  };
  const garageAt = hubPad(3, 2);
  garageOrigin = { x: garageAt.x, z: garageAt.z };
  const stalls = [
    { id: 0, kind: 'omni', machineId: 'omni', label: '万能农机', role: '自走一体', caps: ['犁田', '播种', '收割', '收拾', '追肥', '培土', '喷灌'], width: CELL, buyPrice: 24000, z: garageAt.z + 14 },
    { id: 1, kind: 'tractor', machineId: 'tractor', label: '拖拉机', role: '拖拉机+犁', caps: ['犁田'], width: 12, impl: 'impl_subsoiler', buyPrice: 12000, z: garageAt.z + 32 },
    { id: 2, kind: 'plow', machineId: 'plow', label: '犁', role: '挂在拖拉机上', caps: ['犁田'], width: 12, buyPrice: 8000, z: garageAt.z + 50 },
  ];
  for (const stall of stalls) {
    const rig = {
      id: stall.id, kind: stall.kind, machineId: stall.machineId, label: stall.label, role: stall.role,
      caps: stall.caps, impl: stall.impl || null, logicId: stall.kind === 'plow' ? 'plow' : 'tractor_gen', bDrive: stall.kind !== 'plow', bWidth: stall.width,
      busy: false, f: null, job: null, mode: 'park', intent: null, route: null, ri: 0,
      charge: 1, lane: 0, u: 0, bin: 0, cargo: 0, parkX: garageAt.x, parkZ: stall.z, x: garageAt.x, z: stall.z, ang: -Math.PI / 2,
      buyPrice: stall.buyPrice || 0,
    };
    bootRig(rig);
    rigs.push(rig);
  }
  nextRigId = rigs.length;
  for (const [di, dj, kind] of [[3, 1, 'warehouse'], [3, 2, 'garage'], [3, 3, 'process']]) {
    const at = hubPad(di, dj);
    const spec = BUILDING_KINDS[kind];
    buildings.push({ id: nextBuilding++, kind, name: spec.name, x: at.x, z: at.z, ang: 0, starter: true });
  }
  for (const f of fields) {
    if (signals.length >= 56) break;
    if (f.owned || f.crop < 0 || f.state < 2 || f.state > 3) continue;
    if ((f.idx % 23) !== 0) continue;
    signals.push({ x: f.x0 + L.FIELD / 2, z: f.z0 + L.FIELD / 2 });
  }
}
// 开局田块和中枢上的三栋功能房。重开时回到这里，田上的仓棚不留下来。
const starterRigs = rigs.map(r => ({ ...r }));
const starterBuildings = buildings.filter(b => b.starter).map(b => ({ kind: b.kind, name: b.name, x: b.x, z: b.z, ang: b.ang || 0 }));
const openingFields = fields.filter(f => f.owned).map(f => ({
  idx: f.idx, crop: f.crop, state: f.state, g: f.g, s: f.s, timer: f.timer || 0,
  live: !!f.live, hold: !!f.hold, frozen: !!f.frozen, paid: !!f.paid, sprayed: !!f.sprayed, claimed: !!f.claimed,
}));
const parcelDecor = new Map();
for (const f of fields) {
  if (!f.inPlot) continue;
  parcelDecor.set(f.idx, { crop: f.crop, state: f.state, g: f.g, s: f.s, timer: f.timer || 0, dir: f.dir });
}

function fieldUnder(x, z, includeHub) {
  let qx = x - L.X0;
  qx = ((qx % RING.CIRC) + RING.CIRC) % RING.CIRC;
  const qy = z - L.Z0;
  if (qy > -L.TRUNK && qy < 0) return null;
  const bx = Math.floor(qx / L.BP), by = Math.floor(qy / L.BP);
  if (by < 0 || by >= L.NBZ || bx < 0 || bx >= L.NBX) return null;
  const blx = qx - bx * L.BP, bly = qy - by * L.BP;
  if (blx > L.BLOCK || bly > L.BLOCK) return null;
  if (!includeHub && bx === L.HUBX && by === L.HUBZ) return null;
  const fi = Math.floor(blx / (L.FIELD + L.ROAD)), fj = Math.floor(bly / (L.FIELD + L.ROAD));
  const locx = blx - fi * (L.FIELD + L.ROAD), locz = bly - fj * (L.FIELD + L.ROAD);
  if (locx < 0 || locz < 0 || locx > L.FIELD || locz > L.FIELD) return null;
  return fieldAt(bx * L.PER + fi, by * L.PER + fj);
}
export function fieldAtWorld(x, z) {
  return fieldUnder(x, z, false);
}
export function fieldAtWorldAny(x, z) {
  return fieldUnder(x, z, true);
}

function manhattan(ax, az, aVert, ex, ez, eVert) {
  if (aVert && !eVert) return [[ax, ez], [ex, ez]];
  if (!aVert && eVert) return [[ex, az], [ex, ez]];
  if (aVert && eVert) { const zr = nearestRoad((az + ez) / 2); return [[ax, zr], [ex, zr], [ex, ez]]; }
  const xr = nearestRoad((ax + ex) / 2); return [[xr, az], [xr, ez], [ex, ez]];
}
function dispatch(h) {
  let best = null, bd = 1e18;
  const ci = Math.floor((h.x - L.X0) / (L.BP / L.PER)), cj = Math.floor((h.z - L.Z0) / (L.BP / L.PER));
  const R = 64;
  {
    for (let j = Math.max(0, cj - R); j <= Math.min(L.NFZ - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(L.NFX - 1, ci + R); i++) {
      const f = fields[j * L.NFX + i];
      if (!f.owned || f.equip || !f.live || f.hold || f.state !== 2 || f.claimed) continue;
      const pri = f.plantedAt ? 0 : 1;
      const d = pri * 1e7 + Math.abs(f.x0 - h.x) + Math.abs(f.z0 - h.z) + rnd() * 30;
      if (d < bd) { bd = d; best = f; }
    }
  }
  if (!best) { h.mode = 'idle'; h.f = null; return; }
  best.claimed = true; h.f = best; h.lane = 0;
  const [ex, ez] = toWorld(best, -L.ROAD / 2, laneV(0));
  const aVert = h.vert !== undefined ? h.vert : Math.abs(nearestRoad(h.x) - h.x) < 0.5;
  const eVert = best.dir === 0;
  h.path = manhattan(h.x, h.z, aVert, ex, ez, eVert); h.mode = 'travel';
}
export function stepFields(days) {
  for (const f of fields) {
    if (f.bUnit) continue;
    if (f.live && f.crop >= 0 && CROPS[f.crop].id === 'potato') continue;
    if (f.state === 4) {
      f.timer -= days;
      if (f.timer < 0) { f.state = 0; f.s = 0; f.g = 0; f.live = false; f.hold = true; f.timer = 0; f.plantedAt = 0; }
    }
  }
}
export function stepHarvesters(dt) {
  for (const h of harvesters) {
    if (h.mode === 'idle') { h.idleT = (h.idleT || 0) + dt; if (h.idleT > 0.4) { h.idleT = 0; dispatch(h); } continue; }
    if (h.mode === 'travel') {
      let rem = SIM.MOVE * dt;
      while (rem > 0 && h.path.length) {
        const [tx, tz] = h.path[0], dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
        if (d < 1e-3) { h.path.shift(); continue; }
        const s = Math.min(d, rem); h.x += dx / d * s; h.z += dz / d * s; rem -= s; h.ang = Math.atan2(dz, dx);
        if (s >= d) h.path.shift();
      }
      if (!h.path.length) { h.mode = 'cut'; h.lane = 0; h.u = -L.ROAD / 2; h.f.state = 3; }
      continue;
    }
    const f = h.f, dirp = h.lane % 2 === 0;
    if (h.mode === 'cut') {
      h.u += (dirp ? 1 : -1) * SIM.CUT * dt;
      const front = dirp ? h.u + 5.2 : L.FIELD - (h.u - 5.2);
      f.s = Math.max(f.s, h.lane + Math.min(1, Math.max(0, front / L.FIELD)));
      const [x, z] = toWorld(f, h.u, laneV(h.lane)); h.x = x; h.z = z;
      const ua = dirp ? 0 : Math.PI; h.ang = f.dir === 0 ? ua : (dirp ? Math.PI / 2 : -Math.PI / 2);
      if (dirp ? h.u > L.FIELD + L.ROAD / 2 : h.u < -L.ROAD / 2) {
        f.s = h.lane + 1;
        if (h.lane + 1 >= L.LANES) {
          h.vert = f.dir === 0; f.state = 4; f.s = L.LANES; f.g = 1; f.timer = SIM.STUBBLE; f.claimed = false; f.plantedAt = 0;
          h.f = null; dispatch(h);
        }
        else { h.mode = 'turn'; h.turnT = 0; }
      }
    } else if (h.mode === 'turn') {
      // 地头 U 形掉头。结束时车头对准下一行，不停在横着或倒着的角度上。
      h.turnT += dt * SIM.CUT / (Math.PI * L.LANE / 2);
      const pose = headlandSample(f, h.lane, Math.min(1, h.turnT));
      h.x = pose.x; h.z = pose.z; h.ang = pose.ang;
      if (h.turnT >= 1) {
        h.lane++; h.mode = 'cut';
        const next = h.lane % 2 === 0;
        h.u = next ? 0 : L.FIELD;
        h.ang = laneForward(f, next);
      }
    }
  }
}
export function inPlayerPlot(x, z) {
  const wx = wrapX(x);
  return wx >= PLOT.x0 && wx <= PLOT.x1 && z >= PLOT.z0 && z <= PLOT.z1;
}
export function onHubParcel(x, z) {
  if (!inPlayerPlot(x, z)) return false;
  const f = fieldUnder(x, z, true);
  if (!f || f.crop >= 0) return false;
  return Math.floor(f.i / L.PER) === L.HUBX && Math.floor(f.j / L.PER) === L.HUBZ;
}
let duty=clearWatch();
export function cultureDuty() { return {slot:duty.slot,last:duty.last?{...duty.last}:null}; }
export function assignDuty(id) {
  if (id===null) { duty.slot=null; return true; }
  const target=Number.isInteger(id) && cultureWatch(tanks[id]);
  if (!target || target.ready) return false;
  duty.slot=id;
  return true;
}
function watchEnd(){
  if (duty.slot===null) return null;
  const tank=tanks[duty.slot], w=cultureWatch(tank);
  return w?tank.startedAt+w.days:null;
}
function collectDuty(){
  const end=watchEnd();
  if (end==null || worldDay+1e-9<end) return;
  const slot=duty.slot;
  const species=tanks[slot].species;
  if (collectTank(slot,end,true).ok) duty.last={slot,species,day:end};
}
function blankTanks() {
  duty=clearWatch();
  for (const t of tanks) { t.species = null; t.startedAt = 0; t.tended = false; t.bi = null; t.bj = null; t.request=null; }
}
export function tankSite(tank) {
  if (!tank) return null;
  if (Number.isInteger(tank.bi) && Number.isInteger(tank.bj)) return { bi: tank.bi, bj: tank.bj };
  if (!tank.species) return null;
  const home = CULTURE_CELLS[tank.id] || CULTURE_CELLS[0];
  return { bi: home.bi, bj: home.bj };
}
function blockCulturing(bi, bj) {
  return tanks.some(t => (t.species||t.request) && tankSite(t)?.bi === bi && tankSite(t)?.bj === bj);
}
function potatoLiters() {
  let n = 0;
  for (const lot of warehouse) if (lot.crop === 'potato') n += +lot.liters || 0;
  return n;
}
export function potatoStock() { return potatoLiters(); }
function takePotato(liters) {
  let left = liters;
  for (let i = warehouse.length - 1; i >= 0 && left > 1e-6; i--) {
    const lot = warehouse[i];
    if (lot.crop !== 'potato' || !(lot.liters > 0)) continue;
    const take = Math.min(lot.liters, left);
    const value = lot.listPrice * (take / lot.liters);
    lot.liters -= take;
    lot.listPrice = Math.max(0, Math.round(lot.listPrice - value));
    left -= take;
    if (lot.liters <= 1e-3) warehouse.splice(i, 1);
  }
}
function payUtility(utilities, block) {
  const cost = utilityCost(utilities);
  if (!(cost > 0)) return { ok: true, cost: 0 };
  if (!(economy.revenue >= cost)) {
    if (block) return { ok: false, reason: 'money', cost };
    return { ok: true, cost: 0, deferred: true, listed: cost };
  }
  economy.revenue -= cost;
  log.push({ type: 'utility', pay: cost, t: worldDay });
  return { ok: true, cost };
}
export function fertPlan() {
  return basalPlan(stores.frass);
}
export function cultureFeedPlan(speciesId) {
  if (speciesId !== 'grub') return { fromShop: 1, peel: 0, cover: 0, cap: 0, utility: 0 };
  const offset = LOOP_OFFSETS.peelToFeed;
  const recipe = recipeById('grub-culture');
  const need = recipe.inputs.find(i => i.id === 'feed').qty;
  const use = Math.min(stores.peel, offset.peelPerFullOffset);
  const cover = offset.peelPerFullOffset > 0 ? (use / offset.peelPerFullOffset) * offset.maxFraction : 0;
  return { fromShop: need - cover, peel: use, cover, cap: offset.maxFraction, utility: utilityCost(recipe.utilities) };
}
export function millWatch() {
  const dev = deviceById('mill');
  const recipe = recipeById(dev.recipe);
  const mill = devices.find(d => d.kind === 'mill') || null;
  if (!mill) return { state: 'none', cost: dev.buildCost, days: dev.buildDays, name: dev.nameZh, recipe };
  if (mill.job) return { state: 'job', mill, left: Math.max(0, mill.job.doneAt - worldDay), cost: dev.buildCost, days: dev.buildDays, name: dev.nameZh, recipe };
  if (worldDay + 1e-9 < mill.readyAt) return { state: 'build', mill, left: mill.readyAt - worldDay, cost: dev.buildCost, days: dev.buildDays, name: dev.nameZh, recipe };
  return { state: 'ready', mill, left: 0, cost: dev.buildCost, days: dev.buildDays, name: dev.nameZh, recipe };
}
export function startMill(cell) {
  if (devices.some(d => d.kind === 'mill')) return { ok: false, reason: 'have' };
  if (!cell || cell.hub) return { ok: false, reason: 'hub' };
  if (sameCell(cell,rack.site)) return { ok: false, reason: 'rack' };
  if (blockCulturing(cell.bi, cell.bj)) return { ok: false, reason: 'grub' };
  const dev = deviceById('mill');
  if (!(economy.revenue >= dev.buildCost)) return { ok: false, reason: 'money', cost: dev.buildCost };
  economy.revenue -= dev.buildCost;
  const mill = {
    id: nextDevice++, kind: 'mill', name: dev.nameZh,
    x: +cell.x || 0, z: +cell.z || 0, bi: cell.bi, bj: cell.bj, fi: cell.fi, fj: cell.fj,
    startedAt: worldDay, readyAt: worldDay + dev.buildDays, job: null,
  };
  devices.push(mill);
  log.push({ type: 'build', pay: dev.buildCost, name: mill.name, t: worldDay });
  return { ok: true, mill, cost: dev.buildCost };
}
export function removeMill() {
  const i = devices.findIndex(d => d.kind === 'mill');
  if (i < 0) return { ok: false, reason: 'none' };
  if (devices[i].next) return { ok:false, reason:'booked' };
  if (devices[i].job) return { ok: false, reason: 'busy' };
  const mill = devices.splice(i, 1)[0];
  return { ok: true, mill };
}
export function sellSpareGrain() {
  const { sale, surplus } = grainBalance(warehouse);
  if (!(surplus > 1e-8) || sale.missing) return null;
  takeStock(warehouse, sale);
  economy.revenue += sale.value;
  const result = { crop: 'feed_barley', name: '大麦余粮', liters: surplus, listPrice: sale.value };
  log.push({ type: 'sale', pay: sale.value, crop: result.crop, name: result.name, i: null, j: null, t: worldDay });
  return result;
}
// 只排下一批。等待时不扣钱、不占料，实际开工仍走同一套取料和水电核价。
export function bookProcess(recipeId) {
  const { mill } = millWatch();
  if (!mill || !plannedLine(recipeId) || mill.next) return false;
  mill.next = recipeId;
  runNextBatch();
  return true;
}
export function dropProcess() {
  const { mill } = millWatch();
  if (!mill?.next) return false;
  mill.next = null;
  return true;
}
function runNextBatch() {
  const mill = devices.find(d=>d.kind==='mill');
  if (!mill?.next || mill.job || worldDay+1e-9<mill.readyAt) return;
  const recipeId = mill.next;
  mill.next = null;
  const started = orderProcess(recipeId);
  if (!started.ok) { mill.next = recipeId; return; }
  log.push({ type:'batch', name:recipeById(recipeId).nameZh, pay:started.cost, t:worldDay });
}

export function orderProcess(recipeId = 'starch-mill') {
  const watch = millWatch();
  if (watch.state === 'none') return { ok: false, reason: 'none' };
  if (watch.state === 'build') return { ok: false, reason: 'building', left: watch.left };
  if (watch.state === 'job') return { ok: false, reason: 'busy' };
  if (watch.mill.next) return { ok:false, reason:'booked' };
  if (recipeId === feedLine.id || recipeId === pressLine.id) {
    const line=plannedLine(recipeId), src=line.inputs[0];
    const input=selectStock(warehouse,src.id,src.qty);
    if (input.missing) return { ok: false, reason: src.id, missing: input.missing };
    const util = payUtility(line.utilities, true);
    if (!util.ok) return util;
    takeStock(warehouse, input);
    watch.mill.job = { startedAt: worldDay, doneAt: worldDay + line.timeDays, recipe: recipeId };
    return { ok: true, doneAt: watch.mill.job.doneAt, cost: util.cost };
  }
  if (recipeId !== 'starch-mill') {
    const line = lines.find(r => r.id === recipeId);
    if (!line) return { ok: false, reason: 'recipe' };
    const input = millInput(warehouse);
    if (input.missing) return { ok: false, reason: 'lastika', missing: input.missing };
    const quote = millQuote(line, input);
    const util = payUtility(line.utilities, true);
    if (!util.ok) return util;
    takeStock(warehouse, input);
    watch.mill.job = { startedAt: worldDay, doneAt: worldDay + line.timeDays,
      recipe: recipeId, quality: input.quality, price: quote.price };
    return { ok: true, doneAt: watch.mill.job.doneAt, cost: util.cost };
  }
  const recipe = watch.recipe;
  const need = recipe.inputs.find(i => i.id === 'potato').qty;
  const have = potatoLiters();
  if (have + 1e-6 < need) return { ok: false, reason: 'potato', need, have };
  const util = payUtility(recipe.utilities, true);
  if (!util.ok) return util;
  takePotato(need);
  watch.mill.job = { startedAt: worldDay, doneAt: worldDay + recipe.timeDays, potato: need };
  return { ok: true, doneAt: watch.mill.job.doneAt, cost: util.cost };
}
export function claimMeal() {
  const {qty,input}=mealStock(warehouse);
  if (!(qty>0) || input.missing) return 0;
  takeStock(warehouse,input);
  stores.feed+=qty;
  log.push({type:'store',crop:'feed',name:'豆粕调入饲料 '+Number(qty.toFixed(3))+' 份',pay:0,listPrice:0,t:worldDay});
  settleRequests();
  return qty;
}
function settleDevices() {
  for (const mill of devices) {
    if (mill.kind !== 'mill' || !mill.job || worldDay + 1e-9 < mill.job.doneAt) continue;
    const recipe = recipeById(mill.job.recipe || 'starch-mill');
    const [out] = recipe.outputs;
    if (out.id === 'feed') {
      stores.feed += out.qty;
      log.push({ type: 'store', pay: 0, listPrice: 0, crop: 'feed', name: '饲料 ' + out.qty + ' 份', i: null, j: null, t: worldDay });
      mill.job = null;
      continue;
    }
    for (const item of recipe.outputs) {
      if (item.id === 'peel') { stores.peel+=item.qty; continue; }
      const product=productById(item.id);
      const lot={
        id:nextLot++, crop:item.id, name:product.nameZh, kind:item.id,
        liters:item.qty, unit:item.unit || product.unit,
        listPrice:item===out ? mill.job.price ?? product.sellPrice : product.sellPrice,
        i:null,j:null,t:mill.job.doneAt,
      };
      warehouse.push(lot);
      log.push({type:'store',pay:0,listPrice:lot.listPrice,crop:lot.crop,name:lot.name,i:null,j:null,t:worldDay});
    }
    mill.job = null;
    checkFreight();
  }
}
function restoreStarters() {
  buildings.length = 0;
  nextBuilding = 1;
  for (const s of starterBuildings) buildings.push({ id: nextBuilding++, kind: s.kind, name: s.name, x: s.x, z: s.z, ang: s.ang || 0, starter: true });
}
function ensureStarters() {
  for (const s of starterBuildings) {
    if (buildings.some(b => b.kind === s.kind)) continue;
    buildings.push({ id: nextBuilding++, kind: s.kind, name: s.name, x: s.x, z: s.z, ang: s.ang || 0, starter: true });
  }
}
function movedOntoHub(x, z) {
  if (onHubParcel(x, z)) return { x, z };
  const pad = starterBuildings[buildings.length % Math.max(1, starterBuildings.length)] || { x: 0, z: 0 };
  return { x: pad.x + 16, z: pad.z + 14 };
}
export function placeBuilding(x, z, kind = 'process') {
  if (!inPlayerPlot(x, z)) return { ok: false, reason: 'plot' };
  if (!onHubParcel(x, z)) return { ok: false, reason: 'field' };
  const pad = fieldUnder(x, z, true);
  if (!pad || !isLocalHub(pad.i, pad.j)) return { ok: false, reason: 'hub' };
  const spec = BUILDING_KINDS[kind] || BUILDING_KINDS.process;
  const cost = spec.price || 0;
  if (cost && !(economy.revenue >= cost)) return { ok: false, reason: 'money', cost };
  if (cost) economy.revenue -= cost;
  const b = { id: nextBuilding++, kind: spec.id, name: spec.name, x, z, ang: 0 };
  buildings.push(b);
  if (spec.id === 'drone_base') for (const d of workDrones) if (d.mode === 'park') parkDrone(d);
  return { ok: true, building: b, cost };
}
export function removeBuilding(id) {
  const i = buildings.findIndex(b => b.id === id);
  if (i < 0) return { ok: false, reason: 'missing' };
  const building = buildings.splice(i, 1)[0];
  return { ok: true, building };
}
export function cultureWatch(tank) {
  if (!tank?.species) return null;
  const spec = CULTURES.find(c => c.id === tank.species);
  if (!spec) return null;
  const day = Math.max(0, worldDay - (tank.startedAt || 0));
  return { day, days: spec.days, ready: day >= spec.days - 1e-9, name: spec.name, id: spec.id, tended: !!tank.tended };
}
export function issueWatch(){
  return issueBalance(tanks,warehouse,stores);
}
export function sellExtraMeal(expected){
  const {sale,extra,count}=issueWatch();
  if(!count.meal || extra<=1e-8 || !Number.isFinite(expected) ||
      Math.abs(expected-extra)>1e-8 || sale.missing)return false;
  takeStock(warehouse,sale);
  economy.revenue+=sale.value;
  log.push({type:'sale',crop:'soy-meal',name:'余粕',pay:sale.value,t:worldDay});
  settleRequests();
  return true;
}
const issueHub={bi:L.HUBX,bj:L.HUBZ};
export function requestCulture(slot,species,source,site){
  const t=Number.isInteger(slot) && tanks[slot];
  const r={species,source};
  if(!t || t.request || !validRequest(r,CULTURES))return false;
  const at=t.species?tankSite(t):site;
  if(sameCell(at,rack.site) || !availableSite(at,t,tanks,millWatch().mill,PLOT,issueHub))return false;
  t.bi=at.bi;t.bj=at.bj;
  t.request=r;
  settleRequests();
  return true;
}
export function cancelRequest(slot){
  const t=Number.isInteger(slot) && tanks[slot];
  if(!t?.request)return false;
  t.request=null;
  if(!t.species)t.bi=t.bj=null;
  return true;
}
// 材料不互换，不垫水电。早到的先用，同一时刻按槽号，忙槽与缺料槽不堵后槽。
function settleRequests(){
  for(const t of tanks){
    const r=t.request;
    if(!r || t.species)continue;
    const started=fillCulture(t.id,r.species,tankSite(t),r);
    if(!started.ok)continue;
    t.request=null;
    log.push({type:'issue',slot:t.id,name:'0'+(t.id+1)+' 号槽 · '+sourceName(r.source)+'开槽 · '+started.name,
      pay:started.utility,t:worldDay});
  }
}
export function startCulture(tankId,speciesId,block){
  if(tanks[tankId]?.request)return {ok:false,reason:'reserved'};
  return fillCulture(tankId,speciesId,block,null);
}
function fillCulture(tankId, speciesId, block, request) {
  const tank = tanks[tankId];
  const spec = CULTURES.find(c => c.id === speciesId);
  if (!tank || !spec) return { ok: false, reason: 'tank' };
  if (tank.species) return { ok: false, reason: 'busy' };
  const site = block || tankSite(tank) || CULTURE_CELLS[tank.id] || CULTURE_CELLS[0];
  if (sameCell(site,rack.site))return {ok:false,reason:'rack'};
  if (site.hub || (site.bi === L.HUBX && site.bj === L.HUBZ)) return { ok: false, reason: 'hub' };
  const mill = devices.find(d => d.kind === 'mill');
  if (mill && mill.bi === site.bi && mill.bj === site.bj) return { ok: false, reason: 'mill' };
  if (tanks.some(t => t !== tank && (t.species||t.request) && tankSite(t)?.bi === site.bi && tankSite(t)?.bj === site.bj)) return { ok: false, reason: 'busy' };
  const plan = cultureFeedPlan(spec.id);
  const quote=issueQuote(request||{source:'feed'},plan,stores,warehouse,economy.revenue);
  if (quote.missing>1e-9) return { ok: false, reason: 'feed', need: plan.fromShop };
  const recipe = spec.id === 'grub' ? recipeById('grub-culture') : null;
  // 旧手动入口保留原有赊账逻辑。领料单和车间均只在水电可付时启动。
  const util = recipe ? payUtility(recipe.utilities, !!request) : { ok: true, cost: 0 };
  if(!util.ok)return util;
  if(quote.meal)takeStock(warehouse,quote.meal);
  else stores.feed=Math.max(0,stores.feed-plan.fromShop);
  stores.peel -= plan.peel;
  tank.species = spec.id;
  tank.startedAt = worldDay;
  tank.tended = false;
  tank.bi = site.bi;
  tank.bj = site.bj;
  return { ok: true, name: spec.name, day: worldDay, feed: plan.fromShop, peel: plan.peel, utility: util.cost || 0, deferred: !!util.deferred };
}
export function tendCulture(tankId) {
  const tank = tanks[tankId];
  if (!tank?.species) return { ok: false, reason: 'empty' };
  tank.tended = true;
  return { ok: true, tank: tank.id };
}
export function harvestCulture(tankId) { return collectTank(tankId,worldDay,false); }
function collectTank(tankId,at,auto) {
  const tank = tanks[tankId];
  const watch = cultureWatch(tank);
  if (!tank?.species || !watch) return { ok: false, reason: 'empty' };
  if (!watch.ready) return { ok: false, reason: 'early' };
  const spec = CULTURES.find(c => c.id === tank.species);
  const product = productById(spec.id);
  // TODO: 同一地块的顶灯、门灯、墙灯跟最近一次开始的单元。光照不对或弱光应减产。
  // 蛴螬培养槽会把所在地块画成弱光，但这里的公斤数仍是固定值，还没有乘光照。
  const lot = {
    id: nextLot++, crop: spec.id, name: spec.name, kind: 'protein',
    liters: product.lotKg, unit: product.unit || 'kg',
    listPrice: product.sellPrice, i: null, j: null, t: at,
  };
  warehouse.push(lot);
  if (spec.id === 'grub') {
    const frass = recipeById('grub-culture').outputs.find(o => o.id === 'frass');
    stores.frass += frass.qty;
  }
  log.push({ type: 'store', pay: 0, listPrice: lot.listPrice, crop: spec.id, name: auto ? '机械臂收获 · '+lot.name : lot.name, i: null, j: null, t: at });
  if (duty.slot===tankId) duty.slot=null;
  tank.species = null;
  tank.startedAt = 0;
  tank.tended = false;
  if(!tank.request)tank.bi=tank.bj=null;
  checkFreight();
  if(!auto)settleRequests();
  return { ok: true, lot };
}
function restoreDecor(f, src, live) {
  f.crop = src.crop; f.state = src.state; f.g = src.g; f.s = src.s; f.timer = src.timer;
  if (src.dir === 0 || src.dir === 1) f.dir = src.dir;
  f.live = live ? src.live : false;
  f.hold = live ? src.hold : true;
  f.paid = live ? src.paid : false;
  f.sprayed = live ? src.sprayed : false;
  f.claimed = live ? src.claimed : false;
  f.plantedAt = 0;
  f.cycle = false;
  f.autoBuy = false;
  f.failed = null;
  f.harvested = false;
  f.stored = false;
  f.yieldFactor = 1;
  f.boomBusy = false;
  delete f.jobS;
  delete f.restTone;
  delete f.laneW;
  delete f.penalized;
  delete f.queued;
  delete f.bUnit;
  f.equip = false;
}
export function resetGame() {
  resetLand();
  clearWorks();
  clearTruss();
  const by = new Map(openingFields.map(s => [s.idx, s]));
  for (const f of fields) {
    const s = by.get(f.idx);
    delete f.soil;
    if (s) restoreDecor(f, s, true);
    else if (parcelDecor.has(f.idx)) restoreDecor(f, parcelDecor.get(f.idx), false);
    stampLand(f);
  }
  warehouse.length = 0;
  log.length = 0;
  economy.revenue = START_REVENUE;
  paused = false;
  worldDay = 0;
  suppliedCycle = -1;
  compost=emptyCompost();
  fresh=emptyFresh();
  rack=blankRack();
  kitchen=emptyKitchen();
  haul=emptyHaul();
  freight = emptyFreight();
  simTime = 0;
  setTimeScale(1);
  stores.seed = SEED_PER_FIELD;
  stores.fertilizer = START_FERTILIZER;
  stores.spray = START_SPRAY;
  stores.feed = START_FEED;
  stores.straw = 0;
  stores.peel = 0;
  stores.frass = 0;
  stores.seed_soy = 0;
  stores.seed_barley = 0;
  stores.seedling_cabbage = 0;
  stores.plate = 80;
  boom = null;
  workDrones.length = 0;
  nextDroneId = 1;
  devices.length = 0;
  nextLot = 1;
  nextDevice = 1;
  blankTanks();
  restoreStarters();
  restoreFleet();
  for (const r of rigs) { r.bin = 0; r.cargo = 0; r.job = null; parkRig(r, true); }
  syncPotatoLive();
  rebuildDemo();
  assignIdleRigs();
}
function parkSpot(n) {
  const col = n % 6;
  const row = Math.floor(n / 6);
  let x = garageOrigin.x - 30 + col * 12;
  let z = garageOrigin.z + 22 + row * 9;
  while (rigs.some(r => Math.hypot(r.parkX - x, r.parkZ - z) < 3)) z += 9;
  return { x, z };
}
const STARTER_FLEET = 3;
export function garageBoard() {
  const stalls = stallTotal(listWorks());
  const used = rigs.filter(r => r.garageId != null).length;
  return { stalls, used, free: Math.max(0, stalls - used) };
}
function addRig(kind, opt = {}) {
  const spec = MACHINE_SHOP.find(m => m.id === kind);
  if (!spec) return null;
  let pose = claimStall(listWorks(), rigs, opt.garageId, opt.stall);
  if (!pose) {
    if (!opt.legacy) return null;
    const spot = parkSpot(rigs.length);
    pose = { x: spot.x, z: spot.z, ang: -Math.PI / 2, garageId: null, stall: null };
  }
  const r = {
    id: nextRigId++, kind, label: rigProfile(kind)?.label || spec.name, logicId: rigProfile(kind)?.logicId || kind,
    busy: false, f: null, job: null, mode: 'park', intent: null, route: null, ri: 0,
    charge: 1, lane: 0, u: 0, bin: 0, cargo: 0,
    parkX: pose.x, parkZ: pose.z, parkAng: pose.ang, x: pose.x, z: pose.z, ang: pose.ang,
    buyPrice: spec.price, bought: true, garageId: pose.garageId, stall: pose.stall, navFail: '',
  };
  bootRig(r);
  rigs.push(r);
  return r;
}
function restoreFleet(list, starterIds) {
  rigs.length = 0;
  for (const rig of starterRigs) {
    if (!Array.isArray(starterIds) || starterIds.includes(rig.id)) rigs.push({ ...rig });
  }
  nextRigId = STARTER_FLEET;
  for (const item of list || []) {
    if (!item || !MACHINE_SHOP.some(m => m.id === item.kind)) continue;
    const rig = addRig(item.kind, { legacy: true, garageId: item.garageId, stall: item.stall });
    if (rig && Number.isInteger(item.id) && item.id >= STARTER_FLEET) {
      rig.id = item.id;
      nextRigId = Math.max(nextRigId, item.id + 1);
    }
  }
}
export function sendRigHome(id, x, z) {
  const rig = rigs.find(item => item.id === id);
  if (!rig) return null;
  if (Number.isFinite(x)) rig.x = x;
  if (Number.isFinite(z)) rig.z = z;
  rig.navFail = '';
  goHome(rig);
  return { id: rig.id, x: rig.x, z: rig.z, parkX: rig.parkX, parkZ: rig.parkZ, blocked: !!rig.routeBlocked, navFail: rig.navFail || '' };
}
export const MACHINE_SELL_RATIO = 0.5;

export function machineListPrice(rig) {
  if (rig?.buyPrice > 0) return rig.buyPrice;
  const shop = MACHINE_SHOP.find(m => m.id === rig?.kind);
  if (shop?.price > 0) return shop.price;
  return 8000;
}

export function machineSellPrice(rig) {
  return Math.round(machineListPrice(rig) * MACHINE_SELL_RATIO);
}

export function rigIsWorking(rig) {
  return !!(rig && (rig.busy || rig.mode === 'work' || rig.mode === 'travel' || rig.mode === 'turn'));
}

export function sellRig(id) {
  const i = rigs.findIndex(r => r.id === id);
  if (i < 0) return { ok: false, reason: 'gone' };
  const rig = rigs[i];
  if (rigIsWorking(rig)) return { ok: false, reason: 'busy' };
  const pay = machineSellPrice(rig);
  const name = rig.label || '农机';
  rigs.splice(i, 1);
  economy.revenue += pay;
  log.push({ type: 'sale', pay, name, n: 1, t: worldDay });
  return { ok: true, pay, name, id };
}

export function buyMachine(kind, garageId = null) {
  const item = MACHINE_SHOP.find(m => m.id === kind);
  if (!item) return { ok: false, reason: 'kind' };
  const board = garageBoard();
  if (board.free < 1) return { ok: false, reason: 'stall', ...board, cost: item.price };
  if (!(economy.revenue >= item.price)) return { ok: false, reason: 'money', cost: item.price, ...board };
  const r = addRig(kind, { garageId });
  if (!r) return { ok: false, reason: 'stall', ...garageBoard(), cost: item.price };
  economy.revenue -= item.price;
  log.push({ type: 'buy', pay: item.price, name: item.name, n: 1, t: worldDay });
  return { ok: true, cost: item.price, name: item.name, id: r.id, kind, ...garageBoard() };
}
export function buyItem(id, qty) {
  const item = SHOP.find(s => s.id === id);
  const n = Math.floor(Number(qty));
  if (!item || !Number.isFinite(n) || n < 1 || n > 999) return { ok: false, reason: 'qty' };
  const cost = item.price * n;
  if (!(economy.revenue >= cost)) return { ok: false, reason: 'money', cost };
  economy.revenue -= cost;
  stores[item.id] += n;
  log.push({ type: 'buy', pay: cost, name: item.name, n, t: worldDay });
  if(id==='feed')settleRequests();
  return { ok: true, cost, n, id: item.id, name: item.name, stock: stores[item.id] };
}
export function buySeed(qty) {
  const bought = buyItem('seed', qty);
  if (bought.ok) bought.seed = bought.stock;
  return bought;
}
export function warehouseStacks() {
  const map = new Map();
  for (const lot of warehouse) {
    const unit = lot.unit || 'L';
    const key = lot.crop + '|' + unit;
    let s = map.get(key);
    if (!s) {
      s = { key, crop: lot.crop, name: lot.name, unit, liters: 0, listPrice: 0, n: 0, grade: undefined };
      map.set(key, s);
    }
    s.liters += +lot.liters || 0;
    s.listPrice += +lot.listPrice || 0;
    s.n += 1;
    if (lot.grade) {
      if (s.grade === undefined) s.grade = lot.quality;
      else if (s.grade !== lot.quality) s.grade = null;
    }
  }
  for (const s of map.values()) if (s.grade === undefined) s.grade = null;
  return [...map.values()];
}
export function warehouseCapacity() {
  const stacks = warehouseStacks();
  const usedLiters = stacks.reduce((sum, s) => sum + s.liters, 0);
  return {
    maxSlots: WAREHOUSE_CAP.maxSlots,
    maxLiters: WAREHOUSE_CAP.maxLiters,
    usedSlots: stacks.length,
    usedLiters,
    soft: WAREHOUSE_CAP.maxSlots == null && WAREHOUSE_CAP.maxLiters == null,
  };
}
export function warehouseCanStore(liters = 0, cropId = null) {
  const cap = warehouseCapacity();
  if (cap.soft) return true;
  if (cap.maxLiters != null && cap.usedLiters + liters > cap.maxLiters + 1e-6) return false;
  const stacks = cropId && warehouse.some(lot => lot.crop === cropId);
  if (cap.maxSlots != null && !stacks && cap.usedSlots >= cap.maxSlots) return false;
  return true;
}
export function sellLot(id) {
  const i = warehouse.findIndex(lot => lot.id === id);
  if (i < 0) return null;
  const lot = warehouse.splice(i, 1)[0];
  economy.revenue += lot.listPrice;
  log.push({ type: 'sale', pay: lot.listPrice, crop: lot.crop, name: lot.name, i: lot.i, j: lot.j, t: worldDay });
  return lot;
}
export function sellStack(cropId, fraction = 1) {
  const frac = Math.min(1, Math.max(0, Number(fraction)));
  if (!(frac > 0)) return null;
  const lots = warehouse.filter(lot => lot.crop === cropId);
  if (!lots.length) return null;
  let pay = 0;
  let liters = 0;
  const name = lots[0].name;
  for (let i = warehouse.length - 1; i >= 0; i--) {
    const lot = warehouse[i];
    if (lot.crop !== cropId) continue;
    const cut = frac >= 0.999 ? 1 : frac;
    const partPay = lot.listPrice * cut;
    const partL = (lot.liters || 0) * cut;
    pay += partPay;
    liters += partL;
    if (cut >= 0.999 || (lot.liters || 0) - partL <= 1e-3) warehouse.splice(i, 1);
    else { lot.listPrice -= partPay; lot.liters -= partL; }
  }
  economy.revenue += pay;
  log.push({ type: 'sale', pay, crop: cropId, name, i: null, j: null, t: worldDay });
  return { crop: cropId, name, listPrice: pay, liters };
}
export function toggleEquip(f) {
  if (!f?.owned || f.crop < 0 || f.landZone === 'hub') return { ok: false, reason: 'plot' };
  if (f.live || f.bUnit?.reserved || (f.bUnit && f.bUnit.look && f.bUnit.look !== 'hold' && f.bUnit.look !== 'raw')) return { ok: false, reason: 'busy' };
  f.equip = !f.equip;
  if (f.equip) {
    f.live = false;
    f.hold = true;
    delete f.bUnit;
  }
  return { ok: true, equip: !!f.equip };
}
export function plantField(f, cropId, opts = {}) {
  if (f?.bUnit) return { ok: false, reason: 'ground' };
  if (!f?.owned || f.equip) return { ok: false, reason: f?.equip ? 'equip' : 'plot' };
  if (!seasonAllowsSow(f)) return { ok: false, reason: 'season' };
  if (f.state === 3 || f.live) return { ok: false, reason: 'busy' };
  const crop = typeof cropId === 'number' ? cropId : CROPS.findIndex(c => c.id === cropId);
  if (crop < 0 || !CROPS[crop].plantable) return { ok: false, reason: 'crop' };
  const def = cropDef(CROPS[crop].id);
  const seedId = def?.seed || 'seed';
  const seedQty = def?.seedQty || SEED_PER_FIELD;
  if ((stores[seedId] || 0) < seedQty) return { ok: false, reason: 'seed' };
  const fert = fertPlan();
  if (stores.fertilizer + 1e-9 < fert.fromFert) return { ok: false, reason: 'fertilizer' };
  const recipe = recipeById(FIELD_RECIPE[CROPS[crop].id] || '');
  if (recipe && !recipe.stub) payUtility(recipe.utilities, false);
  stores[seedId] -= seedQty;
  stores.fertilizer -= fert.fromFert;
  stores.frass -= fert.frass;
  f.crop = crop; f.state = 1; f.g = 0; f.s = 0; f.timer = 0;
  f.live = true; f.hold = false; f.frozen = false;
  // 规划不算钟。播种或移栽写完蒙版才记 plantedAt。
  f.plantedAt = null; f.paid = false; f.sprayed = false; f.claimed = false; f.failed = null;
  f.cycle = !!opts.cycle;
  f.autoBuy = !!opts.autoBuy;
  f.planSeq = planSeq++;
  f.yieldFactor = 1;
  f.penalized = {};
  f.harvested = false;
  f.stored = false;
  f.boomBusy = false;
  f.jobS = blankJobs(f);
  delete f.restTone;
  trackPotato(f);
  assignIdleRigs();
  return { ok: true, payout: quote(crop), name: CROPS[crop].name, day: worldDay };
}
export function exportSnapshot() {
  return {
    schema: 2,
    saveVersion: SAVE_VERSION,
    kind: 'farm-snapshot',
    plotId: PLOT.id,
    simTime: worldDay,
    worldDay, suppliedCycle, freight: structuredClone(freight),
    compost:structuredClone(compost),
    rack:structuredClone(rack),kitchen:structuredClone(kitchen),
    fresh:structuredClone(fresh), haul:structuredClone(haul),
    revenue: economy.revenue,
    modulus: MODULUS_ID,
    land: exportLand(),
    works: exportWorks(),
    trusses: exportTruss(),
    timeScale: economy.timeScale,
    stores: { seed: stores.seed, fertilizer: stores.fertilizer, spray: stores.spray, feed: stores.feed, straw: stores.straw, peel: stores.peel, frass: stores.frass, seed_soy: stores.seed_soy || 0, seed_barley: stores.seed_barley || 0, seedling_cabbage: stores.seedling_cabbage || 0, plate: stores.plate || 0 },
    warehouse: warehouse.map(lot => ({ ...lot })),
    keepBuildings: true,
    buildings: buildings.map(b => ({ id: b.id, kind: b.kind, name: b.name, x: +b.x.toFixed(2), z: +b.z.toFixed(2), ang: b.ang || 0 })),
    devices: devices.map(d => ({
      id: d.id, kind: d.kind, name: d.name, x: +d.x.toFixed(2), z: +d.z.toFixed(2),
      bi: d.bi, bj: d.bj, fi: d.fi, fj: d.fj, startedAt: d.startedAt || 0, readyAt: d.readyAt || 0,
      job: d.job ? { ...d.job } : null, next: d.next ?? null,
    })),
    duty: cultureDuty(),
    tanks: tanks.map(t => ({
      id: t.id, species: t.species, startedAt: t.startedAt || 0, tended: !!t.tended,
      ...(t.request?{request:{...t.request}}:{}),
      bi: Number.isInteger(t.bi) ? t.bi : null, bj: Number.isInteger(t.bj) ? t.bj : null,
    })),
    fields: fields.filter(f => f.owned).map(f => ({
      i: f.i, j: f.j, crop: f.crop, dir: f.dir, state: f.state,
      g: +f.g.toFixed(4), s: +f.s.toFixed(4), timer: +(+f.timer || 0).toFixed(3),
      growT: f.growT, live: !!f.live, hold: !!f.hold, plantedAt: f.plantedAt == null ? null : f.plantedAt, planSeq: f.planSeq || 0,
      paid: !!f.paid, sprayed: !!f.sprayed,
      cycle: !!f.cycle, autoBuy: !!f.autoBuy, failed: f.failed || null,
      harvested: !!f.harvested, stored: !!f.stored, yieldFactor: f.yieldFactor == null ? 1 : f.yieldFactor,
      unitName: f.unitName ? String(f.unitName).slice(0, 16) : undefined,
      equip: f.equip ? true : undefined,
      jobs: f.jobS ? Object.fromEntries(Object.entries(f.jobS).map(([k, v]) => [k, +v || 0])) : undefined,
      laneW: f.laneW ? Object.fromEntries(Object.entries(f.laneW).map(([k, v]) => [k, +v || 0])) : undefined,
    })),
    starterIds: rigs.filter(r => !r.bought).map(r => r.id),
    fleet: rigs.filter(r => r.bought).map(r => ({ id: r.id, kind: r.kind, garageId: r.garageId ?? null, stall: r.stall ?? null })),
    workDrones: workDrones.map(d => ({ kind: d.kind })),
    harvesters: harvesters.map(h => ({
      id: h.id, mode: h.mode, lane: h.lane, u: +h.u.toFixed(2),
      x: +h.x.toFixed(2), z: +h.z.toFixed(2), ang: +h.ang.toFixed(4),
      i: h.f ? h.f.i : null, j: h.f ? h.f.j : null,
    })),
  };
}
function rebuildDemo() {
  harvesters.length = 0;
  // 只把开局那一台演示收割机接回来。环上其余 state 3 是冻结的邻区画面，不能各配一台，否则信号点缓冲越界，整帧画不出来。
  for (const f of fields) {
    if (!f.demo || f.state !== 3 || f.crop < 0 || CROPS[f.crop].id === 'potato') continue;
    f.claimed = false;
    armCutter(f, 3, 48);
  }
}
export function landCard(i, j) {
  const info = inspectLand(i, j);
  const reason = info.zone === 'hub' || info.zone === 'out' ? info.zone : landBuyReason(info.dx, info.dz);
  return {
    ...info,
    price: landPrice(info.dx, info.dz),
    sell: landSellPrice(info.dx, info.dz),
    reason,
    canBuy: reason === '',
    canSell: canSellLand(info.dx, info.dz),
    local: info.player === LOCAL_PLAYER,
  };
}
function blockFields(dx, dz) {
  const bi = L.HUBX + dx, bj = L.HUBZ + dz;
  const list = [];
  for (const f of fields) if (Math.floor(f.i / L.PER) === bi && Math.floor(f.j / L.PER) === bj) list.push(f);
  return list;
}
export function buyLandAt(i, j) {
  const info = inspectLand(i, j);
  const reason = landBuyReason(info.dx, info.dz);
  if (reason) return { ok: false, reason };
  const price = landPrice(info.dx, info.dz);
  if (!(economy.revenue >= price)) return { ok: false, reason: 'money', price };
  const gate = commitLandBuy(info.dx, info.dz);
  if (!gate.ok) return gate;
  economy.revenue -= price;
  for (const f of blockFields(info.dx, info.dz)) stampLand(f);
  log.push({ type: 'land', pay: price, t: worldDay });
  return { ok: true, price, dx: info.dx, dz: info.dz };
}
export function sellLandAt(i, j) {
  const info = inspectLand(i, j);
  if (!canSellLand(info.dx, info.dz)) return { ok: false, reason: 'keep' };
  const plots = blockFields(info.dx, info.dz);
  if (plots.some(f => f.live || f.bUnit?.reserved || (f.bUnit && f.bUnit.look && f.bUnit.look !== 'hold' && f.bUnit.look !== 'raw'))) {
    return { ok: false, reason: 'busy' };
  }
  const gate = commitLandSell(info.dx, info.dz);
  if (!gate.ok) return gate;
  economy.revenue += gate.price;
  for (const f of plots) {
    const decor = parcelDecor.get(f.idx);
    if (decor) restoreDecor(f, decor, false);
    stampLand(f);
  }
  log.push({ type: 'land-sell', pay: gate.price, t: worldDay });
  return { ok: true, price: gate.price, dx: info.dx, dz: info.dz };
}
export function applySnapshot(data) {
  if (!data || data.schema !== 2 || data.plotId !== PLOT.id || !Array.isArray(data.fields)) return false;
  // 没有模数或模数不是这一版：世界尺度对不上，拒绝读入，调用方清档。
  if (data.modulus !== MODULUS_ID) return false;
  if(!validRequests(data,CULTURES,TANK_COUNT,PLOT,issueHub))return false;
  if (data.duty !== undefined && (!validWatch(data.duty,data.tanks,CULTURES) ||
      data.tanks.length!==tanks.length || data.tanks.some((t,i)=>t?.id!==i))) return false;
  if (data.freight !== undefined && !validFreight(data.freight, data.warehouse || [])) return false;
  if (data.stores?.straw !== undefined && !validStraw(data.stores.straw)) return false;
  if (data.compost !== undefined && !validCompost(data.compost, +(data.worldDay ?? data.simTime) || 0)) return false;
  if(data.kitchen!==undefined&&!validKitchen(data.kitchen))return false;
  if(data.rack!==undefined && (!Array.isArray(data.tanks)||!Array.isArray(data.devices)||
    !validRack(data.rack,site=>rackFree(site,data.tanks,data.devices))))return false;
  if (data.fresh !== undefined && !validFresh(data.fresh)) return false;
  if (!validCooling(data)) return false;
  if (data.haul !== undefined && !validHaul(data.haul,data)) return false;
  if (data.suppliedCycle != null && (!Number.isSafeInteger(data.suppliedCycle) || data.suppliedCycle < -1)) return false;
  if ((data.devices || []).some(d => d.kind === 'mill' && (!validMillJob(d.job) || (d.next != null && !plannedLine(d.next))))) return false;
  loadLand(data.land);
  loadWorks(data.works);
  loadTruss(data.trusses);
  for (const f of fields) {
    f.equip = false;
    stampLand(f);
    if (!f.owned) delete f.bUnit;
  }
  const by = new Map(data.fields.map(s => [s.i + ':' + s.j, s]));
  for (const f of fields) {
    if (!f.owned) continue;
    const s = by.get(f.i + ':' + f.j);
    if (!s) continue;
    if (s.crop >= 0 && s.crop < CROPS.length) f.crop = s.crop;
    if (s.dir === 0 || s.dir === 1) f.dir = s.dir;
    f.state = s.state; f.g = +s.g || 0; f.s = +s.s || 0; f.timer = +s.timer || 0;
    f.growT = s.growT || f.growT; f.live = !!s.live; f.hold = !!s.hold;
    f.plantedAt = s.plantedAt == null ? null : +s.plantedAt;
    if (s.planSeq) f.planSeq = +s.planSeq;
    f.paid = !!s.paid; f.sprayed = !!s.sprayed;
    f.cycle = !!s.cycle; f.autoBuy = !!s.autoBuy; f.failed = s.failed || null;
    f.harvested = !!s.harvested; f.stored = !!s.stored;
    f.yieldFactor = Number.isFinite(+s.yieldFactor) ? +s.yieldFactor : 1;
    f.claimed = false; f.frozen = false; f.owned = true;
    f.equip = !!s.equip;
    f.unitName = typeof s.unitName === 'string' ? s.unitName.trim().slice(0, 16) : '';
    if (s.jobs && typeof s.jobs === 'object') {
      f.jobS = {};
      for (const k of Object.keys(s.jobs)) f.jobS[k] = +s.jobs[k] || 0;
      ensureJobs(f);
    } else if (f.live) f.jobS = blankJobs(f);
    if (s.laneW && typeof s.laneW === 'object') {
      f.laneW = {};
      for (const k of Object.keys(s.laneW)) {
        const w = +s.laneW[k];
        if (w > 0) f.laneW[k] = w;
      }
    } else delete f.laneW;
  }
  economy.revenue = +data.revenue || 0;
  stores.straw = data.stores?.straw ?? 0;
  if (data.stores) {
    stores.seed = Number.isFinite(+data.stores.seed) ? +data.stores.seed : 0;
    stores.fertilizer = +data.stores.fertilizer || 0;
    stores.spray = +data.stores.spray || 0;
    stores.feed = Number.isFinite(+data.stores.feed) ? +data.stores.feed : START_FEED;
    stores.peel = Number.isFinite(+data.stores.peel) ? +data.stores.peel : 0;
    stores.frass = Number.isFinite(+data.stores.frass) ? +data.stores.frass : 0;
    stores.seed_soy = Number.isFinite(+data.stores.seed_soy) ? +data.stores.seed_soy : 0;
    stores.seed_barley = Number.isFinite(+data.stores.seed_barley) ? +data.stores.seed_barley : 0;
    stores.seedling_cabbage = Number.isFinite(+data.stores.seedling_cabbage) ? +data.stores.seedling_cabbage : 0;
    stores.plate = Number.isFinite(+data.stores.plate) ? +data.stores.plate : 80;
  }
  boom = null;
  if (data.timeScale) setTimeScale(data.timeScale);
  warehouse.length = 0;
  for (const lot of data.warehouse || []) {
    warehouse.push({ ...lot, id: +lot.id || nextLot++ });
    nextLot = Math.max(nextLot, (+lot.id || 0) + 1);
  }
  buildings.length = 0;
  for (const b of data.buildings || []) {
    const kind = BUILDING_KINDS[b.kind] ? b.kind : 'shed';
    const at = movedOntoHub(+b.x || 0, +b.z || 0);
    buildings.push({ id: +b.id || nextBuilding++, kind, name: b.name || BUILDING_KINDS[kind].name, x: at.x, z: at.z, ang: +b.ang || 0 });
    nextBuilding = Math.max(nextBuilding, (+b.id || 0) + 1);
  }
  if (!data.keepBuildings) ensureStarters();
  devices.length = 0;
  nextDevice = 1;
  for (const d of data.devices || []) {
    if (d.kind !== 'mill') continue;
    if (d.bi === L.HUBX && d.bj === L.HUBZ) continue;
    devices.push({
      id: +d.id || nextDevice++, kind: 'mill', name: d.name || deviceById('mill').nameZh,
      x: +d.x || 0, z: +d.z || 0, bi: d.bi, bj: d.bj, fi: d.fi, fj: d.fj,
      startedAt: +d.startedAt || 0, readyAt: +d.readyAt || 0,
      job: d.job ? { ...d.job } : null, next: d.next ?? null,
    });
    nextDevice = Math.max(nextDevice, (+d.id || 0) + 1);
  }
  if (Array.isArray(data.tanks)) {
    blankTanks();
    for (const t of data.tanks) {
      const tank = tanks[t.id];
      if (!tank) continue;
      const spec = CULTURES.find(c => c.id === t.species);
      tank.species = spec ? spec.id : null;
      tank.request=t.request?{species:t.request.species,source:t.request.source}:null;
      tank.startedAt = +t.startedAt || 0;
      tank.tended = !!t.tended;
      tank.bi = Number.isInteger(+t.bi) && t.bi != null && t.bi !== '' ? +t.bi : null;
      tank.bj = Number.isInteger(+t.bj) && t.bj != null && t.bj !== '' ? +t.bj : null;
    }
  } else blankTanks();
  duty=structuredClone(data.duty ?? clearWatch());
  worldDay = +(data.worldDay ?? data.simTime) || 0;
  suppliedCycle = data.suppliedCycle ?? -1;
  freight = structuredClone(data.freight ?? emptyFreight());
  compost=structuredClone(data.compost ?? emptyCompost());
  rack=structuredClone(data.rack ?? blankRack());
  kitchen=structuredClone(data.kitchen??emptyKitchen());
  for(const row of [kitchen.job,kitchen.last])for(const p of row?.picks||[])nextLot=Math.max(nextLot,p.id+1);
  fresh=structuredClone(data.fresh ?? emptyFresh());
  haul=structuredClone(data.haul ?? emptyHaul());
  for(const l of haul.bins)nextLot=Math.max(nextLot,l.id+1);
  for(const lot of [fresh.run,fresh.last]) if(lot)nextLot=Math.max(nextLot,lot.id+1);
  for (const l of freight.order?.cargo || []) nextLot = Math.max(nextLot, l.id + 1);
  simTime = worldDay;
  rebuildDemo();
  restoreFleet(data.fleet, data.starterIds);
  restoreWorkDrones(data.workDrones);
  for (const r of rigs) { r.bin = 0; r.cargo = 0; r.job = null; parkRig(r, true); }
  syncPotatoLive();
  assignIdleRigs();
  return true;
}

// ---------- ⑧ 运输车（沿主干走廊随机游走）与巡检无人机 ----------
export const haulers = Array.from({ length: 160 }, (_, k) => {
  // 沿环方向的走廊跑长途（绕环），跨环方向的走廊只在环带宽度内往返
  const vert = rnd() < 0.3, T = vert ? TRUNKS_X : TRUNKS_Z;
  // 跨环走廊：集中在中枢 ±20 区
  const line = (vert ? TRUNKS_X[L.HUBX - 20 + Math.floor(rnd() * 41)] : T[Math.floor(rnd() * T.length)]) + (rnd() < 0.5 ? 7 : -7);
  return { vert, line, p: vert ? L.Z0 + rnd() * L.NBZ * L.BP : L.X0 + (0.5 + (rnd() - 0.5) * 0.25) * RING.CIRC, sp: (rnd() < 0.5 ? 1 : -1) * (18 + rnd() * 8), x: 0, z: 0, ang: 0 };
});
export function stepHaulers(dt) {
  for (const h of haulers) {
    h.p += h.sp * dt;
    if (h.vert) { const lo = L.Z0 - L.TRUNK / 2, hi = L.Z0 + L.NBZ * L.BP - L.TRUNK / 2; if (h.p < lo || h.p > hi) { h.sp = -h.sp; h.p = Math.max(lo, Math.min(hi, h.p)); } }
    else h.p = wrapX(h.p);   // 环向：首尾相接
    if (h.vert) { h.x = h.line; h.z = h.p; h.ang = h.sp > 0 ? Math.PI / 2 : -Math.PI / 2; } else { h.x = h.p; h.z = h.line; h.ang = h.sp > 0 ? 0 : Math.PI; }
  }
}
export const drones = Array.from({ length: 90 }, () => {
  const r = 300 + rnd() * 3200, a = rnd() * 6.283;
  return { cx: Math.cos(a) * r * 1.6, cz: Math.max(-1700, Math.min(1700, Math.sin(a) * r * 0.5)), R: 40 + rnd() * 90, sp: 0.12 + rnd() * 0.15, ph: rnd() * 6.283, h: 22 + rnd() * 18, x: 0, y: 0, z: 0, ang: 0 };
});
export function stepDrones(t) {
  for (const d of drones) { const a = t * d.sp + d.ph; d.x = d.cx + Math.cos(a) * d.R; d.z = d.cz + Math.sin(a * 2) * d.R * 0.5; d.y = d.h + Math.sin(t * 1.3 + d.ph) * 0.8; d.ang = Math.atan2(Math.cos(a * 2) * d.R, -Math.sin(a) * d.R); }
}
export function step(dt, t, scale = 1) {
  if (paused) { simTime = worldDay; return; }
  const sc = scale > 0 ? scale : 0;
  const total = dt * sc;
  const days = total / DAY_SECONDS;
  const start = worldDay;
  // 在值守槽成熟时分段，以免同一步内跨过开航日，错过提前完工的两种货。
  if(total>0)settleRequests();
  if(total>0 && (kitchen.order||kitchen.job)){
    checkKitchen();
    if(kitchen.order||kitchen.job){
      const wait=(nextMealEvent()-start)*DAY_SECONDS;
      if(wait>1e-6&&wait<total-1e-6){
        step(wait/sc,t,sc);
        step((total-wait)/sc,t,sc);
        return;
      }
    }
  }
  // 先在挂车交割时刻截断，入仓后的联供与预约开机仍走正常结算顺序。
  if(total>0 && haul.bins.length){
    const left=(haulWatch().due-start)*DAY_SECONDS;
    if(left>1e-6 && left<total-1e-6){
      step(left/sc,t,sc);
      step((total-left)/sc,t,sc);
      return;
    }
  }
  const due=watchEnd();
  if (due!=null && total>0) {
    const left=(due-start)*DAY_SECONDS;
    if (left>1e-6 && left<total-1e-6) {
      step(left/sc,t,sc);
      step((total-left)/sc,t,sc);
      return;
    }
    if(left<=1e-6) collectDuty();
  }
  // 大步跨过建成或前批完工时先结算到交接点，不能把后批白白推迟一整步。
  const pending = devices.find(d=>d.kind==='mill' && (d.next || d.job && tanks.some(t=>t.request)));
  if (pending && total>0) {
    const handoff = pending.job?.doneAt ?? pending.readyAt;
    const left = (handoff-start)*DAY_SECONDS;
    if (left>1e-6 && left<total-1e-6) {
      step(left/sc, t, sc);
      step((total-left)/sc, t, sc);
      return;
    }
    if (left<=1e-6) {
      settleDevices();
      checkFreight();
      runNextBatch();
    }
  }
  stepFields(days);
  // 窗口在这一步中间打开时，机器只走打开之后的那段路，不会把整步都算进去。
  let used = 0;
  const SLICE = 0.25;
  if (total > 0) {
    while (used < total - 1e-9) {
      const slice = Math.min(SLICE, total - used);
      used += slice;
      worldDay = start + used / DAY_SECONDS;
      simTime = worldDay;
      settlePotatoCalendar();
      stepRigs(slice);
      stepHarvesters(slice);
    }
  }
  worldDay = start + days;
  simTime = worldDay;
  settleDevices();
  collectDuty();
  releaseCompost(compost,worldDay,stores);
  harvestRack();
  checkFresh();
  checkHaul();
  stepHaulers(dt);
  stepDrones(t);
  if (afterStepHook && total > 0) afterStepHook(total);
  checkFreight();
  if (total>0) {checkKitchen();runNextBatch();settleRequests();}
}
let afterStepHook = null;
export function onAfterStep(fn) { afterStepHook = typeof fn === 'function' ? fn : null; }
