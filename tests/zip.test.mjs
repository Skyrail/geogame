import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, inflateRawSync } from 'node:zlib';
import { zipDir, zipEntries, listFiles } from '../tools/zip.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'geogame-zip-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

// Reads a zip back through its central directory, the way unzip tools do.
function readZip(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocd >= 0, 'end of central directory');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  assert.equal(p + buf.readUInt32LE(eocd + 12), eocd, 'central directory ends where the end record starts');
  const out = [];
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(p), 0x02014b50);
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const skip = nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    assert.equal(buf.readUInt32LE(local), 0x04034b50);
    assert.equal(buf.readUInt32LE(local + 14), crc, `${name}: local and central CRCs agree`);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    assert.equal(method, 8, `${name} is deflated`);
    const data = inflateRawSync(buf.subarray(start, start + csize));
    assert.equal(data.length, usize);
    out.push({ name, data, crc });
    p += 46 + skip;
  }
  return out;
}

test('zipDir: every file comes back byte for byte with a matching CRC, paths relative to the folder', () => {
  const src = join(tmp, 'site');
  mkdirSync(join(src, 'v1', 'flags'), { recursive: true });
  const files = {
    'index.html': '<!doctype html><title>Hi</title>',
    '.nojekyll': '',
    'v1/flags/ml.svg': '<svg>'.repeat(500),
    'v1/data.bin': Buffer.from(Array.from({ length: 4096 }, (_, i) => (i * 7919) % 256)),
    'v1/café.txt': 'unicode name',
  };
  for (const [name, body] of Object.entries(files)) writeFileSync(join(src, name), body);

  const r = zipDir(src, join(tmp, 'out', 'site.zip'));
  assert.equal(r.entries, 5);
  const entries = readZip(readFileSync(r.file));
  assert.deepEqual(entries.map((e) => e.name), Object.keys(files).sort());
  for (const e of entries) {
    const want = Buffer.from(files[e.name]);
    assert.ok(e.data.equals(want), e.name);
    assert.equal(e.crc, crc32(want) >>> 0, e.name);
  }
});

test('zipEntries is deterministic and handles an empty zip', () => {
  const entries = [{ name: 'a.txt', data: Buffer.from('aaa') }];
  assert.ok(zipEntries(entries).equals(zipEntries(entries)));
  assert.deepEqual(readZip(zipEntries([])), []);
});

test('listFiles includes dotfiles and uses forward slashes', () => {
  const d = join(tmp, 'list');
  mkdirSync(join(d, 'a', 'b'), { recursive: true });
  writeFileSync(join(d, '.x'), '');
  writeFileSync(join(d, 'a', 'b', 'c.js'), '');
  assert.deepEqual(listFiles(d), ['.x', 'a/b/c.js']);
});
