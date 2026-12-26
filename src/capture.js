/** Capture the target before applying an action to the real application. */
export async function captureStep(page, step, workflow, destination, { replay = false, signal } = {}) {
  signal?.throwIfAborted();
  const target = step.selector ? page.locator(step.selector) : null;
  if (target) {
    await target.waitFor({ state: 'visible' });
    await target.scrollIntoViewIfNeeded();
    // Test actionability without performing the click before capture.
    if (step.action === 'click') await target.click({ trial: true });
  }
  if (step.action === 'wait') await page.waitForTimeout(step.ms);
  const box = target ? await target.boundingBox() : null;
  if (!replay) await page.evaluate(({ box }) => {
    const overlay = document.createElement('div');
    overlay.id = '__re_omed_highlight';
    if (box) {
      Object.assign(overlay.style, { position: 'fixed', left: `${box.x - 4}px`, top: `${box.y - 4}px`,
        width: `${box.width + 8}px`, height: `${box.height + 8}px`, border: '4px solid #f43f5e',
        borderRadius: '8px', boxSizing: 'border-box', zIndex: '2147483647', pointerEvents: 'none' });
      document.documentElement.append(overlay);
    }
  }, { box });
  if (!replay) await page.screenshot({ path: destination, animations: 'disabled',
    mask: ['input[type=password]', ...workflow.mask].map(selector => page.locator(selector)) });
  if (!replay) await page.evaluate(() => document.getElementById('__re_omed_highlight')?.remove());
  signal?.throwIfAborted();
  if (step.action === 'click') await target.click();
  if (step.action === 'fill') {
    const value = step.value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, name) => {
      if (process.env[name] === undefined) throw new Error(`Missing environment variable ${name}`);
      return process.env[name];
    });
    await target.fill(value);
  }
  if (step.action === 'select') await target.selectOption(step.value);
  if (step.action === 'press') await target.press(step.value);
  if (step.expect) await page.locator(step.expect).waitFor({ state: 'visible' });
  signal?.throwIfAborted();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : undefined;
}
