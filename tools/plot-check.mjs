import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const browser = await puppeteer.launch({ headless: true,
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--enable-unsafe-swiftshader', '--disable-background-networking'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  await page.setViewport({width: 1280, height: 800});
  const ready = () => page.waitForFunction(() => window.__ready && window.__stats, {timeout: 60000});
  const click = selector => page.click(selector);
  const advance = sec => page.evaluate(seconds => {
    __farm.setPaused(false);
    __farm.advance(seconds / 120, 120);
    __farm.setPaused(true);
  }, sec);
  const wait = () => new Promise(resolve => setTimeout(resolve, 650));
  const cap = async file => {
    await wait();
    if (process.env.CAPTURE) await page.screenshot({path: '../' + file + '.jpg',quality: 90});
  };
  const snap = () => page.evaluate(() => __farm.snapshot());
  const expected = () => page.evaluate(() => document.querySelector('#plot-result').textContent);
  await page.goto(process.argv[2] || pathToFileURL(process.cwd() + '/index.html').href);
  await ready();
  await click('#plot-toggle');
  await click('[data-speed="480"]');
  assert.equal((await snap()).timeScale, 480);
  await click('[data-speed="1"]');
  await click('#plot-row');
  await click('#plot-gap');
  assert.match(await page.$eval('#plot-submit', b => b.textContent), /4.*8,100$/);
  await click('#plot-submit');
  await advance(4000);
  await cap('plot-defer');
  const planned = await snap();
  assert.equal(planned.season.fields.filter(u => u.defer).length, 3);
  await page.reload(); await ready();
  assert.deepEqual((await snap()).season, planned.season);
  await page.keyboard.press('g');
  await click('#plot-grid button:nth-child(8)');
  await click('#plot-drop');
  assert.equal((await snap()).season.fields.filter(u => u.defer).length, 2);
  await click('[data-layer-key="water"]');
  await cap('plot-water');
  await click('[data-layer-key="work"]');
  await advance(38000);
  await click('[data-layer-key="yield"]');
  await cap('plot-result');
  console.log('spaced',await expected());
  assert.equal((await snap()).warehouse.length,3);
  await page.keyboard.press('Escape');
  await page.setViewport({width: 1024, height: 700});
  await click('#plot-toggle');
  await click('[data-layer-key="work"]');
  await click('#plot-grid button:nth-child(1)');
  await click('#plot-grid button:nth-child(2)');
  await click('#plot-now');
  await click('#plot-submit');
  await page.evaluate(() => __farm.setLockDay(true));
  await advance(8000);
  await cap('plot-active');
  await advance(13500);
  await wait();
  console.log('parallel',await expected());
  assert.equal((await snap()).warehouse.length,5);
  assert.deepEqual(errors,[]);
  console.log('PASS');
} finally { await browser.close(); }
