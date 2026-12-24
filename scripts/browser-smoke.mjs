// First-clone smoke: real game inputs, no inspect flags or QA hooks.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

process.env.VITE_SWIM_VISION = 'true';
process.env.VITE_SWIM_AP1_LAB = 'true';
process.env.VITE_SWIM_AP1_LANE_CHANGE = 'true';
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const args = process.platform === 'darwin' ? ['--use-angle=metal'] : [];
  browser = await chromium.launch({ headless: true, executablePath: process.env.SWIM_BROWSER || undefined, args });
  const views = [['desktop', { width: 1280, height: 760 }, false], ['phone', { width: 390, height: 844 }, true]];
  for (const [name, viewport, touch] of views) {
    const page = await browser.newPage({ viewport, hasTouch: touch });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}/?seed=43`);
    const play = page.getByRole('button', { name: 'Drive now', exact: true });
    await play.waitFor({ timeout: 90000 });
    assert.equal(await page.evaluate(() => typeof window.__swimQA), 'undefined');
    await play.click();
    if (touch) {
      const gas = page.locator('#touch [data-input=throttle]');
      const box = await gas.boundingBox();
      assert(box, 'Gas button is visible');
      const client = await page.context().newCDPSession(page);
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
      await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 5, {}, { timeout: 20000 });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.keyboard.down('ArrowUp');
      await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 5, {}, { timeout: 20000 });
      await page.keyboard.up('ArrowUp');
    }
    await page.locator('#pause').click();
    await page.locator('#pause-home').click();
    await play.waitFor();
    assert.deepEqual(errors, []);
    console.log(`SWIM ${name}: drive, pause, main menu passed.`);
    await page.close();
  }
  for (const [name, viewport, touch] of views) {
    const page = await browser.newPage({ viewport, hasTouch: touch });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}/fsd.html?seed=43`);
    await page.locator('#vision-drive-inputs').waitFor({ timeout: 90000 });
    assert.equal(await page.evaluate(() => typeof window.__swimQA), 'undefined');
    for (const id of ['#vision-sensors', '#vision-radar', '#vision-ultrasonic']) {
      const box = await page.locator(id).boundingBox();
      assert(box && box.width > 0 && box.height > 0, `${id} is visible`);
    }
    await page.waitForFunction(() => !document.querySelector('#vision-start-ap').disabled, {}, { timeout: 30000 });
    await page.locator('#vision-start-ap').click();
    await page.waitForFunction(() => document.querySelector('#vision-engage').getAttribute('aria-pressed') === 'true' && document.querySelector('#vision-cruise').getAttribute('aria-pressed') === 'true', {}, { timeout: 30000 });
    await page.waitForFunction(() => Number(document.querySelector('#vision-cluster-speed').textContent) >= 5, {}, { timeout: 20000 });
    assert.deepEqual(errors, []);
    console.log(`SWIM FSD ${name}: sensors, Start Autopilot and driving passed.`);
    await page.close();
  }
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}
