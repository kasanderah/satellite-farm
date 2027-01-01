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
  await click('#plot-toggle');await click('[data-sow="soy"]');await click('#plot-grid button:nth-child(5)');
  await cap('plan14');await click('#plot-forecast');await wait('#fc-start:enabled');await cap('predict14');
  assert.match(await label('#fc-status'),/榨 2 批.*20 kg.*4 份/);
  assert.match(await label('#fc-seed'),/大豆种子.*补 1/);
  assert.equal(await label('#fc-yield'),'120 L');
  await click('#fc-start');
  const start=await read();
  assert.equal(start.revenue,999100);
  await key('k');await wait('#workshop[open]');
  await click('[data-line="soy-press"]');
  assert.match(await label('#ws-result'),/全卖 −100.*抵饲料 \+500/);
  await click('#ws-act');await click('#ws-act');
  await key('Escape');await enter();
  await run('next');
  assert.match(await label('[data-station="workshop"]'),/缺大豆 60 L/);
  await run('next');
  assert.match(await label('#sh-notice'),/大豆结荚/);
  await station('fields');await wait('body.contract-view');
  await page.waitForFunction(()=>__farm.camera.d<5.2,{timeout:30000});
  await cap('pod14');
  await click('#plot-spot');await click('#plot-close');await enter();
  assert.equal((await run()).worldDay,72);
  const harvest=await run();
  assert.deepEqual(harvest.warehouse.map(x=>[x.crop,x.liters,x.listPrice]),[['soy',60,6000]]);
  assert.equal(harvest.devices[0].job.recipe,'soy-press');
  assert.equal(harvest.revenue,992600);
  await station('workshop');
  await cap('press14');
  await page.setViewport({width:1024,height:660});
  await cap('small14');
  await page.setViewport({width:1280,height:800});
  await page.reload();await ready();
  assert.deepEqual((await read()).devices,harvest.devices);
  await enter();
  const done=await run();
  assert.match(await label('#sh-notice'),/豆粕/);
  assert.deepEqual(done.warehouse.map(x=>[x.crop,x.liters,x.listPrice]),[
    ['soy',60,6000],['soy-oil',10,5400],['soy-meal',2,1000]]);
  await station('warehouse');
  await click('[data-stack="soy-meal|份"]');
  await page.$eval('#sell-pct',s=>{s.value=25;s.dispatchEvent(new Event('input'));});
  await click('#sell');
  assert.equal((await read()).revenue,done.revenue+250);
  await page.waitForFunction(()=>document.getElementById('toasts').textContent.includes('+250豆粕'));
  assert.equal(await page.$$eval('#toasts .toast',rows=>rows.filter(r=>r.textContent==='+250豆粕').length),1);
  await key('b');await wait('#protein[open]');
  await cap('meal14');
  await click('#pb-meal');
  assert.equal((await read()).stores.feed,start.stores.feed+1);
  await page.reload();await ready();
  await key('b');await wait('#protein[open]');
  assert.match(await label('#pb-meal'),/0.5 份/);
  await click('#pb-meal');
  assert.ok(await page.$('#pb-meal[hidden]'));
  const final=await read();
  assert.equal(final.stores.feed,start.stores.feed+1.5);
  assert.equal(final.revenue,done.revenue+250);
  assert.equal(final.warehouse.length,2);
  await click('#pb-go');
  assert.equal((await read()).stores.feed,final.stores.feed-1);
  assert.deepEqual(errors,[]);
  console.log('PASS soybean → pods → auto press → reload → sell 25% meal → reserve balance → open tank');
}finally {await browser.close();}
