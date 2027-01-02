import puppeteer from 'puppeteer-core';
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
  await page.goto(url);await ready();
  await page.evaluate(()=>__farm.setPaused(true));
  const shot=async name=>{await page.mouse.move(6,6);await cap(name+'26');};
  await key('g');
  await click('[data-sow="cabbage"]');
  await click('#plot-grid button:nth-child(5)');
  assert.match(await label('#plot-submit'),/1,400/);
  await click('#plot-dense');
  assert.match(await label('#plot-submit'),/1,750/);
  await shot('dense');
  await page.setViewport({width:390,height:850});
  await shot('densephone');
  assert.equal(await page.$eval('#plot-map',el=>el.scrollWidth-el.clientWidth),0);
  await page.setViewport({width:1280,height:800});
  await click('#plot-forecast');await wait('#fc-start:enabled');
  console.log('plan',await label('#fc-status'));
  assert.match(await label('#fc-status'),/加密移栽.*1 批.*24 L/);
  assert.equal(await label('#fc-yield'),'120 L');
  assert.equal((await read()).revenue,1000000);
  await shot('denseplan');
  await click('#fc-start');
  const start=await read();
  assert.equal(start.revenue,998250);
  await click('#plot-close');await enter();
  const mid=await run();
  assert.equal(mid.season.orders[0]?.jobId,'sow');
  assert.ok(mid.season.orders[0].progress>=.4);
  await shot('plantstop');
  await station('fields');
  await page.waitForSelector('body.bale-view',{timeout:30000});
  await new Promise(r=>setTimeout(r,3500));
  await shot('transplant');
  for (const [number,name] of [['2','plugs'],['3','shoe']]) {
    await key(number);
    await new Promise(r=>setTimeout(r,2300));
    await shot(name);
    assert.equal(await page.$eval('#ba-views button[aria-pressed=true]',b=>b.dataset.balerView),number);
  }
  await enter();assert.equal(await page.$('body.bale-view'),null);
  await page.reload();await ready();await enter();
  const harvest=await run();
  assert.equal(harvest.warehouse[0]?.liters,120);
  assert.equal(harvest.warehouse[0].listPrice,13500);
  await station('warehouse');await wait('#fs-send:enabled');
  assert.match(await label('#fs-lots'),/余 24 L 留仓/);
  await click('#fs-send');await shot('overflow');
  const listed=await read();
  assert.equal(listed.fresh.run.liters,96);
  assert.equal(listed.fresh.run.pay,18000);
  assert.equal(listed.warehouse[0].liters,24);
  assert.equal(listed.warehouse[0].listPrice,2700);
  await page.reload();await ready();
  assert.deepEqual((await read()).fresh,listed.fresh);
  assert.deepEqual((await read()).warehouse,listed.warehouse);
  await enter();await station('warehouse');await click('#sell');
  assert.equal((await read()).revenue,1000950);
  await enter();
  let paid=await run();
  if(paid.fresh.run)paid=await run();
  assert.equal(paid.revenue,1018950);
  assert.equal(paid.warehouse.length,0);
  assert.equal(paid.fresh.run,null);
  assert.deepEqual(errors,[]);
  console.log('PASS dense transplant, forecast, machine closeups, reload, shelf and remainder');
}finally{await browser.close();}
