import React, { useEffect, useState } from 'react';
import { t, useLanguage } from '../i18n';
import { User } from './icons';

export default function ZaloAccount({ active = true }) {
  useLanguage();
  const [user, setUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const api = window.electronAPI;

  useEffect(() => {
    if (!active || !api?.getZaloStatus) return undefined;
    let cancelled = false;
    api.getZaloStatus().then(result => { if (!cancelled && result?.success) setUser(result.user); }).catch(() => {});
    return () => { cancelled = true; };
  }, [active]);

  if (!api?.loginZalo) return null;

  const run = async action => {
    setBusy(true);
    setError('');
    try {
      const result = await action();
      if (result?.success) setUser(result.user || null);
      else if (!result?.cancelled) setError(result?.error || 'Zalo 登录失败，请重试');
    } catch { setError('Zalo 登录失败，请重试'); }
    finally { setBusy(false); }
  };

  return <div className="zalo-account">
    <span className="account-avatar">{user?.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" /> : <User size={24} />}</span>
    <div className="zalo-account-copy">
      <strong>{user ? user.name : t('Zalo 登录')}</strong>
      <p>{t(user ? '已用 Zalo 登录' : '打开手机 Zalo 扫描二维码即可注册或登录。')}</p>
      {error && <p role="alert">{t(error)}</p>}
    </div>
    {user
      ? <button className="btn btn-outline" type="button" disabled={busy} onClick={() => run(api.logoutZalo)}>{t('退出 Zalo')}</button>
      : <button className="btn zalo-button" type="button" disabled={busy} onClick={() => run(api.loginZalo)}>{t(busy ? '等待 Zalo 确认…' : '用 Zalo 扫码登录')}</button>}
  </div>;
}
