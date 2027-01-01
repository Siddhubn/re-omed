import { chromium } from 'playwright';
import { redactError } from './diagnostics.js';
import { validateWorkflow } from './workflow.js';

const verbs = /^(click|open|tap|press|choose|select|go to)\s+/i;
const fillVerb = /^(enter|type|fill)\s+.+?\s+(?:in|into)\s+(.+)$/i;
const sensitiveWords = /password|passcode|secret|token|one.time.code|credit.card|cvv/i;

function instructions(goal) {
  return goal.split(/\s+(?:and then|then|and)\s+|[,;]/i).map(s => s.trim()).filter(Boolean);
}

function normalize(value) { return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }

/** Inspect browser controls without reading input values or sending content to a service. */
export async function inspectPage(page) {
  return page.evaluate(() => {
    const nodes = [...document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="link"]')];
    const quote = value => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const nameOf = element => {
      const labelledBy = element.getAttribute('aria-labelledby');
      const label = labelledBy?.split(/\s+/).map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' ');
      return (element.getAttribute('aria-label') || label || element.labels?.[0]?.textContent ||
        element.getAttribute('placeholder') || (element.matches('input, textarea, select') ? '' : element.textContent) ||
        '').replace(/\s+/g, ' ').trim().slice(0, 100);
    };
    const controls = nodes.map(element => {
      const role = element.getAttribute('role') || (element.matches('a') ? 'link' :
        element.matches('button, input[type=button], input[type=submit]') ? 'button' :
          element.matches('select') ? 'combobox' : 'textbox');
      const rawName = nameOf(element);
      const sensitive = element.matches('input[type=password], [data-sensitive], [autocomplete="current-password"], [autocomplete="new-password"], [autocomplete="one-time-code"]') ||
        Boolean(element.closest('[data-sensitive]')) || /password|passcode|secret|token|cvv/i.test(rawName);
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const visible = box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' &&
        style.opacity !== '0' && !element.closest('[hidden], [aria-hidden="true"]');
      let selector;
      if (element.id && document.querySelectorAll(`#${CSS.escape(element.id)}`).length === 1) selector = `#${CSS.escape(element.id)}`;
      else for (const attribute of ['data-testid', 'name']) {
        const value = element.getAttribute(attribute);
        if (value && document.querySelectorAll(`[${attribute}="${quote(value)}"]`).length === 1) {
          selector = `[${attribute}="${quote(value)}"]`; break;
        }
      }
      return { role, label: sensitive ? 'Sensitive field' : rawName, visible: Boolean(visible), sensitive,
        selector: sensitive ? undefined : selector };
    });
    for (const control of controls) {
      if (!control.sensitive && !control.selector && control.label &&
        controls.filter(other => !other.sensitive && other.role === control.role && other.label === control.label).length === 1) {
        control.selector = `role=${control.role}[name="${quote(control.label)}"]`;
      }
    }
    return controls;
  });
}

/** Turn explicit goal clauses into an editable workflow; unresolved controls are never guessed. */
export function draftFromInspection({ url, goal, controls, viewport = { width: 1280, height: 720 } }) {
  if (typeof goal !== 'string' || !goal.trim()) throw new Error('Provide a goal with explicit actions, such as "click Settings then click Save"');
  const steps = [], unresolved = [];
  for (const [index, clause] of instructions(goal).entries()) {
    const filling = clause.match(fillVerb);
    const clicking = clause.match(verbs);
    if (!filling && !clicking) { unresolved.push({ clause: index + 1, reason: 'Use an explicit action such as click or enter into a field.' }); continue; }
    const target = (filling ? filling[2] : clause.slice(clicking[0].length)).trim();
    if (sensitiveWords.test(target) || sensitiveWords.test(clause) && filling) {
      unresolved.push({ clause: index + 1, reason: 'Sensitive fields require manual workflow editing.' }); continue;
    }
    const matches = controls.filter(control => !control.sensitive && normalize(control.label) === normalize(target) &&
      (filling ? ['textbox', 'combobox'].includes(control.role) : !['textbox'].includes(control.role)));
    if (!matches.length) { unresolved.push({ clause: index + 1, reason: `No control labelled "${target.slice(0, 80)}" was found on this page.` }); continue; }
    const visible = matches.filter(control => control.visible);
    if (!visible.length) { unresolved.push({ clause: index + 1, reason: `"${target.slice(0, 80)}" is hidden. Inspect the page after navigation.` }); continue; }
    if (visible.length !== 1) { unresolved.push({ clause: index + 1, reason: `"${target.slice(0, 80)}" matches ${visible.length} visible controls.` }); continue; }
    const control = visible[0];
    if (!control.selector) { unresolved.push({ clause: index + 1, reason: `"${target.slice(0, 80)}" has no unique stable selector.` }); continue; }
    if (filling) {
      steps.push({ action: 'fill', selector: control.selector, value: '${RE_OMED_VALUE}',
        narration: `Enter the value in ${control.label}.` });
      unresolved.push({ clause: index + 1, reason: `Set RE_OMED_VALUE or edit the value for "${control.label}".` });
    } else {
      steps.push({ action: 'click', selector: control.selector, narration: `Select ${control.label}.` });
    }
  }
  const workflow = { title: 'Draft walkthrough', url, viewport, steps,
    draftReview: { approved: false, unresolved } };
  if (steps.length) validateWorkflow(workflow);
  return workflow;
}

/** Open a page locally, inspect it, and produce a review-gated workflow draft. */
export async function inspectWorkflow({ url, goal, headed = false, storageState, viewport = { width: 1280, height: 720 } }) {
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('Inspect requires an absolute URL'); }
  if (!['http:', 'https:', 'file:'].includes(parsed.protocol)) throw new Error('Use an http, https, or file URL');
  const browser = await chromium.launch({ headless: !headed });
  try {
    const context = await browser.newContext({ viewport, ...(storageState ? { storageState } : {}) });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const controls = await inspectPage(page);
    const draft = draftFromInspection({ url: page.url(), goal, controls, viewport });
    draft.draftReview.visibleControls = controls.filter(control => control.visible && !control.sensitive).length;
    draft.draftReview.hiddenControls = controls.filter(control => !control.visible && !control.sensitive).length;
    if (page.url() !== url) draft.draftReview.navigation = `Page navigated to ${page.url()} during inspection.`;
    return draft;
  } catch (error) { throw redactError(error); }
  finally { await browser.close(); }
}
