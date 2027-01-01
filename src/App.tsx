import { useEffect, useState } from 'react';
import Icon, { IconName } from './ui/Icon';
import SyncButton from './ui/SyncButton';
import ToastView from './ui/ToastView';
import { appUpdater } from './update/appUpdate';
import { useAppUpdate } from './update/useAppUpdate';
import { Tab, dismissToast, setLocal, undo, undoLabel, useStore } from './store/store';
import { syncEngine } from './sync/engine';
import ShopScreen from './screens/ShopScreen';
import HardScreen from './screens/HardScreen';
import CalcScreen from './screens/CalcScreen';
import SaveNotice from './ui/SaveNotice';
import Settings from './sheets/Settings';
import { openSettings } from './sheets/settings/settingsNav';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'calc', label: '計算', icon: 'calc' },
  { id: 'shop', label: 'ショップ', icon: 'shop' },
  { id: 'hard', label: 'Hard', icon: 'flag' },
];

export default function App() {
  const tab = useStore((s) => s.local.tab);
  const toast = useStore((s) => s.toast);
  const undoName = useStore(undoLabel);
  const undoText = undoName ? `元に戻す: ${undoName}` : '元に戻す';
  const sync = syncEngine.useSyncStatus();
  const updateAvailable = useAppUpdate().available;
  /** 設定の、開いている項目のウィンドウ */
  const [settingsItem, setSettingsItem] = useState<string | null>(null);

  useEffect(() => {
    appUpdater.start();
    syncEngine.startSyncEngine();
  }, []);

  // タブを切り替えたら先頭から見せる
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  return (
    <div className="app">
      {/* main より先に置く (開いている間、フォーカスの戻り先の main を設定の画面にするため) */}
      <Settings item={settingsItem} onItem={setSettingsItem} />
      <header className="topbar">
        <h1 className="rec-title">神名文字</h1>
        <button className="icon-btn" onClick={undo} disabled={!undoName} aria-label={undoText} title={undoText}>
          <Icon name="undo" size={24} strokeWidth={2.4} />
        </button>
        <SyncButton status={sync} onClick={() => setSettingsItem('sync')} />
        <button
          className="icon-btn badge-host"
          onClick={openSettings}
          aria-label={updateAvailable ? `設定 (${appUpdater.messages.badgeLabel})` : '設定'}
        >
          <Icon name="gear" size={24} />
          {updateAvailable && <span className="badge-dot" aria-hidden />}
        </button>
      </header>

      <SaveNotice synced={sync.phase === 'idle' || sync.phase === 'syncing'} />

      {/* tabIndex は、フォーカスの戻り先が無くなったときに受けるため (ui/focus.ts) */}
      <main tabIndex={-1}>
        <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
          {tab === 'calc' && <CalcScreen />}
          {tab === 'shop' && <ShopScreen />}
          {tab === 'hard' && <HardScreen />}
        </div>
      </main>

      <div className="tabbar" role="tablist" aria-label="画面">
        {TABS.map((t) => (
          <button
            key={t.id}
            className="tab"
            role="tab"
            id={`tab-${t.id}`}
            aria-controls="tab-panel"
            aria-selected={tab === t.id}
            onClick={() => setLocal({ tab: t.id })}
          >
            <span className="tab-icon">
              <Icon name={t.icon} size={24} strokeWidth={2.2} />
            </span>
            {t.label}
          </button>
        ))}
      </div>

      <ToastView toast={toast} onDismiss={dismissToast} onUndo={undo} float />
    </div>
  );
}
