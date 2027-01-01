import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const browser = await puppeteer.launch({ headless: true,
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--enable-unsafe-swiftshader','--disable-background-networking'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  await page.setViewport({width:1280,height:800});
  const ready = () => page.waitForFunction(() => window.__ready && window.__stats, {timeout:60000});
  const click = selector => page.click(selector);
  const wait = selector => page.waitForSelector(selector, {timeout:10000});
  const capture = async name => {
    if (process.env.CAPTURE) await page.screenshot({path: '../' + name + '.jpg',quality:93});
  };
  const advance = days => page.evaluate(d => {
    __farm.setPaused(false);
    __farm.advance(d * 1.5,480);
    __farm.setPaused(true);
  },days);
  const snapshot = () => page.evaluate(() => __farm.snapshot());
  const store = '[data-mode="store"]';
  const powder = '[data-process="lastika-mill"]', ration = '[data-process="lastika-dry"]';
  await page.goto(process.argv[2] || pathToFileURL(process.cwd()+'/index.html').href);
  await ready();
  await click('#plot-toggle');
  await click('#plot-pause');
  await click('#plot-row');
  await click('#plot-forecast');
  await click('#fc-efficient');
  await wait('#fc-start:enabled');
  await click('#fc-start');
  await advance(42);
  const fresh = await snapshot();
  assert.equal(fresh.warehouse.reduce((sum,lot)=>sum+lot.liters,0),453);
  await click('#plot-close');
  await click(store);
  await click('#mill-build');
  await wait('#mill-panel[data-state=build]');
  assert.equal((await snapshot()).revenue,fresh.revenue-6000);
  await advance(3);
  await wait(powder+':enabled');
  await capture('mill4');
  await click(powder);
  await advance(1);
  const halfway = await snapshot();
  assert.equal(halfway.warehouse.reduce((sum,lot)=>sum+lot.liters,0),353);
  assert.equal(halfway.revenue,fresh.revenue-6400);
  await page.reload(); await ready();
  assert.deepEqual((await snapshot()).devices,halfway.devices);
  await click(store);
  await advance(1);
  await wait(ration+':enabled');
  const flour = await snapshot();
  assert.equal(flour.stores.peel,4);
  assert.equal(flour.warehouse.find(l=>l.crop==='lastika-flour').listPrice,14200);
  await click(ration);
  await advance(2);
  await wait('#mill-panel[data-state=job]');
  await capture('mill4-job');
  await advance(3);
  await wait('[data-stack="ration|盒"]');
  await click('[data-stack="ration|盒"]');
  const product = await snapshot();
  assert.equal(product.warehouse.filter(l=>l.crop==='ration').length,1);
  assert.equal(product.warehouse.filter(l=>l.crop==='lastika').reduce((s,l)=>s+l.liters,0),253);
  assert.equal(product.stores.peel,4);
  await capture('mill4-products');
  await click('#sell');
  const sold = await snapshot();
  assert.ok(!sold.warehouse.some(l=>l.crop==='ration'));
  assert.equal(sold.revenue,product.revenue+product.warehouse.find(l=>l.crop==='ration').listPrice);
  assert.deepEqual(errors,[]);
  console.log('PASS',sold.revenue,sold.stores.peel);
} finally { await browser.close(); }
