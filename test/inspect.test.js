import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { createVideo, draftFromInspection, inspectPage, inspectWorkflow, validateWorkflow } from '../src/index.js';
const exec = promisify(execFile);

test('local inspection drafts explicit actions and omits secret values', { timeout: 30000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <label>Email<input id="email" value="private-email-value"></label>
      <button id="settings">Settings</button><button id="save">Save</button><button>Continue</button>
      <button>Repeat</button><button>Repeat</button>
      <button id="hidden" hidden>Hidden</button>
      <label>Password<input id="password" type="password" value="never-copy-password"></label>
      <textarea id="notes">never-copy-textarea-content</textarea>
      <input data-sensitive id="token" value="never-copy-token">
    `);
    const controls = await inspectPage(page);
    assert.ok(!JSON.stringify(controls).includes('never-copy'));
    const draft = draftFromInspection({ url: 'https://example.test/', goal: 'click Settings then click Save', controls });
    assert.deepEqual(draft.steps.map(step => step.selector), ['#settings', '#save']);
    const roleDraft = draftFromInspection({ url: draft.url, goal: 'click Continue', controls });
    assert.equal(await page.locator(roleDraft.steps[0].selector).count(), 1);
    assert.equal(draft.draftReview.approved, false);
    assert.deepEqual(draft.draftReview.unresolved, []);
    assert.equal(validateWorkflow(draft).steps.length, 2);
    await assert.rejects(createVideo(draft), /Review the inspected draft/);
    assert.deepEqual(draftFromInspection({ url: draft.url, goal: 'click Repeat', controls }).draftReview.unresolved,
      [{ clause: 1, reason: '"Repeat" matches 2 visible controls.' }]);
    assert.match(draftFromInspection({ url: draft.url, goal: 'click Hidden', controls }).draftReview.unresolved[0].reason, /hidden/);
    const secretDraft = draftFromInspection({ url: draft.url, goal: 'enter never-copy-password into Password', controls });
    assert.ok(!JSON.stringify(secretDraft).includes('never-copy-password'));
    assert.equal(secretDraft.steps.length, 0);
    const fillDraft = draftFromInspection({ url: draft.url, goal: 'enter private-email-value into Email', controls });
    assert.equal(fillDraft.steps[0].value, '${RE_OMED_VALUE}');
    assert.ok(!JSON.stringify(fillDraft).includes('private-email-value'));
  } finally { await browser.close(); }
});

test('inspector reports redirects and hidden controls without executing actions', { timeout: 30000 }, async () => {
  let clicks = 0;
  const server = createServer((request, response) => {
    if (request.url === '/start') { response.writeHead(302, { Location: '/target' }); response.end(); return; }
    if (request.url === '/clicked') clicks++;
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end('<button id="settings" onclick="fetch(\'/clicked\')">Settings</button><button hidden>Hidden</button>');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const url = `http://127.0.0.1:${server.address().port}/start`;
    const draft = await inspectWorkflow({ url, goal: 'click Settings' });
    assert.equal(draft.url, url.replace('/start', '/target'));
    assert.match(draft.draftReview.navigation, /navigated/);
    assert.equal(draft.draftReview.hiddenControls, 1);
    assert.equal(draft.steps[0].selector, '#settings');
    assert.equal(clicks, 0);
  } finally { server.close(); await once(server, 'close'); }
});

test('inspect CLI writes a private, non-overwriting draft', { timeout: 30000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 're-omed-inspect-'));
  try {
    const page = join(root, 'page.html'), output = join(root, 'draft.json');
    await writeFile(page, '<button id="settings">Settings</button>');
    const args = ['src/cli.js', 'inspect', '--url', pathToFileURL(page).href,
      '--goal', 'click Settings', '-o', output];
    await exec(process.execPath, args);
    const draft = JSON.parse(await readFile(output, 'utf8'));
    assert.equal(draft.steps[0].selector, '#settings');
    assert.equal(draft.draftReview.approved, false);
    await assert.rejects(exec(process.execPath, args), /EEXIST/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
