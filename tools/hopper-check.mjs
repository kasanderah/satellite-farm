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
  const shot=async name=>{await page.mouse.move(6,6);await cap(name+'25');};
  const tab=async()=>{await click('#sh-reclaim');await wait('#sh-bin:not([hidden])');};
  const restore=async s=>{
    await page.goto(new URL('flow.html',url).href);
    await page.evaluate((key,save)=>localStorage.setItem(key,JSON.stringify(save)),SAVE_KEY,s);
    await page.goto(url);await ready();await enter();await tab();
  };
  await key('g');await click('[data-sow="feed_barley"]');
  await click('#plot-grid button:nth-child(5)');await click('#plot-grid button:nth-child(6)');
  await click('#plot-bale');await click('#plot-submit');await click('#plot-close');await enter();await tab();
  let fork;
  for(let i=0;i<12;i++){fork=await run();if(fork.stores.straw===2)break;}
  assert.equal(fork.stores.straw,2);assert.equal(fork.stores.fertilizer,0);
  const t=fork.worldDay,paid=fork.revenue-240;
  const skipUntil=async(day)=>{
    let s=await read();
    for(let i=0;i<5 && s.worldDay<day-1e-5;i++)s=await run();
    assert.ok(Math.abs(s.worldDay-day)<1e-5);
    return s;
  };
  await shot('stocks');await click('#rc-bale');await shot('hopper');
  await click('#rc-queue-straw');const reserved=await read();
  assert.equal(reserved.stores.straw,0);
  assert.equal(reserved.revenue,paid);
  assert.equal(reserved.compost.hopper.source,'straw');
  await shot('booked');await click('#rc-rush');await shot('rush');
  const saved=await read();assert.equal(saved.compost.rush,true);
  await page.reload();await ready();await enter();await tab();
  assert.deepEqual((await read()).compost,saved.compost);
  await click('#rc-unload');const back=await read();assert.equal(back.revenue,paid+120);assert.equal(back.stores.straw,1);
  assert.ok(!back.compost.rush&&!back.compost.hopper);
  await click('#rc-pack');const sale=await read();assert.equal(sale.revenue,paid+560);
  await restore(saved);
  let s=await skipUntil(t+8);
  assert.equal(s.stores.fertilizer,.5);assert.equal(s.compost.rush,true);
  assert.ok(!s.compost.hopper);
  await shot('handoff');
  await click('#rc-rush');assert.ok(!(await read()).compost.rush);
  assert.equal((await skipUntil(t+26)).stores.fertilizer,1.5);
  await restore(s);await page.reload();await ready();await enter();await tab();
  s=await skipUntil(t+16);
  assert.equal(s.stores.fertilizer,1);assert.equal(s.revenue,paid);assert.equal(s.compost.start,null);
  assert.equal(s.shiftLog.filter(e=>e.label.includes('定时早取')).length,2);
  await shot('ready');
  await click('#rc-field');await wait('#plot-map:not([hidden])');
  await click('[data-sow="feed_barley"]');await click('#plot-grid button:nth-child(5)');
  assert.match(await label('#plot-submit'),/700/);await click('#plot-submit');assert.equal((await read()).revenue,paid-700);
  await restore(reserved);
  s=await skipUntil(t+8);
  assert.equal(s.stores.fertilizer,0);await click('#rc-take');s=await read();
  assert.equal(s.stores.fertilizer,.5);assert.equal(s.compost.source,'straw');assert.ok(!s.compost.hopper);
  await restore(reserved);s=await skipUntil(t+36);
  assert.equal(s.stores.fertilizer,2);assert.equal(s.revenue,paid);
  assert.equal(s.shiftLog.filter(e=>e.label.includes('1 份肥料已入库')).length,2);
  await shot('full');
  await restore(saved);
  for (const width of [960,390]){
    await page.setViewport({width,height:820});
    await shot('narrow'+width);
    assert.equal(await page.$eval('#shift',el=>el.scrollWidth-el.clientWidth),0);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS two fields, prepay, return, packing, double early, changeover, resow, full, reload');
}finally{await browser.close();}
