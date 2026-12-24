const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createZaloAccount, isAllowedZaloUrl, loginTicket, SERVER } = require('./zalo-account');

const TICKET = 'a'.repeat(48);
const safeStorage = { isEncryptionAvailable: () => true, encryptString: s => Buffer.from(s).map(b => b ^ 90), decryptString: b => Buffer.from(b.map(x => x ^ 90)).toString() };

function setup({ ready = true, ticket = TICKET } = {}) {
  const filePath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'zalo-')), 'z.bin');
  const state = { ready, sid: '', tokens: new Set(), offline: false, opened: 0 };
  const user = { id: '9', name: 'Nguyễn An', picture: 'https://s120.zdn.vn/a.jpg' };
  const request = async (url, { body }) => {
    if (state.offline) throw new Error('offline');
    const action = new URL(url).searchParams.get('a');
    if (action === 'ping') return { status: 200, data: { ok: true, ready: state.ready } };
    if (action === 'finish') {
      const ok = body.t === TICKET && crypto.createHash('sha256').update(body.k).digest('hex') === state.sid;
      if (!ok) return { status: 400, data: { ok: false } };
      state.tokens.add('tok');
      return { status: 200, data: { ok: true, token: 'tok', user } };
    }
    if (action === 'me') return state.tokens.has(body.token) ? { status: 200, data: { ok: true, user } } : { status: 401, data: { ok: false, error: 'signed_out' } };
    state.tokens.delete(body.token);
    return { status: 200, data: { ok: true } };
  };
  const openWindow = async ({ url }) => { state.opened++; state.sid = new URL(url).searchParams.get('s'); return ticket; };
  return { state, filePath, make: () => createZaloAccount({ filePath, safeStorage, request, openWindow }) };
}

test('đăng nhập, mở lại app vẫn còn, đăng xuất thì mất ở cả hai phía', async () => {
  const f = setup();
  assert.equal((await f.make().login()).user.name, 'Nguyễn An');
  assert.doesNotMatch(fs.readFileSync(f.filePath, 'latin1'), /tok/);
  const again = f.make();
  assert.equal((await again.status()).user.id, '9');
  await again.logout();
  assert.equal(f.state.tokens.size, 0);
  assert.equal((await f.make().status()).user, null);
});

test('mất mạng giữ đăng nhập, máy chủ thu hồi thì thoát', async () => {
  const f = setup();
  await f.make().login();
  f.state.offline = true;
  assert.equal((await f.make().status()).user.id, '9');
  f.state.offline = false;
  f.state.tokens.clear();
  assert.equal((await f.make().status()).user, null);
});

test('chưa mở máy chủ, đóng cửa sổ và bấm hai lần', async () => {
  const off = setup({ ready: false });
  assert.match((await off.make().login()).error, /尚未开放/);
  assert.equal(off.state.opened, 0);
  assert.deepEqual(await setup({ ticket: '' }).make().login(), { success: false, cancelled: true });
  const f = setup();
  const account = f.make();
  await Promise.all([account.login(), account.login()]);
  assert.equal(f.state.opened, 1);
});

test('cửa sổ chỉ đi tới Zalo và máy chủ Max Drama', () => {
  for (const url of ['https://id.zalo.me/account/login', 'https://oauth.zaloapp.com/v4/permission', SERVER]) assert.equal(isAllowedZaloUrl(url), true, url);
  for (const url of ['http://id.zalo.me/', 'https://evilzalo.me/', 'https://zalo.me.evil.com/', 'https://u:p@id.zalo.me/', 'https://active.mrhuynh.net/admin/', 'file:///c:/', 'x']) assert.equal(isAllowedZaloUrl(url), false, url);
  assert.equal(loginTicket(`${SERVER}?a=done&t=${TICKET}`), TICKET);
  assert.equal(loginTicket(`https://id.zalo.me/?a=done&t=${TICKET}`), '');
});
