// 在独立临时浏览器里验证真正的页面与存档，默认从打包结果打开。
import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--enable-unsafe-swiftshader', '--disable-background-networking'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  const url = process.argv[2] || pathToFileURL(process.cwd() + '/index.html').href + '?nopost';
  const ready = () => page.waitForFunction(() => window.__ready && window.__stats, {timeout: 60000});
  await page.goto(url);
  await ready();
  const read = () => page.evaluate(() => {
    const f = window.__farm, s = f.snapshot();
    const unit = s.season.fields.find(u => u.id === f.selected.i + ':' + f.selected.j);
    return [unit.ground, unit.plant?.stageId, unit.plant?.grow, unit.soil.moisture,
      s.season.orders.map(o => [o.jobId, o.phase, o.progress]), unit.nextCrop, s.warehouse.length, s.revenue, s.paused];
  });
  const checkpoint = async () => {
    const before = await read();
    console.log('before reload', JSON.stringify(before));
    await page.reload();
    await ready();
    assert.deepEqual(await read(), before);
    assert.equal(await page.$eval('#save-state', e => e.classList.contains('warn')), false);
  };
  const advance = seconds => page.evaluate(sec => {
    __farm.setPaused(false);
    __farm.advance(sec / 120, 120);
    __farm.setPaused(true);
  }, seconds);
  if (process.env.CAPTURE) await page.screenshot({path: '../opening.jpg'});
  await page.click('#season-run');
  await page.evaluate(() => __farm.setPaused(true));
  await advance(50);
  assert.equal((await read())[5], 'lastika');
  await checkpoint();
  await advance(4100);
  console.log('growth', await read());
  if (process.env.CAPTURE) await page.screenshot({path: '../growing.jpg'});
  await page.waitForSelector('[data-act="irrigate"]:enabled',{timeout: 8000});
  await page.click('[data-act="irrigate"]');
  await advance(70);
  assert.equal((await read())[4][0][0], 'irrigate');
  await checkpoint();
  const dry = (await read())[3];
  await advance(2200);
  assert.ok((await read())[3] > dry + 6);
  await checkpoint();
  await advance(7600);
  assert.equal((await read())[6], 1);
  await checkpoint();
  await advance(3500);
  console.log('harvest', await read());
  assert.equal((await read())[6], 1);
  await checkpoint();
  await page.click('#season-stock');
  await page.click('#sell');
  const sale = await read();
  console.log('after sale', sale);
  assert.equal(sale[6], 0);
  assert.ok(sale[7] > 1000000);
  await checkpoint();
  await page.click('#season-run');
  await advance(1000);
  assert.ok((await read())[1]);
  assert.equal((await read())[6], 0);
  assert.deepEqual(errors, []);
  console.log('PASS');
} finally { await browser.close(); }
