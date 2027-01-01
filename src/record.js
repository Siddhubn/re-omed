import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { validateWorkflow } from './workflow.js';
import { redactError } from './diagnostics.js';

/** Record ordinary main-frame forms. Review the workflow before replaying it. */
export async function record(url, output, { storageState, headless = false, onReady } = {}) {
  const workflow = { title: 'My walkthrough', url, mask: [], steps: [] };
  const browser = await chromium.launch({ headless });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 },
      ...(storageState ? { storageState } : {}) });
    await context.exposeBinding('__reOmedRecord', ({ frame, page }, step) => {
      if (frame !== page.mainFrame()) return;
      if (step.secret && !workflow.mask.includes(step.selector)) workflow.mask.push(step.selector);
      delete step.secret;
      const previous = workflow.steps.at(-1);
      if (step.action === 'fill' && previous?.action === 'fill' && previous.selector === step.selector) workflow.steps.pop();
      workflow.steps.push(step);
    });
    await context.addInitScript(() => {
      function selector(element) {
        if (element.id) return '#' + CSS.escape(element.id);
        const testId = element.getAttribute('data-testid');
        if (testId) return `[data-testid=${JSON.stringify(testId)}]`;
        const parts = [];
        for (let node = element; node?.nodeType === 1; node = node.parentElement) {
          let part = node.tagName.toLowerCase();
          const peers = [...(node.parentElement?.children || [])].filter(s => s.tagName === node.tagName);
          if (peers.length > 1) part += `:nth-of-type(${peers.indexOf(node) + 1})`;
          parts.unshift(part);
        }
        return parts.join(' > ');
      }
      const label = el => (el.getAttribute('aria-label') || el.labels?.[0]?.textContent || el.textContent || el.getAttribute('placeholder') || el.name || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 100);
      const emit = step => window.__reOmedRecord(step).catch(() => {});
      document.addEventListener('click', event => {
        const el = event.target.closest('button,a,input[type=submit],input[type=checkbox],input[type=radio],[role=button]');
        if (el) emit({ action: 'click', selector: selector(el), narration: `Click ${label(el)}.` });
      }, true);
      document.addEventListener('input', event => {
        const el = event.target;
        if (!el.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=submit]),textarea')) return;
        const secret = el.type === 'password';
        emit({ action: 'fill', selector: selector(el), value: secret ? '${RE_OMED_PASSWORD}' : el.value,
          secret, narration: `Enter ${label(el)}.` });
      }, true);
      document.addEventListener('change', event => {
        const el = event.target;
        if (el.matches('select')) emit({ action: 'select', selector: selector(el), value: el.value, narration: `Choose ${el.selectedOptions[0]?.textContent || 'an option'} in ${label(el)}.` });
      }, true);
      document.addEventListener('keydown', event => {
        if (event.key === 'Enter' && event.target.matches('input')) emit({ action: 'press', selector: selector(event.target), value: 'Enter', narration: 'Press Enter to continue.' });
      }, true);
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    console.log('Perform the task in this browser. Close the browser window when finished. Recording performs real actions.');
    const disconnected = new Promise(resolve => browser.once('disconnected', resolve));
    await onReady?.({ page, browser });
    await disconnected;
    workflow.steps.push({ action: 'screenshot', narration: 'Here is the completed result.' });
    await writeFile(output, JSON.stringify(validateWorkflow(workflow), null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    return output;
  } catch (error) { throw redactError(error); }
  finally { await browser.close(); }
}
