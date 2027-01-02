// 把工坊剪影收成和别的农机一样的四套共享材质，好放进实例网格。
// 垫圈、鲑鱼色选中环和光晕留在沙盒里，不进田。
import * as THREE from 'three';
import { createSurfaceBuilders } from './lab-surface.js';
import { CELL } from './modulus.js';
import { planterKit, plugRow } from './transplant-art.js';
import { balerKit, strawKit } from './baler-art.js';
import { CONTRACT } from './contract.js';
import { Kit, omniKit } from './prefabs.js';

const IDS = [
  'tractor_gen', 'harvester_combine', 'harvester_potato', 'harvester_cabbage', 'transplanter',
  'impl_rotavator', 'impl_subsoiler', 'impl_cultivator', 'impl_fertilizer', 'impl_sprayer',
  'impl_seeder', 'impl_potato_planter', 'impl_haulm', 'impl_trailer', 'impl_bedder', 'orbit_boom',
  'drone_scout', 'drone_treat', 'device_drone_base',
];

function studioApi() {
  const padMat = new THREE.MeshStandardMaterial({ color: '#111418' });
  function box(w, h, d, x, y, z, mat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  function salmonRing() {
    const g = new THREE.Group();
    g.userData.skip = true;
    return g;
  }
  function addHalo() { return []; }
  function fadeHalos() {}
  return { box, salmonRing, padMat, addHalo, fadeHalos };
}

function roleOf(material) {
  const emissive = material?.emissive;
  if (emissive && emissive.r + emissive.g + emissive.b > 0.04) return 'emis';
  const hex = material?.color?.getHexString?.() || '';
  if (hex === '1b262c') return 'glass';
  if (hex === '9aa19e' || hex === 'a6843e') return 'light';
  return 'dark';
}

function colorOf(material, role) {
  if (role === 'emis') return material.emissive.clone().multiplyScalar(4);
  return material.color.clone();
}

function stripCraft(group) {
  const doomed = [];
  group.traverse(obj => { if (obj.userData?.kind) doomed.push(obj); });
  for (const obj of doomed) {
    obj.parent?.remove(obj);
    obj.traverse(child => {
      if (child.geometry && !child.geometry.userData.shared) child.geometry.dispose();
    });
  }
}

function bakeOne(build, opts = {}) {
  const made = build();
  if (opts.stripCraft) stripCraft(made.group);
  if (made.ring?.parent) made.ring.parent.remove(made.ring);
  made.group.updateMatrixWorld(true);
  const kit = new Kit();
  const drop = [];
  made.group.traverse(obj => {
    if (!obj.isMesh || obj.userData.halo) return;
    if (obj.geometry?.type === 'CircleGeometry') return;
    let skip = false;
    obj.traverseAncestors(parent => { if (parent.userData?.skip) skip = true; });
    if (skip) return;
    const role = roleOf(obj.material);
    const geo = obj.geometry.clone();
    geo.applyMatrix4(obj.matrixWorld);
    kit.add(role, geo, [0, 0, 0], [0, 0, 0], colorOf(obj.material, role));
    drop.push(geo);
  });
  const built = kit.build();
  for (const geo of drop) geo.dispose();
  made.group.traverse(obj => {
    if (obj.geometry && !obj.geometry.userData.shared) obj.geometry.dispose();
    if (obj.material?.userData?.dispose) obj.material.dispose();
  });
  return built;
}

function spanOf(built) {
  const box = new THREE.Box3();
  for (const key of ['light', 'dark', 'glass', 'emis']) {
    if (!built[key]) continue;
    built[key].computeBoundingBox();
    box.union(built[key].boundingBox);
  }
  return box;
}

const builders = createSurfaceBuilders(studioApi());
export const surfaceKits = {};
const span = {};
for (const id of IDS) {
  surfaceKits[id] = bakeOne(builders[id], { stripCraft: id === 'device_drone_base' });
  span[id] = spanOf(surfaceKits[id]);
}
surfaceKits.omni = omniKit();
surfaceKits.baler = balerKit();
surfaceKits.planter = planterKit();
surfaceKits.plugrow = plugRow();
surfaceKits.straw = strawKit();

// 代收机在工坊的薯收获底盘上加装两翼。绕纵向铰链折起，机身与翼端共用一组尺寸。
export function lifterWings(open, width = CELL * CONTRACT.cells) {
  const k = new Kit();
  const hinge = 1.57, length = width / 2 - hinge;
  const paint = '#a8b6ac', warning = '#cf673c', trim = '#455554';
  // 两根纵梁连起前后轮轴、输送带和料箱，侧面的三根色条对应三格幅宽。
  k.box('dark', 5.18,.58,1.9,[-.13,1.03,0]);
  k.box('light', 4.5,.28,2.18,[-.4,1.41,0],[0,0,0],trim);
  k.box('dark', 2.08,.65,1.45,[1.83,1.13,0],[0,0,-.35]);
  for (const [x,y,track] of [[.75,.7,2.68],[-2.35,.46,2.28]]) {
    k.cyl('dark',.16,.16,track,[x,y,0],[Math.PI/2,0,0]);
    k.box('dark',.52,.86,1.62,[x,.91,0]);
  }
  for (const s of [-1,1]) {
    k.box('dark',1.23,.5,.13,[-1.18,2.04,1.12*s]);
    for(let n=0;n<4;n++) k.pbox('light',1.1,.042,.12,[-1.18,1.86+n*.115,1.195*s],[0,0,0],trim);
    k.box('light',.17,1.14,.08,[-.29,2.17,1.13*s],[0,0,0],warning);
    k.box('light',.15,.24,.24,[-2.69,1.33,1.02*s],[0,0,0],warning);
  }
  k.box('dark', .52,.48,hinge*2+.16,[3.0,.65,0]);
  k.box('light', 2.2,.09,1.92,[-.85,2.9,0],[0,0,0],trim);
  for (let n=0;n<3;n++) k.pbox('light', .16,.025,1.8,[-1.55+n*.24,2.96,0],[0,0,0],paint);
  for (const sign of [-1,1]) {
    k.cyl('light', .17,.17,.96,[3.12,.74,hinge*sign],[0,0,Math.PI/2],warning,10);
    const a = open ? 0 : -sign * 1.52;
    const plate = (mat, w,h,d, x,y,z, color) => {
      const lift = y*Math.cos(a) - sign*z*Math.sin(a);
      const across = y*Math.sin(a) + sign*z*Math.cos(a);
      k.pbox(mat, w,h,d,[x,.74+lift,sign*hinge+across],[a,0,0],color);
    };
    plate('dark', 1.36,.32,length, 3.22,-.18,length/2,trim);
    plate('light', .36,.57,length, 2.65,.15,length/2,paint);
    plate('dark', .46,.14,length, 3.94,-.4,length/2);
    plate('light', 1.88,.79,.13, 3.37,.03,length-.075,warning);
    plate('emis', .29,.08,.085, 3.94,.44,length-.075,'#96f3dc');
    const teeth = Math.ceil(length / .32);
    for (let i=0;i<teeth;i++) {
      const u = (i+.5)*length/teeth;
      plate('light', .91,.07,.098,3.41,.025,u,'#81918e');
      plate('light', .55,.08,.08,4.19,-.46,u,paint);
    }
    for (let i=0;i<3;i++) plate('light',.37,.06,.21,2.65,.465,length-.38-i*.32,warning);
  }
  return k.build();
}
surfaceKits.contract_fold = lifterWings(false);
surfaceKits.contract_open = lifterWings(true);

const tractorRear = span.tractor_gen.min.x;
export const hitchOffset = {};
for (const id of IDS) {
  if (!id.startsWith('impl_')) continue;
  hitchOffset[id] = tractorRear - span[id].max.x - 0.12;
}

export const SURFACE_KIT_IDS = IDS;
