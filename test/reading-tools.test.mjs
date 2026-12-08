import test from 'node:test';
import assert from 'node:assert/strict';
import { createReadingTools, registerReadingTools } from '../site/reading-tools.js';

test('reading tools validate input before changing the page and respect cancellation', async () => {
  const calls = [];
  const tools = createReadingTools((name, value) => { calls.push({ name, value }); return { tool: name, value }; });
  for (const [i, input] of [[0, { theme: 'dark' }], [1, { size: 'large' }], [2, { width: 'narrow' }]]) {
    assert.equal((await tools[i].execute(input)).ok, true);
  }
  assert.equal(calls.length, 3);
  for (const input of [null, {}, { theme: 'invalid' }, { theme: 'dark', extra: true }]) {
    await assert.rejects(tools[0].execute(input), TypeError);
  }
  const abort = new AbortController(); abort.abort();
  await assert.rejects(tools[0].execute({ theme: 'light' }, { signal: abort.signal }), { name: 'AbortError' });
  assert.equal(calls.length, 3);
});

test('registration awaits browser acknowledgement and reports partial failure truthfully', async () => {
  const tools = createReadingTools(() => ({}));
  assert.deepEqual(await registerReadingTools(undefined, tools), { available: false, registered: [], error: '' });
  const status = await registerReadingTools({ async registerTool(tool) {
    if (tool.name === 'set_scale') throw new Error('registration failed');
  } }, tools);
  assert.deepEqual(status, { available: true, registered: ['set_theme'], error: 'registration failed' });
});
