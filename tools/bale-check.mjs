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
  const shot=async name=>{await page.mouse.move(6,6);await cap(name+'24');};
  const tab=async()=>{await click('#sh-reclaim');await wait('#sh-bin:not([hidden])');};
  const restore=async s=>{
    await page.goto(new URL('flow.html',url).href);
    await page.evaluate((key,save)=>localStorage.setItem(key,JSON.stringify(save)),SAVE_KEY,s);
    await page.goto(url);await ready();await enter();await tab();
  };
  await key('g');
  await click('[data-sow="feed_barley"]');
  await click('#plot-grid button:nth-child(5)');
  await click('#plot-bale');await shot('order');
  await click('#plot-forecast');
  await wait('#fc-start:enabled');
  console.log('project',await label('#fc-status'));
  assert.match(await label('#fc-status'),/1 捆/);
  assert.equal((await read()).stores.straw,0);
  await shot('plan');
  await click('#fc-start');await click('#plot-close');await enter();
  let harvest=await run();
  assert.equal(harvest.warehouse[0].liters,120);
  assert.equal(harvest.stores.straw,0);
  const mid=await run();
  console.log('bale',mid.season.orders[0]?.progress);
  assert.equal(mid.season.orders[0]?.jobId,'bale');
  assert.equal(mid.stores.straw,0);
  await shot('job');
  await station('fields');
  await page.waitForSelector('body.bale-view',{timeout:30000});
  await new Promise(r=>setTimeout(r,1600));
  await shot('rear');
  for (const [number,name] of [['2','pickup'],['3','twine']]) {
    await key(number);
    await new Promise(r=>setTimeout(r,1300));
    await shot(name);
    assert.equal(await page.$eval('#ba-views button[aria-pressed=true]',b=>b.dataset.balerView),number);
  }
  await enter();assert.equal(await page.$('body.bale-view'),null);
  await page.reload();await ready();await enter();
  const fork=await run();
  assert.equal(fork.stores.straw,1);
  assert.equal(fork.warehouse.length,1);
  await tab();await shot('assign');
  await click('#rc-pack');const packed=await read();
  assert.equal(packed.revenue,fork.revenue+440);assert.equal(packed.stores.straw,0);
  await shot('pack');
  await restore(fork);await click('#rc-bale');
  let s=await read();
  assert.equal(s.compost.source,'straw');assert.equal(s.stores.straw,0);
  assert.equal(s.revenue,fork.revenue-120);
  await page.reload();await ready();await enter();await tab();
  s=await run();assert.equal(s.stores.fertilizer,0);
  await shot('early');
  await click('#rc-take');assert.equal((await read()).stores.fertilizer,.5);
  await restore(fork);await click('#rc-bale');
  for(let i=0;i<4;i++){s=await run();if(s.stores.fertilizer===1)break;}
  await shot('late');
  assert.equal(s.stores.fertilizer,1);assert.equal(s.stores.straw,0);
  await click('#rc-field');await wait('#plot-map:not([hidden])');
  await click('[data-sow="feed_barley"]');
  await click('#plot-grid button:nth-child(5)');
  assert.match(await label('#plot-submit'),/700/);await shot('sow');
  await click('#plot-submit');const next=await read();
  assert.equal(next.revenue,fork.revenue-820);
  assert.equal(next.stores.fertilizer,0);
  await page.setViewport({width:390,height:850,isMobile:false});
  await restore(fork);await shot('phone');
  assert.equal(await page.$eval('#shift',el=>el.scrollWidth-el.clientWidth),0);
  assert.deepEqual(errors,[]);
  console.log('PASS forecast, on-field press, reload, packing vs half vs full, fertilizer reused');
}finally{await browser.close();}
