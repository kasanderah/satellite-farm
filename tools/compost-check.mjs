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

  const shot=async name=>{await page.mouse.move(6,6);await cap(name+'19');};
  const restore=async s=>{
    await page.goto(new URL('flow.html',url).href);
    await page.evaluate((key,save)=>localStorage.setItem(key,JSON.stringify(save)),SAVE_KEY,s);
    await page.goto(url);await ready();await enter();await click('#sh-reclaim');
  };
  const tab=async()=>{await click('#sh-reclaim');await wait('#sh-bin:not([hidden])');};
  const again=async()=>{await page.reload();await ready();await enter();await tab();};
  await key('g');await click('[data-sow="lastika"]');await click('#plot-grid button:nth-child(5)');
  await click('#plot-submit');await click('#plot-close');
  await key('k');await wait('#workshop[open]');await click('[data-line="lastika-mill"]');
  await click('#ws-act');await click('#ws-act');await shot('mill');
  await key('Escape');await enter();await tab();await shot('empty');
  let s;
  for(let i=0;i<3;i++){s=await run();if(s.stores.peel===4)break;}
  assert.equal(s.stores.peel,4);assert.equal(s.stores.fertilizer,0);
  await shot('ready');
  await click('#rc-start');const load=await read();
  assert.equal(load.stores.peel,0);assert.equal(load.revenue,s.revenue-120);
  await shot('charge');
  await again();assert.deepEqual((await read()).compost,load.compost);
  await click('#sh-truck');await wait('#sh-haul:not([hidden])');await click('#sh-home');
  await wait('#sh-stations:not([hidden])');await tab();
  const fork=await run();
  assert.ok(Math.abs(fork.worldDay-load.worldDay-8)<1e-6);
  assert.match(await label('#rc-state'),/还需 10 日入库/);
  await shot('choice');
  await page.setViewport({width:1024,height:700});await shot('small');
  await page.setViewport({width:1280,height:800});
  await click('#rc-take');const half=await read();
  assert.equal(half.stores.fertilizer,.5);assert.equal(half.compost.start,null);
  await shot('taken');
  const quote=async(q,name)=>{
    await click('#rc-field');await wait('#plot-map:not([hidden])');
    await click('[data-sow="tuber"]');await click('#plot-grid button:nth-child(6)');
    console.log('quote',await label('#plot-submit'));
    assert.ok((await label('#plot-submit')).includes(q));await shot(name);
  };
  await quote('2,250','half');await click('#plot-close');
  await restore(fork);
  const full=await run();assert.ok(Math.abs(full.worldDay-load.worldDay-18)<1e-6);
  assert.equal(full.stores.fertilizer,1);assert.equal(full.compost.start,null);
  await again();const end=await read();
  assert.deepEqual(end.compost,full.compost);assert.equal(end.stores.fertilizer,1);
  assert.equal(end.shiftLog.filter(e=>e.label.includes('肥料已入库')).length,1);await shot('complete');
  await quote('1,800','whole');await click('#plot-forecast');
  await page.$eval('.fc-rail input',e=>{e.value=8;e.dispatchEvent(new Event('input',{bubbles:true}));});
  await wait('#fc-start:enabled');
  assert.match(await label('#fc-start'),/1,800/);
  await shot('plan');
  await click('#fc-start');await wait('#forecast:not([open])');
  const paid=await read();assert.equal(paid.revenue,full.revenue-1800);assert.equal(paid.stores.fertilizer,0);
  await page.reload();await ready();await key('g');await click('#plot-grid button:nth-child(6)');
  await wait('#plot-drop:not([hidden])');await shot('refund');await click('#plot-drop');
  const back=await read();assert.deepEqual(back.stores,full.stores);assert.equal(back.revenue,full.revenue);
  assert.deepEqual(errors,[]);console.log('PASS flour → peel → early/full → seed bill → reload → refund');
}finally{await browser.close();}
