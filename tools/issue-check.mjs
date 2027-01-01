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
  const go=()=>click('#pb-go'), rack=i=>click('[data-rack="'+i+'"]');
  const pick=id=>click('[data-species="'+id+'"]');
  const issue=()=>click('#pb-issues');
  const material=id=>click('[data-source="'+id+'"]');
  const open=async()=>{await key('b');await wait('#protein[open]');};
  const exit=()=>key('Escape');
  await click('#plot-toggle');await click('[data-sow="soy"]');
  await click('#plot-grid button:nth-child(5)');await click('#plot-submit');await click('#plot-close');
  await key('k');await click('[data-line="soy-press"]');await click('#ws-act');await click('#ws-act');
  await exit();await enter();
  assert.equal((await run()).worldDay,72);
  await station('protein');await pick('bsf');await go();await go();
  await issue();await pick('grub');await go();
  assert.match(await label('#pb-outlook'),/150 日收.*赶不上第 144 日船期/);
  await rack(1);await pick('bsf');await go();
  await rack(2);await pick('grub');await go();
  await page.mouse.move(85,70);await cap('pipe15');
  await page.setViewport({width:1024,height:660});await cap('small15');
  await page.setViewport({width:1280,height:800});
  assert.equal((await read()).tanks.filter(t=>t.request).length,3);
  await go();await rack(1);await go();
  const booked=await read();
  assert.equal(booked.tanks.filter(t=>t.request).length,1);
  assert.equal(booked.stores.feed,1);
  assert.equal(booked.tanks[0].request.source,'meal');
  await exit();await key('k');await click('[data-line="soy-press"]');
  assert.match(await label('#ws-due'),/1 张领料单/);
  await cap('mill15');
  await page.reload();await ready();
  assert.deepEqual((await read()).tanks,booked.tanks);
  await enter();await run();const oil=await run();
  assert.equal(oil.warehouse.find(l=>l.crop==='soy-meal').liters,2);
  await station('protein');await issue();await cap('reserve15');
  assert.match(await label('#pb-extra'),/1 份.*500/);await click('#pb-extra');
  const sale=await read();
  assert.equal(sale.revenue,oil.revenue+500);
  assert.equal(sale.warehouse.find(l=>l.crop==='soy-meal').liters,1);
  assert.ok(await page.$('#pb-extra[hidden]'));
  await exit();await enter();const result=await run();
  assert.equal(result.worldDay,85);
  assert.equal(result.tanks[0].species,'grub');
  assert.equal(result.tanks[0].startedAt,85);
  assert.equal(result.tanks[0].request,undefined);
  assert.equal(result.duty.slot,null);
  assert.equal(result.revenue,sale.revenue-160);
  assert.equal(result.stores.feed,1);
  assert.ok(!result.warehouse.some(x=>x.crop==='soy-meal'));
  assert.equal(result.warehouse.filter(x=>x.crop==='bsf').length,1);
  assert.equal(result.shiftLog.filter(x=>x.label.includes('已代收')).length,1);
  assert.match(await label('#sh-notice'),/领豆粕/);
  await cap('receipt15');
  await page.reload();await ready();
  assert.deepEqual((await read()).tanks,result.tanks);
  assert.equal((await read()).revenue,result.revenue);
  await open();await rack(1);await issue();await pick('bsf');await go();
  await rack(2);await material('feed');await pick('bsf');await go();
  const submitted=await read();
  assert.equal(submitted.tanks[1].request.source,'meal');
  assert.equal(submitted.tanks[2].species,'bsf');
  assert.equal(submitted.stores.feed,0);
  assert.deepEqual(errors,[]);
  console.log('PASS order → cancel → reserve → partial sale → arm handoff → reload → separate feed');
}finally {await browser.close();}
