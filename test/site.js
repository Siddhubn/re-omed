import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';

test('product site works on desktop/mobile with copy buttons, local assets and video captions', { timeout: 60000 }, async () => {
  const root = fileURLToPath(new URL('../docs/', import.meta.url));
  const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.vtt': 'text/vtt' };
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('Not found');
      const data = await readFile(file);
      response.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream', 'content-length': data.length });
      response.end(data);
    } catch { response.writeHead(404); response.end('Not found'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch();
    const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    assert.equal(await page.title(), "re-omed — Your application's UI. A walkthrough anyone can follow.");
    const brokenAnchors = await page.locator('a[href^="#"]').evaluateAll(links => links.filter(link => !document.getElementById(link.hash.slice(1))).map(link => link.hash));
    assert.deepEqual(brokenAnchors, []);
    await page.getByRole('button', { name: 'Copy installation commands' }).click();
    await page.waitForFunction(() => document.querySelector('[data-copied]'));
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /npm install -g re-omed/);
    await page.evaluate(() => { const video = document.querySelector('video'); video.textTracks[0].mode = 'hidden'; video.load(); });
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    assert.ok(await page.locator('video').evaluate(video => video.duration > 120));
    await page.waitForFunction(() => document.querySelector('video').textTracks[0]?.cues?.length > 0);
    await page.locator('video').evaluate(video => { video.muted = true; return video.play(); });
    await page.waitForFunction(() => document.querySelector('video').currentTime > 0);
    await page.locator('video').evaluate(video => video.pause());
    await mkdir(new URL('../artifacts/', import.meta.url), { recursive: true });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: fileURLToPath(new URL('../artifacts/site-hero.png', import.meta.url)) });
    await page.screenshot({ path: fileURLToPath(new URL('../artifacts/site-desktop.png', import.meta.url)), fullPage: true });
    for (const width of [375, 768]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `No horizontal overflow at ${width}px`);
      await page.screenshot({ path: fileURLToPath(new URL(`../artifacts/site-${width}.png`, import.meta.url)), fullPage: true });
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
