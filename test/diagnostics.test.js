import test from 'node:test';
import assert from 'node:assert/strict';
import { redactDiagnostic, redactError } from '../src/diagnostics.js';

test('diagnostics remove URLs, credentials, and authorization headers', () => {
  const message = `page.goto: failed at https://alice:private@example.test/callback?access_token=hidden#fragment
redirected to file:///tmp/private-session.json?api_key=another-secret
Authorization: Bearer bearer-secret
password="two words"`;
  const safe = redactDiagnostic(message);
  for (const secret of ['alice', 'private', 'callback', 'hidden', 'fragment', 'private-session',
    'another-secret', 'bearer-secret', 'two words']) assert.ok(!safe.includes(secret), secret);
  assert.match(safe, /page\.goto: failed at \[URL redacted\]/);
  assert.match(safe, /Authorization: \[redacted\]/);
  assert.match(safe, /password=\[redacted\]/);
});

test('redacted errors do not retain unsafe causes or stacks', () => {
  const cause = new Error('goto https://user:pass@example.test/?token=secret');
  const wrapped = new Error(`Step 1 failed: ${cause.message}`, { cause });
  const safe = redactError(wrapped);
  assert.ok(!String(safe.stack).includes('secret'));
  assert.ok(!String(safe.cause.stack).includes('secret'));
  assert.match(safe.message, /Step 1 failed/);
  const ordinary = new Error('No local model installed');
  assert.equal(redactError(ordinary), ordinary);
});
