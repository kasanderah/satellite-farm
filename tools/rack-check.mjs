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

  const shot=async name=>{await page.mouse.move(6,6);await cap(name+'21');};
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
  await enter();await shot('desk');
  await station('rack');await wait('#rack[open]');
  await shot('preview');
  await click('#lr-build');await click('#lr-sow0');await click('#lr-sow1');
  const both=await read();assert.equal(both.revenue,cash-9800);
  await shot('split');
  assert.match(await label('#lr-estimate'),/1 \/ 2.*3,600/);
  await click('[data-power="upper"]');
  assert.match(await label('#lr-estimate'),/2 \/ 2.*7,200/);
  isDay(await advance('grow'),3);
  await shot('third');
  const six=await advance('grow');isDay(six,6);
  await shot('growth');
  await click('#lr-top');await shot('upper');
  await click('#lr-bottom');await shot('lower');await click('#lr-reset');
  await page.mouse.move(351,338);await page.mouse.down();await page.mouse.move(477,353,{steps:5});await page.mouse.up();
  await shot('angle');await click('#lr-reset');
  await close();await page.reload();await ready();await open();
  assert.deepEqual((await read()).rack,six.rack);
  const one=await advance();isDay(one,9);
  assert.equal(one.warehouse[0].tray,0);
  await shot('first');
  await click('#lr-consign');
  assert.equal((await read()).fresh.run.pay,6300);
  await shot('listed');
  const two=await advance();isDay(two,18);
  assert.equal(two.warehouse.length,1);
  assert.equal(two.warehouse[0].tray,1);
  assert.ok(await page.$('#lr-consign:disabled'));
  await shot('wait');
  const paid=await advance();isDay(paid,21);assert.equal(paid.revenue,cash-3500);
  await shot('second');await click('#lr-consign');
  const paid2=await advance();isDay(paid2,33);assert.equal(paid2.revenue,cash+2800);
  await shot('paid');await close();
  await restore(both);
  await enter();const same=await run();isDay(same,18);
  assert.deepEqual(same.warehouse.map(t=>t.tray),[0,1]);
  await shot('same');
  await station('warehouse');await wait('#fs-send:enabled');await click('#fs-send');
  await enter();const end=await run();isDay(end,30);
  await station('warehouse');await wait('#fs-direct');await shot('expired');
  await click('#fs-direct');
  const done=await read();
  assert.equal(done.revenue,cash-800);
  assert.equal(done.warehouse.length,0);
  assert.deepEqual(errors,[]);
  console.log('PASS two trays, power routing, reload, shelf rotation, 3600 difference');
} finally {await browser.close();}
