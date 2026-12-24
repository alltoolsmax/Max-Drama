const test = require('node:test');
const assert = require('node:assert/strict');
const { startMachinePing, machineCode, readMachineGuid, SERVER } = require('./may-dang-dung');

test('chỉ gửi mã băm, hệ điều hành, kiến trúc và phiên bản', async () => {
  const urls = [];
  const job = startMachinePing({ version: '10.2.12', platform: 'win32', arch: 'x64', readGuid: async () => 'GUID-THAT', request: async url => { urls.push(url); } });
  assert.equal(await job.first, true);
  job.stop();
  const url = new URL(urls[0]);
  assert.equal(url.origin + url.pathname, SERVER);
  assert.deepEqual(Object.fromEntries(url.searchParams), { os: 'win', arch: 'x64', v: '10.2.12', m: machineCode('GUID-THAT') });
  assert.match(url.searchParams.get('m'), /^[0-9a-f]{40}$/);
  assert.ok(!urls[0].includes('GUID'));
});

test('báo lại theo chu kỳ, mất mạng không ném lỗi', async () => {
  let n = 0;
  const job = startMachinePing({ version: '1', readGuid: async () => 'x', everyMs: 5, request: async () => { n++; throw new Error('offline'); } });
  assert.equal(await job.first, false);
  await new Promise(r => setTimeout(r, 60));
  job.stop();
  assert.ok(n >= 2);
});

test('đọc mã máy từ registry, hỏng thì dùng tên máy', async () => {
  const ok = await readMachineGuid('win32', (_c, _a, _o, done) => done(null, '    MachineGuid    REG_SZ    abc-123\r\n'));
  assert.equal(ok, 'abc-123');
  assert.equal(await readMachineGuid('win32', (_c, _a, _o, done) => done(new Error('x'), '')), require('node:os').hostname());
});
