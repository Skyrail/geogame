import { test } from 'node:test';
import assert from 'node:assert/strict';
import { downloadText } from '../js/ui/download.js';

test('downloadText: an <a download> with an object URL, clicked, removed, and the URL released afterwards', async () => {
  const log = [];
  const a = { click: () => log.push('click'), remove: () => log.push('remove'), hidden: false };
  const doc = { createElement: (t) => { assert.equal(t, 'a'); return a; }, body: { append: (el) => { assert.equal(el, a); log.push('append'); } } };
  const urls = { createObjectURL: (blob) => { log.push(`url ${blob.type} ${blob.size}`); return 'blob:x'; }, revokeObjectURL: (u) => log.push(`revoke ${u}`) };
  downloadText('geogame-2026-11-28.json', '{"a":1}', 'application/json', doc, urls);
  assert.equal(a.download, 'geogame-2026-11-28.json');
  assert.equal(a.href, 'blob:x');
  assert.deepEqual(log, ['url application/json 7', 'append', 'click', 'remove']);
  await new Promise((r) => setTimeout(r, 1100));
  assert.equal(log.at(-1), 'revoke blob:x');
});
