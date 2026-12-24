import { t, useLanguage } from '../i18n';
import React, { useEffect, useRef, useState } from 'react';
import { X } from './icons';
import useDialogKeyboard from './useDialogKeyboard';
import './AppUpdateNotice.css';

export default function AppUpdateNotice({ currentVersion, onStatusChange } = {}) {
  useLanguage();
  const [release, setRelease] = useState(null);
  const [visible, setVisible] = useState(false);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [state, setState] = useState({ supported: false, reason: '正在读取更新方式…', status: 'idle', percent: 0 });
  const currentState = useRef(state);
  const enabled = useRef(true);
  const actionPending = useRef(false);
  const actionGeneration = useRef(0);
  const checkPending = useRef(false);
  const dismissed = useRef(new Set());
  const closedAt = useRef(0);
  const visibleRef = useRef(false);
  const waiting = useRef([]); // người bấm kiểm tra tay đang chờ câu trả lời

  useEffect(() => {
    let generation = 0, stateRevision = 0, active = true;
    checkPending.current = false;
    const receiveState = next => {
      if (!active || !next) return;
      stateRevision++;
      currentState.current = next;
      setState(next);
    };
    // Chỉ hiện popup khi có bản mới; kết quả khác trả về đúng nơi đã bấm kiểm tra.
    const answer = text => waiting.current.splice(0).forEach(done => done(text));
    const check = async (manual = false, done) => {
      if (manual) { setError(''); dismissed.current.clear(); if (done) waiting.current.push(done); }
      const { status, downloaded } = currentState.current;
      if (['checking', 'downloading', 'downloaded', 'installing'].includes(status) || status === 'error' && downloaded) {
        if (manual) { setVisible(true); answer(''); }
        return;
      }
      if (checkPending.current) return;
      checkPending.current = true;
      const request = ++generation;
      const closure = closedAt.current;
      setChecking(true);
      try {
        const result = await window.electronAPI.checkAppUpdate();
        if (!active || request !== generation) return;
        enabled.current = result?.enabled === true;
        if (!enabled.current) {
          setRelease(null);
          setVisible(false);
          answer(result?.error || '更新检测已关闭，请在设置中开启并保存后重试。');
          return;
        }
        if (result.error) {
          setRelease(null);
          setVisible(false);
          answer(result.error);
          return;
        }
        setError('');
        setRelease(result.release || null);
        if (result.release) {
          if (closure !== closedAt.current) dismissed.current.add(result.release.version);
          else if (!dismissed.current.has(result.release.version)) setVisible(true);
          answer('');
        } else { setVisible(false); answer('已是最新版本。'); }
      } catch {
        if (active && request === generation) { setRelease(null); setVisible(false); answer('检查更新失败，请确认网络连接后重试。'); }
      } finally {
        if (active && request === generation) { checkPending.current = false; setChecking(false); }
      }
    };
    const manualCheck = event => check(true, event?.detail?.done);
    window.addEventListener('hongguo-check-app-update', manualCheck);
    const unsubscribeState = window.electronAPI.onAppUpdateState(receiveState);
    const unsubscribePreference = window.electronAPI.onAppUpdatePreference(value => {
      generation++;
      checkPending.current = false;
      setChecking(false);
      answer('');
      enabled.current = value;
      if (value) check();
      else { actionGeneration.current++; actionPending.current = false; setPending(false); setVisible(false); setError(''); }
    });
    const revision = stateRevision;
    window.electronAPI.getAppUpdateState().then(next => {
      if (revision === stateRevision) receiveState(next);
    }).catch(() => {
      if (revision === stateRevision) receiveState({ supported: false, reason: '无法读取应用内更新状态，可前往 GitHub 手动下载。', status: 'idle', percent: 0 });
    });
    check();
    const timer = setInterval(() => check(), 6 * 60 * 60 * 1000);
    return () => {
      active = false;
      generation++;
      clearInterval(timer);
      window.removeEventListener('hongguo-check-app-update', manualCheck);
      unsubscribeState();
      unsubscribePreference();
    };
  }, []);

  const close = () => {
    closedAt.current++;
    if (release) dismissed.current.add(release.version);
    setVisible(false);
    setError('');
  };
  // Bấm "Cập nhật": tải xong thì tự cài và tự mở lại. Nếu đang tải ngầm thì hỏi trước, để không ngắt phim đang xem.
  const updateNow = async () => {
    const result = await act('downloadAppUpdate');
    if (!result?.success || result.state?.status !== 'downloaded') return;
    if (visibleRef.current) await act('installAppUpdate');
    else { setError(''); setVisible(true); }
  };
  const act = async kind => {
    const cancelling = kind === 'cancelAppUpdate';
    if (!enabled.current) return;
    if (cancelling) {
      if (actionPending.current === 'cancelAppUpdate' || !['checking', 'downloading'].includes(currentState.current.status) && actionPending.current !== 'downloadAppUpdate') return;
    } else if (actionPending.current || checkPending.current || ['checking', 'downloading', 'installing'].includes(currentState.current.status)) return;
    const request = ++actionGeneration.current;
    actionPending.current = kind;
    setPending(true);
    setError('');
    try {
      const result = await window.electronAPI[kind]();
      if (request !== actionGeneration.current) return;
      if (result?.state) { currentState.current = result.state; setState(result.state); }
      if (!result?.success && enabled.current) setError(result?.error || '更新操作失败，请稍后重试。');
      return result;
    } catch {
      if (request === actionGeneration.current && enabled.current) setError('更新操作失败，请确认网络连接后重试。');
    } finally { if (request === actionGeneration.current) { actionPending.current = false; setPending(false); } }
  };

  const downloading = state.status === 'downloading';
  const downloaded = state.status === 'downloaded' || state.status === 'error' && state.downloaded === true;
  const installing = state.status === 'installing';
  const busy = pending || checking || downloading || installing || state.status === 'checking';
  const version = (downloading || downloaded || installing || state.status === 'error') ? state.version || release?.version : release?.version;
  const updateError = error || state.error;
  const percent = Math.max(0, Math.min(100, Math.round(state.percent || 0)));

  useEffect(() => {
    onStatusChange?.({
      hasUpdate: Boolean(version || downloaded),
      version: version || '',
      checking,
      downloading,
      downloaded,
      installing,
      percent,
    });
  }, [onStatusChange, version, checking, downloading, downloaded, installing, percent]);

  const open = visible && Boolean(version);
  visibleRef.current = open;
  useDialogKeyboard(open, close, '.app-update-notice');
  if (!open) return null;
  const title = installing ? t('正在重启安装…') : downloaded ? t('新版 v{0} 已下载完成', [version]) : downloading ? t('正在下载新版 v{0}', [version]) : t('发现新版本 v{0}', [version]);
  const description = installing ? t('正在安装新版，应用会自动重新打开。')
    : downloaded ? t('点击后自动安装并重新打开应用。')
      : downloading ? t('下载完成后会自动安装并重新打开应用。')
        : !state.supported ? t(state.reason)
          : t('当前版本 v{0}。更新不会影响观看记录和片库。', [currentVersion || '']);
  const cancellable = downloading || state.status === 'checking' || pending && actionPending.current === 'downloadAppUpdate';
  return <div className="app-update-overlay">
    <section className="app-update-notice" role="dialog" aria-modal="true" aria-label={t("软件更新")} aria-describedby="app-update-description">
      <button type="button" className="icon-btn app-update-close" aria-label={t("关闭更新提醒")} title={t("关闭更新提醒")} onClick={close}><X size={18} /></button>
      <span className="logo-glow app-update-logo"><img src="./max-drama-logo.png" alt="" /></span>
      <h2 aria-live="polite">{title}</h2>
      <p id="app-update-description">{description}</p>
      {downloading && <div className="app-update-progress"><progress max="100" value={percent} aria-label={t("更新下载进度")} /><span>{percent}%</span></div>}
      {updateError && <p role="alert">{t(updateError)}</p>}
      <div className="app-update-actions">
        {cancellable
          ? <button type="button" className="btn btn-outline" disabled={actionPending.current === 'cancelAppUpdate' || !enabled.current} onClick={() => act('cancelAppUpdate')}>{t("取消下载")}</button>
          : (state.supported || downloaded) && <button type="button" className="btn btn-primary" disabled={busy || !enabled.current} onClick={() => downloaded ? act('installAppUpdate') : updateNow()}>
            {t(installing ? '正在重启…' : downloaded ? '重启并安装' : '更新')}
          </button>}
        {!installing && <button type="button" className="btn btn-outline" onClick={close}>{t(cancellable ? '后台下载' : '以后再说')}</button>}
      </div>
    </section>
  </div>;
}
