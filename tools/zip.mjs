// A minimal zip writer (Node built-ins only: node:zlib's deflateRawSync and crc32).
// Usage: node tools/zip.mjs   → zips dist/ into release/geogame-<version>.zip (the version from dist/version.txt)
// The zip holds dist/'s contents, not the folder, so it unzips straight into a host's web root.
// Plain zip (no zip64): fine for a few hundred files and a few MB. Fixed timestamps, so the same input gives the same zip.
import { mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const DOS_TIME = 0;                                // 00:00:00
const DOS_DATE = ((2000 - 1980) << 9) | (1 << 5) | 1; // 2000-01-01
const UTF8 = 0x0800;                               // general-purpose flag bit 11: names are UTF-8
const MADE_BY = (3 << 8) | 20;                     // Unix, zip spec 2.0, so unzip keeps the file mode
const FILE_MODE = 0o100644 << 16;                  // regular file, rw-r--r--

// Every file under dir (dotfiles included: dist/ needs .nojekyll), as sorted '/'-separated paths.
export function listFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dir, join(d.parentPath, d.name)).split(sep).join('/'))
    .sort();
}

// Pure: entries [{ name, data: Buffer }] → the zip file's bytes.
export function zipEntries(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const packed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data) >>> 0;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);            // version needed
    local.writeUInt16LE(UTF8, 6);
    local.writeUInt16LE(8, 8);             // deflate
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);            // extra length
    locals.push(local, nameBuf, packed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(MADE_BY, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(UTF8, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    // extra, comment, disk, internal attributes: all 0 (bytes 30–37)
    central.writeUInt32LE(FILE_MODE >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);

    offset += local.length + nameBuf.length + packed.length;
  }
  const cdSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

// Zips the contents of dir into outFile (written to a temp name first, so a failed run never leaves a partial zip).
export function zipDir(dir, outFile) {
  const files = listFiles(dir);
  if (files.length > 0xffff) throw new Error('Too many files for a plain zip');
  const zip = zipEntries(files.map((name) => ({ name, data: readFileSync(join(dir, ...name.split('/'))) })));
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(`${outFile}.part`, zip);
  renameSync(`${outFile}.part`, outFile);
  return { file: outFile, entries: files.length, bytes: zip.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = join(root, 'dist');
  try {
    const version = readFileSync(join(dist, 'version.txt'), 'utf8').trim();
    const r = zipDir(dist, join(root, 'release', `geogame-${version}.zip`));
    const size = statSync(r.file).size;
    console.log(`Wrote ${relative(root, r.file)}: ${r.entries} files, ${(size / 1e6).toFixed(1)} MB`);
  } catch (err) {
    console.error(`Zip failed: ${err.code === 'ENOENT' ? 'no dist/ build (run npm run build first)' : err.message}`);
    process.exit(1);
  }
}
