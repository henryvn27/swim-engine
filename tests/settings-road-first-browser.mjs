import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';

const engine = process.env.SWIM_ENGINE || 'chromium';
const browser = await { chromium, webkit }[engine].launch({
  executablePath: process.env.SWIM_BROWSER, headless: true,
  ...engine === 'chromium' ? { args: ['--use-angle=metal'] } : {},
});
const url = process.env.SWIM_URL || 'http://127.0.0.1:4543/';
const byViewport = [['desktop', 1280, 760], ['phone', 390, 844], ['narrow', 320, 650], ['landscape', 844, 390]];

try {
  for (const [name, width, height] of byViewport) {
    const hasTouch = name !== 'desktop';
    const page = await browser.newPage({ viewport: { width, height }, hasTouch });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(url);
    await page.locator('body.ready').waitFor({ timeout: 50000 });
    const act = async target => {
      const el = typeof target === 'string' ? page.locator(target) : target;
      if (hasTouch) await el.tap();
      else await el.press('Enter');
    };
    await act('#home-settings');
    const settings = page.getByRole('dialog', { name: 'Settings' });
    await settings.waitFor();
    assert.equal(await page.locator('#world-back').textContent(), 'Back to main menu');
    assert.equal(await page.locator('#world-resume').isVisible(), false);

    const boxes = await settings.locator('button:visible').evaluateAll(els => els.map(el => {
      const {left, top, right, bottom, height} = el.getBoundingClientRect();
      const { borderRadius } = getComputedStyle(el);
      return { id: el.id || el.textContent, left, top, right, bottom, height, borderRadius };
    }));
    for (const b of boxes) assert(b.left >= 0 && b.top >= 0 && b.right <= width && b.bottom <= height && b.height >= 44 && b.borderRadius === '0px', JSON.stringify(b));
    const toggleStyle = await page.locator('#sound').evaluate(e => getComputedStyle(e).boxShadow);
    assert.match(toggleStyle, /0px 0px 0px 2px/, 'sound uses the same cream selected border, not the legacy red underline');
    const rows = await settings.locator('.setting-row .world-options').evaluateAll(els => els.map(el => el.getBoundingClientRect().left));
    assert(rows.every(x => x === rows[0]), 'Option controls share an aligned edge');
    if (process.env.PROOF_DIR) await page.screenshot({path: `${process.env.PROOF_DIR}/${engine}-${name}-home.jpg`, quality: 85});
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.quality), 'auto');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    assert.equal(await settings.getByRole('button', { name: 'High' }).getAttribute('aria-pressed'), 'true');
    await act(settings.getByRole('button', { name: 'Lite' }));
    assert.equal(await settings.getByRole('button', { name: 'Lite' }).getAttribute('aria-pressed'), 'true');
    await act('#camera');
    assert.equal(await page.locator('#camera').textContent(), 'Hood');
    await act('#rearview');
    assert.equal(await page.locator('#rearview').getAttribute('aria-pressed'), 'true');
    await act('#rearview');
    await act(settings.getByRole('button', {name: 'Calm'}));
    assert.equal(await settings.getByRole('button', {name: 'Calm'}).getAttribute('aria-pressed'), 'true');
    await act('#sound');
    assert.equal(await page.locator('#sound').textContent(), 'Off');
    await act('#settings-guide');
    await page.getByRole('dialog', {name: 'How to drive'}).waitFor();
    await page.keyboard.press('Escape');
    await settings.waitFor();
    assert.equal(await page.locator('#settings-guide').evaluate(e => e === document.activeElement), true);
    await page.keyboard.press('Escape');
    await settings.waitFor({state: 'hidden'});
    assert.equal(await page.locator('#home-settings').evaluate(e => e === document.activeElement), true);

    await page.locator('#home-play').press('Enter');
    await page.keyboard.press('Escape');
    await act('#world-button');
    await settings.waitFor();
    assert.equal(await page.locator('#world-back').textContent(), 'Back to pause');
    assert.equal(await page.locator('#world-resume').isVisible(), true);
    assert.equal(await settings.getByRole('button', {name: 'Calm'}).getAttribute('aria-pressed'), 'true');
    assert.equal(await settings.getByRole('button', {name: 'Lite'}).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#sound').textContent(), 'Off');
    if (process.env.PROOF_DIR) await page.screenshot({path: `${process.env.PROOF_DIR}/${engine}-${name}-paused.jpg`, quality: 85});
    await act('#world-resume');
    await settings.waitFor({state: 'hidden'});
    assert.equal(await page.locator('#pause-menu').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log(`${engine} ${name}: Settings from both entries, visible aligned controls, tap/keys and pause/resume`);
    await page.close();
  }
} finally { await browser.close(); }
