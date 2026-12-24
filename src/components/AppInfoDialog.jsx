import React, { useState } from 'react';
import { t, useLanguage } from '../i18n';
import useDialogKeyboard from './useDialogKeyboard';
import './AppInfoDialog.css';

// Cùng bố cục, màu và hiệu ứng với cửa sổ thông tin của Video AI - Automation.
const CONTACTS = [
  { label: 'Zalo', glyph: 'Z', color: '#0068FF', href: 'https://zalo.me/0979007367' },
  { label: 'Email', glyph: '@', color: '#F97316', href: 'mailto:info@mrhuynh.net' },
  { label: 'Website', glyph: 'W', color: '#10B981', href: 'https://mrhuynh.net' },
  { label: 'Facebook', glyph: 'f', color: '#1877F2', href: 'https://facebook.com/mr.huynhxuyenson' },
  { label: 'YouTube', glyph: '▶', color: '#FF0033', href: 'https://www.youtube.com/channel/UCwSbzgfgu1iMfOR__AB4QGQ?sub_confirmation=1' },
  { label: 'TikTok', glyph: '♪', color: '#EE1D52', href: 'https://tiktok.com/@huynhxuyenson' },
];
const openLink = url => window.electronAPI.openExternalUrl(url).catch(() => {});

export default function AppInfoDialog({ version, onClose }) {
  useLanguage();
  const [update, setUpdate] = useState({ busy: false, text: '' });
  useDialogKeyboard(true, onClose, '.app-info');
  const checkUpdate = () => {
    setUpdate({ busy: true, text: '' });
    // Có bản mới thì đóng cửa sổ này để nhường chỗ cho popup cập nhật.
    const done = text => { if (text) setUpdate({ busy: false, text }); else onClose(); };
    window.dispatchEvent(new CustomEvent('hongguo-check-app-update', { detail: { done } }));
  };

  return <div className="app-info-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="app-info" role="dialog" aria-modal="true" aria-label={t('应用信息')}>
      <button type="button" className="app-info-close" aria-label={t('关闭')} onClick={onClose}>✕</button>
      <div className="app-info-head">
        <span className="logo-glow app-info-logo"><img src="./max-drama-logo.png" alt="" /></span>
        <div>
          <div className="app-info-name">Max Drama <small>by Mr. Huỳnh</small></div>
          <span className="app-info-version">{t('版本 {0}', [version || ''])}</span>
          <div className="app-info-muted">{t('热门短剧，越南语界面，一个应用轻松看')}</div>
        </div>
      </div>
      <h3>{t('版权')}</h3>
      <p>© 2026 <b>Mr. Huỳnh</b> (Huỳnh Xuyên Sơn). {t('越南语版由 Huỳnh Xuyên Sơn 开发。')}</p>
      <h3>{t('联系方式')}</h3>
      <div className="app-info-tiles">
        {CONTACTS.map(contact => <button key={contact.label} type="button" className="app-info-tile" style={{ '--tile': contact.color }}
          title={contact.href.replace(/^mailto:/, '')} onClick={() => openLink(contact.href)}><span>{contact.glyph}</span><span>{contact.label}</span></button>)}
      </div>
      <div className="app-info-foot">
        <span role="status">{t(update.text)}</span>
        <button type="button" className="app-info-pill" disabled={update.busy} onClick={checkUpdate}>{t(update.busy ? '正在检查更新…' : '检查更新')}</button>
        <button type="button" className="app-info-pill is-main" onClick={onClose}>{t('关闭')}</button>
      </div>
    </section>
  </div>;
}
