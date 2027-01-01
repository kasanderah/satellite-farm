import puppeteer from 'puppeteer-core';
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
    if (/Shader Error|VALIDATE_STATUS|GL_INVALID_OPERATION/.test(e.text())) {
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
  const advance=days=>page.evaluate(d=>{
    __farm.setPaused(false);
    __farm.advance(d*1.5,480);
    __farm.setPaused(true);
  },days);
  const url=process.argv[2] || pathToFileURL(process.cwd()+'/index.html').href;
  const label=selector=>page.$eval(selector,e=>e.textContent);
  const settle=async()=>{
    await wait('#fc-start:enabled');
    await page.waitForFunction(()=>document.getElementById('fc-net').textContent.length>0);
  };
  await page.goto(url);
  await ready();
  await page.evaluate(()=>__farm.setPaused(true));
  await click('#plot-toggle');
  await click('[data-speed="480"]');
  await page.evaluate(()=>__farm.setPaused(true));
  await click('#plot-row');
  await click('[data-sow="tuber"]');
  await click('#plot-forecast');
  await settle();
  assert.match(await label('#fc-change'),/早 13.5 日/);
  assert.match(await label('#fc-net'),/−6,400/);
  const live=await read();
  await click('#fc-hire');
  await click('#fc-hire');
  await click('#fc-hire');
  await settle();
  assert.equal(await label('#fc-time'),'24.7 日');
  assert.equal(await page.$$eval('.fc-lifter',nodes=>nodes.length),4);
  await cap('forecast6');
  await page.keyboard.press('Escape');
  await wait('#forecast:not([open])');
  assert.deepEqual(await read(),live);
  await click('#plot-clear');
  await click('[data-sow="lastika"]');
  async function planOne(cell,day) {
    await click('#plot-grid button:nth-child('+cell+')');
    await click('#plot-forecast');
    await page.$eval('.fc-rail input',(e,n)=>{
      e.value=n;
      e.dispatchEvent(new Event('input',{bubbles:true}));
    },day);
    await wait('#fc-start:enabled');
  }
  await planOne(5,1);
  await click('#fc-start');
  await click('[data-sow="tuber"]');
  await planOne(6,12);
  await settle();
  assert.match(await label('#fc-net'),/\+6,400/);
  assert.equal(await label('#fc-yield'),'0 L');
  await click('#fc-hire');
  await settle();
  assert.equal(await label('#fc-yield'),'80 L');
  assert.match(await label('#fc-start'),/1,600/);
  await cap('save6');
  const before=await read();
  await click('#fc-start');
  const booked=await read();
  assert.equal(before.revenue-booked.revenue,1600);
  assert.ok(booked.season.contract);
  assert.equal(booked.fleet.length,before.fleet.length);
  await wait('#plot-service:not([hidden])');
  await click('#plot-spot');
  await advance(19.65);
  await page.waitForFunction(()=>document.body.classList.contains('contract-view') && __farm.camera.d<29);
  assert.equal(await label('#plot-spot'),'回到田间');
  await cap('inspect6');
  if(process.env.CAPTURE) {
    await page.evaluate(()=>__farm.setLockDay(true));
    await new Promise(resolve=>setTimeout(resolve,2000));
    await cap('inspect6-day');
    await page.evaluate(()=>__farm.setLockDay(false));
  }
  await click('#plot-spot');
  assert.ok(await page.evaluate(()=>!document.body.classList.contains('contract-view')));
  const cutting=await read();
  assert.ok(cutting.season.orders.some(o=>o.machineId==='contract-lifter' && o.jobId==='harvest'));
  await cap('harvest6');
  await page.reload();await ready();
  const resumed=await read();
  assert.ok(resumed.season.contract);
  assert.equal(resumed.revenue,booked.revenue);
  await click('#plot-toggle');
  await wait('#plot-service:not([hidden])');
  assert.match(await label('#plot-service'),/06 号 收割中/);
  await advance(2);
  const stored=await read();
  assert.deepEqual(stored.warehouse.map(l=>l.crop).sort(),['lastika','tuber']);
  assert.ok(!stored.season.contract);
  await click('[data-layer-key="yield"]');
  await click('#plot-grid button:nth-child(6)');
  assert.match(await label('#plot-note'),/差 0 L.*代收费 1,600/);
  await cap('report6');
  await advance(14);
  await click('[data-layer-key="work"]');
  await click('#plot-grid button:nth-child(6)');
  await page.setViewport({width:1024,height:700});
  await click('#plot-forecast');
  await click('#fc-hire');
  await settle();
  await page.focus('.fc-rail input'); await page.keyboard.press('ArrowRight');
  await settle();
  assert.ok(await page.$eval('#forecast',e=>e.scrollWidth<=e.clientWidth));
  await cap('small6');
  await click('#fc-start');
  const again=await read();
  assert.equal(again.revenue,booked.revenue-1600);
  await wait('#plot-drop:not([hidden])');
  await click('#plot-drop');
  const refunded=await read();
  assert.equal(refunded.revenue,booked.revenue);
  assert.ok(!refunded.season.contract);
  // 让真实帧时钟从开工跑到自动暂停，不通过测试接口手动暂停。
  await click('#plot-grid button:nth-child(6)');
  await click('[data-sow="tuber"]');
  await click('#plot-forecast');
  await click('#fc-hire');
  await settle();
  await click('#fc-start');
  await wait('#plot-service:not([hidden])');
  await click('#plot-spot');
  await click('[data-speed="480"]');
  await page.waitForFunction(()=>document.body.classList.contains('contract-view'),{timeout:60000});
  const observed=await read();
  assert.equal(observed.paused,true);
  assert.ok(observed.season.orders.some(o=>o.machineId==='contract-lifter' && o.phase!=='cruise'));
  assert.deepEqual(errors,[]);
  console.log('PASS',stored.warehouse.map(l=>l.liters),booked.revenue,refunded.revenue);
} finally { await browser.close(); }
