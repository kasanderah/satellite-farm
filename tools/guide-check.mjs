import puppeteer from 'puppeteer-core';
import { PRACTICE_KEY } from '../src/pilot.js';
import { SAVE_KEY } from '../src/season.js';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const browser = await puppeteer.launch({headless:true,
  executablePath:process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader','--disable-background-networking']});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e=>{console.error(e.message);errors.push(e.message);});
  page.on('console', e=>{
    if (/车间三维视图不可用|Shader Error|VALIDATE_STATUS|GL_INVALID_OPERATION/.test(e.text())) {
      errors.push(e.text().slice(0,400)); console.error(e.text().slice(0,400));
    }
  });
  await page.setViewport({width:1280,height:800});
  const ready=()=>page.waitForFunction(()=>window.__ready && window.__stats,{timeout:60000});
  const click=s=>page.click(s);
  const wait=s=>page.waitForSelector(s,{timeout:15000});
  const read=()=>page.evaluate(()=>__farm.snapshot());
  const cap=async name=>{
    await new Promise(r=>setTimeout(r,400));
    if(process.env.CAPTURE) await page.screenshot({path:'../'+name+'.jpg',quality:94});
  };
  const url=process.argv[2] || pathToFileURL(process.cwd()+'/index.html').href;
  const label=selector=>page.$eval(selector,e=>e.textContent);
  const key=k=>page.keyboard.press(k);
  const enter=async()=>{await key('t');await wait('#shift[open]');};
  const station=s=>click('[data-station="'+s+'"]');
  const run=async (which='skip')=>{
    await click('#sh-'+which);
    await page.waitForFunction(()=>!document.querySelector('#shift').classList.contains('running'),{timeout:60000});
    const data=await read();
    console.log('stop',data.worldDay,await label('#sh-notice'));
    assert.ok(data.paused);
    return data;
  };
  const drill=async active=>{
    await page.waitForFunction(want=>new URLSearchParams(location.search).has('practice')===want&&window.__ready,{},active);
    await ready();
  };
  const snap=async n=>{await page.mouse.move(0,0);await cap('guide-'+n+'26');};
  const stored=async k=>page.evaluate(key=>localStorage.getItem(key),k);
  const cue=async selector=>{
    await wait(selector+'.cue');
    await click(selector);
  };
  const checkWidth=async selector=>assert.equal(await page.$eval(selector,e=>e.scrollWidth-e.clientWidth),0);
  await page.goto(url);await ready();await page.evaluate(()=>__farm.setPaused(true));
  await key('g');await click('[data-sow="soy"]');await click('#plot-grid button:nth-child(5)');
  await click('#plot-submit');await click('#plot-close');
  const before=await read();
  await click('#guide-go');await wait('#manual[open]');await snap('manual');
  await click('[data-guide="1"]');await snap('routes');
  await page.setViewport({width:390,height:850});await checkWidth('#manual');await snap('phone');
  await page.setViewport({width:1280,height:720});
  await click('#guide-switch');await drill(true);
  const orig=await stored(SAVE_KEY);
  assert.equal(JSON.parse(orig).revenue,before.revenue);
  assert.equal((await read()).revenue,1000000);
  assert.equal((await read()).paused,true);
  await snap('start');
  await cue('[data-sow="cabbage"]');
  await cue('#plot-grid button:nth-child(5)');
  await cue('#plot-dense');
  await snap('dense');
  assert.equal(await page.$eval('#plot-submit',b=>b.getBoundingClientRect().bottom<=b.closest('aside').getBoundingClientRect().bottom),true);
  await cue('#plot-submit');
  await snap('order');await cue('#visit-again');
  await wait('#shift[open]');await snap('shift');
  const mid=await run();
  assert.ok(mid.season.orders[0].progress>=.4);
  await cue('[data-station="fields"]');
  await wait('body.bale-view');
  await key('t');await wait('#shift[open]');
  await run();await snap('harvest');
  await cue('[data-station="warehouse"]');
  await snap('shelf');await cue('#fs-send');
  await snap('overflow');await cue('#sell');
  await cue('#store-next');await wait('#shift[open]');
  assert.equal((await read()).revenue,1000950);
  await page.reload();await drill(true);await wait('#shift[open]');
  assert.equal((await read()).fresh.run.liters,96);
  await run();await snap('ship');
  const paid=await run();assert.equal(paid.revenue,1018950);
  assert.equal(await stored(SAVE_KEY),orig);
  assert.match(await label('#sh-path'),/18,000.*18,950/);
  await snap('done');
  await cue('#sh-back');await wait('#manual[open]');
  await click('#guide-switch');await drill(false);
  const restored=await read();
  assert.equal(restored.revenue,before.revenue);
  assert.equal(restored.warehouse.length,0);
  assert.ok(restored.season.fields.some(f=>f.inputs?.seedId==='seed_soy'));
  assert.equal(JSON.parse(await stored(PRACTICE_KEY)).revenue,1018950);
  assert.deepEqual(errors,[]);
  console.log('PASS 5-step guided farm, crops/warehouse/cash, reload, old farm untouched');
}finally{await browser.close();}
