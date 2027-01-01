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
  const open=async()=>{await key('b');await wait('#protein[open]');};
  const exit=()=>key('Escape');
  await key('g');
  const sow=async(id,i)=>{await click('[data-sow="'+id+'"]');await click('#plot-grid button:nth-child('+i+')');await click('#plot-submit');};
  await sow('soy',5);await click('#plot-close');
  await key('k');await click('#ws-act');await click('[data-line="lastika-dry"]');await click('#ws-act');
  await exit();await enter();
  await run('next');await station('fields');await sow('lastika',6);await click('#plot-close');
  await enter();let s=await run();
  assert.equal(s.devices[0].job.recipe,'lastika-dry');
  await station('workshop');await click('[data-line="soy-press"]');await click('#ws-act');
  await exit();await enter();
  for(let i=0;i<6&&s.worldDay<72;i++)s=await run();
  assert.equal(s.worldDay,72);
  assert.equal(s.devices[0].next,'soy-press');
  assert.ok(s.warehouse.some(l=>l.crop==='ration'&&l.liters===20));
  await station('freight');await click('[data-book="voyage"]');await exit();
  await open();await pick('bsf');await go();await go();
  await issue();await pick('grub');await go();
  await rack(1);await pick('grub');await go();
  await page.mouse.move(20,20);await cap('pair15');
  await exit();await enter();
  for(let i=0;i<10;i++){
    s=await run();
    if(s.worldDay>143.99999)break;
    if(s.tanks[1].species==='grub'&&s.worldDay>=s.tanks[1].startedAt+65-1e-8){
      await station('protein');await rack(1);await cap('timely15');await go();await exit();await enter();
    }
  }
  await cap('sent15');
  assert.equal(s.freight.last.sent,true);
  assert.equal(s.freight.last.cycle,1);
  assert.equal(s.tanks[0].startedAt,85);
  assert.equal(s.tanks[1].species,null);
  assert.equal(s.stores.frass,1);
  assert.equal(s.revenue,1020980);
  assert.equal(s.shiftLog.filter(e=>e.label.includes('领豆粕')).length,2);
  assert.deepEqual(errors,[]);
  console.log('PASS two fields → dry and press → meal for two slots → one before sailing → 30,200');
}finally {await browser.close();}
