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
    if (/三维视图不可用|Shader Error|VALIDATE_STATUS|GL_INVALID_OPERATION/.test(e.text())) {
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

  const shot=async name=>{await page.mouse.move(6,6);await cap(name+'22');};
  const open=async()=>{await key('l');await wait('#rack[open]');};
  const close=async()=>{await key('Escape');await wait('#rack:not([open])');};
  const restore=async s=>{
    await page.goto(new URL('flow.html',url).href);
    await page.evaluate((key,save)=>localStorage.setItem(key,JSON.stringify(save)),SAVE_KEY,s);
    await page.goto(url);await ready();
  };
  const advance=async (button='next')=>{
    await click('#lr-'+button);
    await page.waitForFunction(()=>document.querySelector('#lr-stop').hidden,{timeout:60000});
    const s=await read();
    console.log(s.worldDay,await label('#lr-msg'),s.revenue);
    return s;
  };
  const start=await read(),cash=start.revenue,d=start.worldDay;
  const isDay=(s,n)=>assert.ok(Math.abs(s.worldDay-d-n)<1e-7);
  const plant=async()=>{await open();await click('#lr-build');await click('#lr-sow0');await click('#lr-sow1');};
  const ticket=async()=>{await click('#kt-order');assert.match(await label('#kt-order'),/确认/);await click('#kt-order');};
  const kitchen=async()=>{await click('#kt-page');await wait('#kt-body:not([hidden])');};
  await plant();await shot('rack');
  await kitchen();await shot('quote');
  assert.match(await label('#kt-tip'),/预计齐料/);
  await ticket();assert.equal((await read()).kitchen.order.id,'plain');
  assert.match(await label('#kt-tip'),/预计齐料/);
  assert.ok(await page.$('#lr-grow:disabled'));
  await shot('pending');await click('#kt-order');assert.equal((await read()).kitchen.order,null);
  assert.equal((await read()).revenue,cash-9800);
  await ticket();await close();await page.reload();await ready();await open();
  await wait('#kt-body:not([hidden])');
  const cooking=await advance();isDay(cooking,18);
  assert.equal(cooking.kitchen.job.id,'plain');assert.equal(cooking.kitchen.job.picks.length,2);
  assert.equal(cooking.warehouse.length,0);assert.equal(cooking.revenue,cash-10200);
  assert.match(await label('#kt-tip'),/已经领料/);
  assert.ok(await page.$('#lr-grow:enabled'));
  await shot('cook');isDay(await advance('grow'),18.5);
  await shot('six');
  const half=await advance('grow');isDay(half,19);assert.match(await label('#kt-count'),/12 \/ 24/);
  await shot('half');await close();await page.reload();await ready();await open();
  assert.deepEqual((await read()).kitchen.job,half.kitchen.job);
  await shot('loaded');const paid=await advance();isDay(paid,20);
  assert.equal(paid.revenue,cash+1400);
  assert.ok(await page.$('#kt-order:disabled'));await shot('signed');
  assert.match(await label('#lr-grow'),/等下一班/);
  const opened=await advance('grow');
  assert.equal(opened.worldDay,24);assert.ok(await page.$('#kt-order:enabled'));
  await close();await enter();await shot('ledger');await key('Escape');
  await restore(start);
  await click('#plot-toggle');await click('[data-sow="soy"]');await click('#plot-grid button:nth-child(5)');
  await click('#plot-submit');await click('#plot-close');
  await key('k');await wait('#workshop[open]');
  await click('[data-line="soy-press"]');await click('#ws-act');await click('#ws-act');
  await key('Escape');await enter();
  let s=await run();
  for(let i=0;i<4&&s.worldDay<71.99;i++)s=await run();
  assert.equal(s.worldDay,72);await key('Escape');await plant();await kitchen();
  await click('[data-menu="dressed"]');await shot('oilplan');await ticket();
  for(let i=0;i<5&&!s.kitchen.job;i++){
    s=await advance();if(s.devices[0]?.job?.recipe==='soy-press')await shot('oilmill');
    if(s.warehouse.some(l=>l.crop==='soy-oil' && l.liters===10))await shot('readyoil');
  }
  assert.equal(s.kitchen.job.id,'dressed');assert.equal(s.kitchen.job.picks.length,3);
  const oil=s.warehouse.find(l=>l.crop==='soy-oil');
  assert.equal(oil.liters,8);assert.equal(oil.listPrice,4320);
  assert.equal(s.warehouse.find(l=>l.crop==='soy-meal').liters,2);
  await shot('oilstart');await advance('grow');await advance('grow');await advance('grow');
  await shot('oilcook');
  const done=await advance();assert.equal(done.revenue,s.revenue+15000);
  await shot('oilsign');
  await click('#kt-page');await click('#lr-store');await shot('stocks');
  assert.deepEqual(errors,[]);console.log('PASS plain, cancellation, reload, 24 boxes, dressed, 8 kg retained and meal intact');
} finally {await browser.close();}
