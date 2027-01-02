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

  const shot=async name=>{await page.mouse.move(6,6);await cap(name+'20');};
  const open=async()=>{await key('i');await wait('#picking[open]');};
  const close=async()=>{await key('Escape');await wait('#picking:not([open])');};
  const restore=async s=>{
    await page.goto(new URL('flow.html',url).href);
    await page.evaluate((key,save)=>localStorage.setItem(key,JSON.stringify(save)),SAVE_KEY,s);
    await page.goto(url);await ready();
  };
  const sort=k=>click('[data-sort="'+k+'"]');
  const sow=async crop=>{
    await key('g');await click('[data-sow="'+crop+'"]');
    for(const i of [5,6])await click('#plot-grid button:nth-child('+i+')');
    await click('#plot-submit');await click('#plot-close');await enter();
    for(let i=0;i<4;i++){const s=await run();if(s.warehouse.length===2)break;}
  };
  await open();await wait('#pk-empty:not([hidden])');await close();
  const blank=await read();await sow('tuber');
  const fork=await read();
  console.log(fork.warehouse.map(l=>[l.id,l.liters,l.quality,l.listPrice,l.i,l.j]));
  assert.equal(fork.warehouse.length,2);await station('warehouse');await shot('store');
  await click('#pk-open');await wait('#picking[open]');await shot('first');
  const exact=async val=>page.$eval('#pk-exact',(el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));},val);
  await exact('160.5');assert.ok(await page.$('#pk-sell:disabled'));
  await exact('45.5');assert.match(await label('#pk-keep'),/45\.5/);
  assert.ok(await page.$eval('#pk-supply',e=>e.hidden));
  await shot('typed');await click('#pk-goal');
  await sort('low');await shot('low');
  const low=await label('#pk-supply');console.log('low',low,await label('#pk-result'));
  await sort('high');await shot('high');
  const high=await label('#pk-supply');console.log('high',high,await label('#pk-result'));
  assert.notEqual(high,low);
  await page.setViewport({width:1024,height:700});await shot('small');
  await page.setViewport({width:1280,height:800});
  await click('#pk-lots button:nth-child(2)');await shot('chosen');assert.equal(await label('#pk-supply'),low);
  await click('#pk-supply');assert.match(await label('#pk-supply'),/确认/);
  await click('#pk-cancel');
  assert.deepEqual((await read()).warehouse,fork.warehouse);
  assert.equal((await read()).worldDay,fork.worldDay);
  await sort('high');
  await click('#pk-supply');await shot('sign');await click('#pk-supply');await shot('paid');
  const good=await read(),best=Math.max(...fork.warehouse.map(l=>l.quality));
  assert.equal(good.warehouse.length,1);
  assert.equal(good.revenue-fork.revenue,12000+Math.round(3000*(best-1)));
  assert.ok(await page.$eval('#pk-supply',e=>e.hidden));
  await key('i');await wait('#picking:not([open])');
  await page.reload();await ready();assert.deepEqual((await read()).warehouse,good.warehouse);
  // 同一存档按整格的 50% 先卖，再交补给，比较实际加价而非只信预览。
  await restore(fork);await enter();await station('warehouse');
  await page.$eval('#sell-pct',el=>{el.value=50;el.dispatchEvent(new Event('input'));});
  await shot('percent');await click('#sell');await shot('mix');
  await click('#supply-send');const mixed=await read();await shot('mixedPaid');
  assert.equal(mixed.revenue-fork.revenue,20690);
  await restore(fork);await open();await sort('high');
  assert.match(await label('#pk-result'),/多 690/);
  await click('#pk-sell');await shot('sell');await click('#pk-sell');
  const sold=await read();assert.equal(sold.warehouse.length,1);assert.equal(sold.warehouse[0].quality,best);
  assert.equal(sold.revenue-fork.revenue,8000);
  await click('#pk-supply');await click('#pk-supply');await shot('done');
  const both=await read();assert.equal(both.warehouse.length,0);assert.equal(both.revenue,good.revenue+8000);assert.equal(both.revenue-mixed.revenue,690);
  await restore(blank);await sow('lastika');
  const f=await read();console.log('flour',f.warehouse.map(l=>[l.id,l.liters,l.quality,l.listPrice]));
  await key('Escape');await open();await sort('high');await shot('dry');
  await click('#pk-sell');await click('#pk-sell');
  const grain=await read();assert.ok(Math.abs(grain.warehouse.reduce((t,l)=>t+l.liters,0)-100)<1e-6);
  assert.ok(Math.abs(grain.revenue+grain.warehouse.reduce((t,l)=>t+l.listPrice,0)-f.revenue-f.warehouse.reduce((t,l)=>t+l.listPrice,0))<1e-6);
  await shot('kept');await close();await key('k');await click('[data-line="lastika-dry"]');await click('#ws-act');await click('#ws-act');
  await key('Escape');await enter();let end=await run();
  if(!end.warehouse.some(l=>l.crop==='ration'))end=await run();
  assert.ok(end.warehouse.some(l=>l.crop==='ration'));console.log('ration',end.warehouse.map(l=>[l.crop,l.listPrice]));
  await shot('goods');assert.deepEqual(errors,[]);console.log('PASS direct picking, cancellation, sale, reload, quality fulfilment, retain 100 L and freeze-dry');
}finally{await browser.close();}
