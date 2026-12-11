import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hostPlatform, isPastLastConvertible, LAST_CONVERTIBLE, PLATFORMS, resolveChannel } from '../src/download';
import type { Logger } from '../src/log';

test('PLATFORMS lists the win32 targets', () => {
  assert.ok(PLATFORMS.includes('win32-x64'));
  assert.ok(PLATFORMS.includes('win32-arm64'));
});

test('hostPlatform returns a <os>-<arch> in PLATFORMS for this host', () => {
  const p = hostPlatform();
  assert.match(p, /^(linux|darwin|win32)-(x64|arm64)(-musl)?$/);
  if (process.platform === 'win32') assert.ok(p.startsWith('win32-'));
  else if (process.platform === 'darwin') assert.ok(p.startsWith('darwin-'));
  else assert.ok(p.startsWith('linux-'));
  // arch half is always x64 or arm64
  assert.ok(p.endsWith('x64') || p.includes('arm64'));
});

test('isPastLastConvertible: only releases after 2.1.337 (the AOT switch)', () => {
  assert.equal(LAST_CONVERTIBLE, '2.1.337');
  for (const v of ['2.1.339', '2.1.345', '2.2.0', '3.0.0', '2.1.1000']) assert.equal(isPastLastConvertible(v), true, v);
  for (const v of ['2.1.337', '2.1.336', '2.1.185', '2.0.999', '1.9.9', '2.1.337-beta.1'])
    assert.equal(isPastLastConvertible(v), false, v);
});

test('resolveChannel maps a version past 2.1.337 to 2.1.337 and says why', async () => {
  let said = '';
  const id = (s: unknown) => String(s);
  const log = {
    info() {},
    raw(m: string) {
      said += m;
    },
    c: { bold: id, red: id }
  } as unknown as Logger;
  assert.equal(await resolveChannel('2.1.345', log), '2.1.337');
  assert.match(said, /2\.1\.345 cannot be converted — using 2\.1\.337/);
  assert.match(said, /ahead of time/);
  said = '';
  assert.equal(await resolveChannel('2.1.185', log), '2.1.185');
  assert.equal(await resolveChannel('2.1.337', log), '2.1.337');
  assert.equal(said, '');
});
