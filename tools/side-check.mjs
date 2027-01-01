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
  const waitDone=()=>page.waitForFunction(()=>document.querySelector('#se-play').hidden,{timeout:60000});
  const progress=()=>page.$eval('#se-gauge',el=>el.value);
  const still=async name=>{await page.mouse.move(10,20);await cap(name);};
  await key('g');await click('[data-sow="tuber"]');
  await click('#plot-grid button:nth-child(5)');await click('#plot-grid button:nth-child(6)');
  await click('#plot-submit');await click('#plot-close');await enter();await click('#sh-truck');
  await click('[data-haul="tuber"]');await click('#ht-assign');await still('pick18');
  await click('#ht-site');await show();await still('wide18');
  const initial=await read();
  console.log('arrive',initial.worldDay,initial.haul.bins.map(l=>l.liters));
  assert.equal(initial.haul.bins.length,1);
  assert.equal(initial.warehouse.length,0);
  await click('#se-play');
  await page.waitForFunction(()=>document.querySelector('#se-gauge').value>=.36,{timeout:48000});
  await key('p');
  const half=await read();
  console.log('part',half.worldDay,await progress());
  assert.ok(await progress()>.3 && await progress()<.99);
  await still('mid18');
  await key('2');await still('top18');await key('3');await still('cab18');
  await new Promise(r=>setTimeout(r,220));
  assert.equal((await read()).worldDay,half.worldDay);
  await page.reload();await ready();
  assert.equal((await read()).worldDay,half.worldDay);
  await enter();await click('#sh-truck');await click('#ht-site');await show();
  await click('#se-play');await waitDone();await still('full18');
  const first=await read();
  assert.ok(Math.abs(first.worldDay-initial.worldDay-.25)<1e-7);
  assert.equal(first.haul.bins.length,1);
  assert.ok(first.paused);
  await click('#se-wait');
  await page.waitForFunction(()=>document.querySelector('#side-eye').open && document.querySelector('#se-title').textContent.includes('02 号厢'),{timeout:45000});
  await click('#se-play');await page.waitForFunction(()=>document.querySelector('#se-gauge').value>=.46,{timeout:48000});
  await click('#se-play');await still('second18');await key('2');await still('two18');
  await click('#se-play');await waitDone();
  const second=await read();
  assert.equal(second.haul.bins.length,2);
  assert.equal(second.warehouse.length,0);
  console.log('finish',second.worldDay,second.shiftLog.map(l=>l.label));
  assert.equal(second.shiftLog.filter(e=>e.label.includes('停车侧卸')).length,2);
  assert.equal(second.shiftLog.filter(e=>e.label.includes('待发')).length,2);
  await key('Escape');await wait('#shift[open]');await click('#ht-hub');
  const end=await run();
  assert.equal(end.revenue-initial.revenue,16800);
  assert.deepEqual(errors,[]);
  console.log('PASS arrive → inspect → pause → reload → second load → hub sale');
}finally{await browser.close();}
