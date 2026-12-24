// Đăng nhập Zalo: app chỉ nói chuyện với máy chủ Max Drama; khóa bí mật Zalo không nằm trong app.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const SERVER = 'https://active.mrhuynh.net/maxdrama/zalo.php';
const LOGIN_TIMEOUT_MS = 10 * 60 * 1000;
const NOT_READY = 'Zalo 登录尚未开放';
const FAILED = 'Zalo 登录失败，请重试';

function isAllowedZaloUrl(value, server = SERVER) {
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    if (url.origin === new URL(server).origin) return url.pathname === new URL(server).pathname;
    return url.protocol === 'https:' && !url.port && /(^|\.)(zalo\.me|zaloapp\.com)$/.test(url.hostname);
  } catch { return false; }
}

function loginTicket(value, server = SERVER) {
  if (!isAllowedZaloUrl(value, server)) return '';
  const url = new URL(value);
  if (url.origin !== new URL(server).origin || url.searchParams.get('a') !== 'done') return '';
  const ticket = url.searchParams.get('t') || '';
  return /^[a-f0-9]{48}$/.test(ticket) ? ticket : '';
}

function cleanUser(user) {
  if (!user || typeof user.id !== 'string' || !user.id) return null;
  const picture = typeof user.picture === 'string' && /^https:\/\//.test(user.picture) ? user.picture : '';
  return { id: user.id, name: String(user.name || 'Zalo').slice(0, 80), picture };
}

function createZaloAccount({ filePath, safeStorage, request, openWindow, server = SERVER, timeoutMs = LOGIN_TIMEOUT_MS }) {
  let current = null;
  let loaded = false;
  let pending = null;
  const canEncrypt = () => {
    try { return safeStorage.isEncryptionAvailable() && safeStorage.getSelectedStorageBackend?.() !== 'basic_text'; } catch { return false; }
  };

  function load() {
    if (loaded) return;
    loaded = true;
    try {
      const saved = JSON.parse(safeStorage.decryptString(fs.readFileSync(filePath)));
      const user = cleanUser(saved.user);
      if (user && typeof saved.token === 'string') current = { token: saved.token, user };
    } catch {}
  }

  function save() {
    if (!canEncrypt()) return;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, safeStorage.encryptString(JSON.stringify(current)), { mode: 0o600 });
    } catch {}
  }

  function forget() {
    current = null;
    try { fs.unlinkSync(filePath); } catch {}
  }

  const post = (action, body) => request(`${server}?a=${action}`, { method: 'POST', body });

  async function status() {
    load();
    if (current) {
      const token = current.token;
      try {
        const reply = await post('me', { token });
        if (current?.token === token) {
          if (reply.status === 401 && reply.data?.error === 'signed_out') forget();
          else if (reply.data?.ok && cleanUser(reply.data.user)) { current.user = cleanUser(reply.data.user); save(); }
        }
      } catch {} // Mất mạng: giữ nguyên đăng nhập.
    }
    return { success: true, user: current?.user || null };
  }

  async function run() {
    load();
    try {
      const ping = await request(`${server}?a=ping`, { method: 'GET' });
      if (!ping.data?.ready) return { success: false, error: NOT_READY };
    } catch { return { success: false, error: NOT_READY }; }
    const key = crypto.randomBytes(32).toString('hex');
    const sid = crypto.createHash('sha256').update(key).digest('hex');
    const ticket = await openWindow({
      url: `${server}?a=start&s=${sid}`, timeoutMs,
      isAllowed: url => isAllowedZaloUrl(url, server), ticketOf: url => loginTicket(url, server),
    });
    if (!ticket) return { success: false, cancelled: true };
    try {
      const { data } = await post('finish', { k: key, t: ticket });
      const user = cleanUser(data?.user);
      if (!data?.ok || !user || typeof data.token !== 'string') return { success: false, error: FAILED };
      current = { token: data.token, user };
      save();
      return { success: true, user };
    } catch { return { success: false, error: FAILED }; }
  }

  function login() {
    pending ||= run().catch(() => ({ success: false, error: FAILED })).finally(() => { pending = null; });
    return pending;
  }

  async function logout() {
    load();
    const token = current?.token;
    forget();
    if (token) { try { await post('logout', { token }); } catch {} }
    return { success: true };
  }

  return { status, login, logout };
}

function registerZaloAccount({ ipcMain, app, session, safeStorage, BrowserWindow, applyProxyToSession, title }) {
  let win = null;
  let zaloSession = null;
  const getSession = async () => {
    if (!zaloSession) {
      zaloSession = session.fromPartition('zalo-login', { cache: false }); // chỉ trong bộ nhớ
      zaloSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    }
    await applyProxyToSession(zaloSession);
    return zaloSession;
  };

  async function request(url, { method, body }) {
    const response = await (await getSession()).fetch(url, {
      method, redirect: 'error', signal: AbortSignal.timeout(15000),
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json().catch(() => null) };
  }

  async function openWindow({ url, timeoutMs, isAllowed, ticketOf }) {
    const ses = await getSession();
    return new Promise(resolve => {
      win = new BrowserWindow({ width: 520, height: 720, title: title(), autoHideMenuBar: true, webPreferences: {
        session: ses, contextIsolation: true, nodeIntegration: false, sandbox: true,
      } });
      let ticket = '';
      const timer = setTimeout(() => win?.destroy(), timeoutMs);
      const guard = (event, target) => {
        ticket = ticketOf(target);
        if (ticket) { event.preventDefault(); setImmediate(() => win?.destroy()); }
        else if (!isAllowed(target)) event.preventDefault();
      };
      win.webContents.on('will-navigate', guard);
      win.webContents.on('will-redirect', guard);
      win.webContents.setWindowOpenHandler(({ url: target }) => {
        if (isAllowed(target)) void win?.loadURL(target).catch(() => {});
        return { action: 'deny' };
      });
      win.on('closed', () => {
        clearTimeout(timer);
        win = null;
        ses.clearStorageData().catch(() => {});
        resolve(ticket);
      });
      win.loadURL(url).catch(() => {});
    });
  }

  const account = createZaloAccount({
    filePath: path.join(app.getPath('userData'), 'zalo-session.bin'), safeStorage, request, openWindow,
  });
  ipcMain.handle('zalo-status', () => account.status());
  ipcMain.handle('zalo-login', () => { if (win) win.focus(); return account.login(); });
  ipcMain.handle('zalo-logout', () => account.logout());
}

module.exports = { createZaloAccount, registerZaloAccount, isAllowedZaloUrl, loginTicket, SERVER };
