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
  await key('g');
  await click('[data-sow="soy"]');
  await click('#plot-grid button:nth-child(5)');
  await click('#plot-grid button:nth-child(6)');
  await click('#plot-submit');await click('#plot-close');
  await key('k');await wait('#workshop[open]');await click('[data-line="soy-press"]');
  await click('#ws-act');await click('#ws-act');await key('Escape');
  await enter();await click('#sh-truck');await click('[data-haul="soy"]');await click('#ht-assign');
  let s;
  for(let i=0;i<6;i++){
    s=await run();
    if(s.haul.bins.length===2)break;
    if(s.haul.bins.length===1){
      await click('#ht-split');await cap('single17');
      assert.match(await label('#hs-pay'),/4,800/);
      await click('#hs-back');
    }
  }
  assert.equal(s.haul.bins.length,2);
  const [a,b]=s.haul.bins;
  const cash=s.revenue;
  assert.equal(a.liters+b.liters,240);
  assert.equal(s.warehouse.length,0);
  await cap('pickup17');
  await click('#ht-split');await page.mouse.move(20,20);
  assert.match(await label('#hs-need'),/大豆榨油 60 L/);
  assert.match(await label('#hs-pay'),/19,200/);
  await cap('split17');
  await click('#hs-q0');await key('Home');
  assert.ok(await page.$eval('#hs-send',e=>e.disabled));
  await key('ArrowRight');assert.match(await label('#hs-need'),/还缺 59 L/);
  await click('#hs-auto');
  await page.setViewport({width:960,height:650});
  await cap('small17');
  assert.ok(await page.$eval('#shift',e=>e.scrollWidth<=e.clientWidth+1));
  await page.setViewport({width:1280,height:800});
  await click('#hs-send');
  const reload=async()=>{await page.reload();await ready();await enter();await click('#sh-truck');return read();};
  let trip=await reload();
  assert.deepEqual(trip.haul.trip.split,[60,0]);
  assert.equal(trip.warehouse.length,0);
  assert.equal(trip.revenue,cash);
  s=await run();
  assert.ok(Math.abs(s.worldDay-trip.worldDay-.5)<1e-7);
  assert.equal(s.revenue,cash-500);
  assert.equal(s.devices[0].job.recipe,'soy-press');
  assert.equal(s.devices[0].job.startedAt,s.worldDay);
  assert.equal(s.warehouse.length,0);
  assert.deepEqual(s.haul.bins.map(l=>l.liters),[60,120]);
  const fill=await page.$$eval('#ht-art rect[width="128"]',nodes=>nodes.map(n=>n.getAttribute('height')));
  assert.deepEqual(fill,['13','26']);
  await cap('stop17');
  const next=await reload();
  assert.deepEqual(next.haul,s.haul);
  assert.deepEqual(next.devices,s.devices);
  s=await run();
  assert.ok(Math.abs(s.worldDay-trip.worldDay-2.5)<1e-7);
  assert.equal(s.revenue,cash-500+19200);
  assert.equal(s.haul.bins.length,0);
  assert.equal(s.haul.last.via.liters,60);
  assert.equal(s.haul.last.pay,19200);
  await cap('paid17');
  await click('#sh-home');
  s=await run();
  assert.deepEqual(s.warehouse.map(l=>[l.crop,l.liters]),[['soy-oil',10],['soy-meal',2]]);
  assert.equal(s.shiftLog.filter(l=>l.label.includes('分送到仓')).length,1);
  assert.equal(s.shiftLog.filter(l=>l.label.includes('中枢签收')).length,1);
  await cap('finish17');
  const end=await reload();
  assert.equal(end.revenue,s.revenue);
  assert.deepEqual(end.warehouse,s.warehouse);
  assert.deepEqual(errors,[]);
  console.log('PASS 240 L soy → 60 L to press → 180 L to hub → 19,200 + oil and meal; both legs saved');
}finally{await browser.close();}
