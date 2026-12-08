import test from 'node:test';
import assert from 'node:assert/strict';
import { createOnboardingListener } from '../ext/src/bridge/onboarding-api.js';
import { buildManifest } from '../ext/manifest.config.mjs';
import { checkConnection } from '../site/connection.js';

const sender = { url: 'https://trysecretmenu.dev/', origin: 'https://trysecretmenu.dev', frameId: 0 };
const message = { type: 'secret-menu:onboarding-status', protocol: 1 };
test('onboarding only exposes version and helper status to the exact top-level origin', () => {
  const listener = createOnboardingListener(() => ({ extensionVersion: '0.1.1', helperConnected: true, tabs: ['private'] }));
  let response;
  listener(message, sender, value => response = value);
  assert.deepEqual(response, { protocol: 1, extensionVersion: '0.1.1', helperConnected: true });
  const deny = () => assert.fail('untrusted request was answered');
  for (const patch of [
    { origin: 'https://evil.test' }, { url: 'https://trysecretmenu.dev.evil.test/' },
    { url: 'http://trysecretmenu.dev/' }, { url: 'https://www.trysecretmenu.dev/' },
    { frameId: 1 }, { origin: 'null' }, { id: 'another-extension' }, { url: 'invalid' },
  ]) listener(message, { ...sender, ...patch }, deny);
  for (const bad of [{ ...message, method: 'call_page_tool' }, { ...message, protocol: 2 }, { type: 'execute' }, null]) {
    listener(bad, sender, deny);
  }
  assert.deepEqual(buildManifest().externally_connectable, { matches: ['https://trysecretmenu.dev/*'] });
});

test('site treats unavailable, incompatible and timed-out checks as unknown, never uninstalled', async () => {
  const options = { origin: sender.origin, timeoutMs: 5 };
  assert.deepEqual(await checkConnection({ ...options, runtime: {} }), { state: 'no-response' });
  assert.deepEqual(await checkConnection({ ...options, runtime: { sendMessage() {} } }), { state: 'no-response' });
  assert.deepEqual(await checkConnection({ ...options, runtime: { sendMessage(_id, _msg, cb) { cb({ protocol: 2 }); } } }), { state: 'no-response' });
  assert.deepEqual(await checkConnection({ ...options, origin: 'https://preview.vercel.app', runtime: { sendMessage() { assert.fail(); } } }), { state: 'other-origin' });
  const runtime = { sendMessage(id, msg, cb) {
    assert.equal(id, 'ldijmoknbnamjlegbeplefpmhhfmjakh');
    assert.deepEqual(msg, message);
    cb({ protocol: 1, extensionVersion: '0.1.1', helperConnected: false });
  } };
  assert.deepEqual(await checkConnection({ ...options, runtime }), { state: 'responding', version: '0.1.1', helperConnected: false });
});
