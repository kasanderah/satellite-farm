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
  const cell='#plot-grid button:nth-child(5)';
  await click(cell);
  await click('#plot-submit');
  const initial=await read();
  assert.equal(initial.stores.seed+initial.stores.fertilizer,0);
  await advance(35);
  await click('#plot-close');
  await click('[data-mode="store"]');
  await click('#mill-build');
  await advance(4);
  await wait('[data-process="lastika-mill"]:enabled');
  await click('[data-process="lastika-mill"]');
  await advance(3);
  await wait('#loop-transfer:enabled');
  assert.equal((await read()).stores.peel,4);
  await page.$eval('#loop-transfer',e=>e.scrollIntoView({block:'nearest'}));
  if(process.env.CAPTURE) await new Promise(r=>setTimeout(r,3000));
  await cap('peel7');
  await click('#loop-transfer');
  const fed=await read();
  assert.equal(fed.stores.peel,0);
  assert.equal(fed.stores.feed,1.4);
  await advance(66);
  await wait('#loop-transfer:enabled');
  await click('#loop-transfer');
  await wait('#loop-plot');
  const fresh=await read();
  assert.equal(fresh.stores.frass,1);
  assert.ok(fresh.warehouse.some(l=>l.crop==='grub'));
  await click('#loop-plot');
  await wait('#plot-map:not([hidden])');
  await click('#plot-row');
  await click('#plot-forecast');
  await settle();
  assert.match(await label('#fc-start'),/10,350/);
  assert.match(await label('#fc-saving'),/450/);
  await page.waitForFunction(()=>document.querySelector('#fc-compare').textContent.includes('6 组对比'));
  const fits = () => page.evaluate(()=>{
    const f=document.querySelector('#forecast');
    return {width:f.scrollWidth-f.clientWidth,height:f.scrollHeight-f.clientHeight};
  });
  assert.deepEqual(await fits(),{width:0,height:0});
  await cap('inputs7');
  await page.setViewport({width:1024,height:700});
  assert.deepEqual(await fits(),{width:0,height:0});
  await cap('small7');
  await page.setViewport({width:1280,height:800});
  await click('#fc-recycle');
  await settle();
  assert.match(await label('#fc-start'),/10,800/);
  await click('#fc-hire');
  await settle();
  assert.match(await label('#fc-start'),/17,200/);
  await click('#fc-recycle');
  await settle();
  assert.match(await label('#fc-start'),/16,750/);
  assert.deepEqual(await read(),fresh);
  await page.keyboard.press('Escape');
  await wait('#forecast:not([open])');
  await click('#plot-clear');
  await click(cell);
  await click('#plot-forecast');
  await page.$eval('.fc-rail input',e=>{
    e.value=8;
    e.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await settle();
  assert.match(await label('#fc-start'),/2,250/);
  await click('#fc-start');
  const paid=await read();
  assert.equal(paid.revenue,fresh.revenue-2250);
  assert.equal(paid.stores.frass,0);
  await page.reload(); await ready();
  await click('#plot-toggle');
  await click(cell);
  await wait('#plot-drop:not([hidden])');
  assert.match(await label('#plot-drop'),/退料.*2,250/);
  await click('#plot-drop');
  const back=await read();
  assert.equal(back.revenue,fresh.revenue);
  assert.deepEqual(back.stores,fresh.stores);
  await click(cell);
  await click('#plot-submit');
  await advance(35);
  await click('[data-layer-key="yield"]');
  await click(cell);
  assert.match(await label('#plot-note'),/补购 2,250.*虫粪沙 1/);
  assert.equal((await read()).stores.frass,0);
  // 用隔离测试档检查余额不足时仍可推演，不允许提交。
  await page.evaluate(()=>{ __farm.economy.revenue=100; });
  await click('[data-layer-key="work"]');
  await click(cell);
  await wait('#plot-submit:disabled');
  assert.match(await label('#plot-submit'),/还差 2,600/);
  await click('#plot-forecast');
  await page.waitForFunction(()=>document.querySelector('#fc-yield').textContent.includes('L'));
  assert.match(await label('#fc-start'),/还差 2,600/);
  assert.ok(await page.$('#fc-start:disabled'));
  assert.ok(await page.$('#fc-hire:disabled'));
  await page.keyboard.press('Escape');
  assert.equal((await read()).revenue,100);
  assert.deepEqual(errors,[]);
  console.log('PASS warehouse → recycle → reserve → reload → refund → next harvest', fresh.revenue,paid.revenue,back.revenue);
} finally {
  await browser.close();
}
