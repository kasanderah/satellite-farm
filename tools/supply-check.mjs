import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const browser = await puppeteer.launch({headless:true,
  executablePath:process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader','--disable-background-networking']});
try {
  let page = await browser.newPage();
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
  const store='[data-mode="store"]';
  await page.goto(process.argv[2] || pathToFileURL(process.cwd()+'/index.html').href);
  await ready();
  await click('#plot-toggle');
  await click('[data-speed="480"]');
  await click('#plot-pause');
  await click('#plot-row');
  await click('[data-sow="tuber"]');
  await cap('plot5');
  await click('#plot-forecast');
  await click('#fc-best');
  await wait('#fc-start:enabled');
  assert.match(await page.$eval('#fc-count',e=>e.textContent),/短季薯/);
  assert.equal(await page.$eval('#fc-yield',e=>e.textContent),'320 L');
  assert.equal(await page.$eval('[data-gap="15"]',e=>e.getAttribute('aria-pressed')),'true');
  await cap('forecast5');
  await click('#fc-start');
  const plan=await read();
  assert.equal(plan.season.fields.filter(f=>f.defer?.cropId==='tuber').length,3);
  await advance(8);
  await page.reload();
  await ready();
  const growing=await read();
  assert.equal(growing.season.fields.filter(f=>f.plant?.cropId==='tuber').length,1);
  await cap('tuber5');
  await advance(6);
  const before=await read();
  assert.equal(before.warehouse.length,1);
  assert.equal(before.warehouse[0].crop,'tuber');
  assert.equal(before.warehouse[0].listPrice,8000);
  await wait('#season-stock:not([hidden])');
  await click('#season-stock');
  await wait('#supply-send:enabled');
  assert.equal(await page.$eval('[data-stack="tuber|L"]',e=>e.classList.contains('on')),true);
  await cap('supply5');
  await click('#supply-send');
  const sold=await read();
  assert.equal(sold.revenue-before.revenue,14190);
  assert.equal(sold.warehouse.length,0);
  await page.reload();
  await ready();
  await click(store);
  await wait('#supply-send:disabled');
  assert.equal((await read()).suppliedCycle,0);
  await advance(16);
  await wait('#supply-send:enabled');
  await click('#supply-send');
  assert.equal((await read()).suppliedCycle,1);
  await advance(34);
  const done=await read();
  assert.equal(done.warehouse.length,2);
  assert.equal(done.season.fields.filter(f=>f.lastSeason?.crop==='tuber' && f.lastSeason.liters===f.lastSeason.estimate).length,4);
  await page.setViewport({width:1024,height:700});
  await cap('supply5-small');
  // 独立的临时浏览器环境，不沿用上一轮的机队和存档。
  const ctx=await browser.createBrowserContext();
  page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1280,height:800});
  await page.goto(process.argv[2] || pathToFileURL(process.cwd()+'/index.html').href);
  await ready();
  await page.evaluate(()=>__farm.setPaused(true));
  await click('#plot-toggle');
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
  const live=await read();
  assert.equal(await page.$eval('#fc-yield',e=>e.textContent),'0 L');
  await wait('#fc-avoid:enabled:not([hidden])');
  await click('#fc-avoid');
  await wait('#fc-start:enabled');
  assert.match(await page.$eval('#fc-status',e=>e.textContent),/顺延 1 日/);
  assert.equal(await page.$eval('.fc-rail input',e=>e.value),'13');
  assert.equal(await page.$eval('#fc-yield',e=>e.textContent),'80 L');
  assert.deepEqual(await read(),live);
  await cap('avoid5');
  await click('#fc-start');
  assert.deepEqual((await read()).season.fields.filter(f=>f.defer).map(f=>f.defer.seconds).sort((a,b)=>a-b),[720,9360]);
  await advance(36);
  assert.deepEqual((await read()).warehouse.map(l=>l.crop).sort(),['lastika','tuber']);
  assert.deepEqual(errors,[]);
  console.log('PASS',done.revenue,done.warehouse.length);
} finally { await browser.close(); }
