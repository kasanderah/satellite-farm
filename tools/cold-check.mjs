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
  const show=()=>wait('#side-eye[open]');
  const still=async name=>{await page.mouse.move(10,20);await cap(name+'23');};
  const first='#ht-cold [data-cold="0"]',second='#ht-cold [data-cold="1"]';
  const fitted='#se-cold [data-cold="1"]';
  const stock=async()=>{await click('#sh-home');await station('warehouse');await wait('#fs-send:enabled');};
  await key('g');await click('[data-sow="cabbage"]');
  await click('#plot-grid button:nth-child(5)');await click('#plot-grid button:nth-child(6)');
  await still('farm');
  await click('#plot-submit');await click('#plot-close');await enter();await click('#sh-truck');
  await click('[data-haul="cabbage"]');await click('#ht-assign');await still('stand');
  const one=await run();assert.equal(one.haul.bins.length,1);
  await still('one');
  const pair=await run();assert.equal(pair.haul.bins.length,2);
  console.log('offer',await label('#ht-cold'),pair.haul.bins.map(l=>l.t));
  await still('pair');
  assert.match(await label(first),/少收 1,800/);assert.match(await label(second),/多收 5,400/);
  await click(first);assert.equal((await read()).revenue,pair.revenue);
  await click('#ht-site');await show();await still('open');
  await click(fitted);await still('select');
  assert.equal((await read()).revenue,pair.revenue);
  await click(fitted);await new Promise(r=>setTimeout(r,1650));await still('fan');
  const paid=await read();
  assert.equal(paid.haul.bins[1].coldAt,pair.worldDay);
  assert.equal(paid.revenue,pair.revenue-1800);
  assert.ok(!paid.haul.bins[0].coldAt);
  assert.ok(!paid.warehouse.length);
  await key('1');await still('cover');
  await key('Escape');await wait('#shift[open]');await still('tag');
  await page.reload();await ready();await enter();
  assert.deepEqual((await read()).haul,paid.haul);
  await click('#ht-store');
  const arrival=await run();
  assert.equal(arrival.warehouse.length,2);
  assert.equal(arrival.warehouse[1].coldAt,pair.worldDay);
  assert.equal(arrival.warehouse[1].t,pair.haul.bins[1].t);
  await stock();await still('arrive');await click('#fs-send');await still('selling');
  assert.equal((await read()).fresh.run.id,pair.haul.bins[0].id);
  await enter();
  let s=await run();
  if(!s.fresh.last){assert.equal(s.worldDay,72);s=await run();}
  assert.equal(s.revenue,paid.revenue+18000);
  await stock();await still('next');assert.match(await label('#fs-state'),/冷链甘蓝/);
  await click('#fs-send');
  assert.equal((await read()).fresh.run.coldAt,pair.worldDay);
  await page.reload();await ready();await enter();
  s=await run();
  assert.equal(s.revenue,pair.revenue+34200);
  assert.equal(s.warehouse.length,0);
  assert.equal(s.fresh.last.harvest,pair.haul.bins[1].t);
  await still('double');
  await page.reload();await ready();
  assert.equal((await read()).revenue,s.revenue);
  assert.deepEqual(errors,[]);
  console.log('PASS two lots, charge once, cold fraction survives deliveries and save, both consignments paid',s.revenue);
}finally{await browser.close();}
