import { useEffect, useState } from 'react';
import { formatDateTime } from '../../model/time';
import type { SyncEngine, SyncStatus } from '../../sync/createEngine';
import { appUpdater } from '../../update/appUpdate';
import { useAppUpdate } from '../../update/useAppUpdate';
import type { SettingsEntry } from './SettingsPages';
import SyncPage, { PHASES } from './SyncPage';
import UpdatePage, { useUpdateState } from './UpdatePage';
import { useTask } from './useTask';

interface CommonEntries {
  sync: SettingsEntry;
  update: SettingsEntry;
  /** 同期コードを隠す。開き直したときに、見えたままにならないように */
  hideKey: () => void;
}

/** どのアプリの設定にもある項目 (端末間の同期・アプリの更新) */
export function useCommonEntries(engine: SyncEngine, open: boolean): CommonEntries {
  const status = engine.useSyncStatus();
  // 通信中に閉じて開き直しても続きが分かるよう、項目のウィンドウではなくここで持つ
  const { busy, run } = useTask();
  const [keyShown, setKeyShown] = useState(false);
  const updateState = useUpdateState();
  const updateAvailable = useAppUpdate().available && appUpdater.isPwa;

  useEffect(() => {
    // 設定を開くたびに最新の情報にする (結果のメッセージは出さない)
    if (open && appUpdater.isPwa) void appUpdater.check();
    if (!open) setKeyShown(false);
  }, [open]);

  return {
    sync: {
      id: 'sync',
      icon: 'sync',
      title: '端末間の同期',
      sub: syncSummary(status),
      bad: PHASES[status.phase].bad,
      body: (
        <SyncPage engine={engine} status={status} busy={busy} run={run} keyShown={keyShown} onShowKey={setKeyShown} />
      ),
    },
    update: {
      id: 'update',
      icon: 'farm',
      title: appUpdater.messages.sectionTitle,
      sub: updateState,
      dot: updateAvailable,
      body: <UpdatePage />,
    },
    hideKey: () => setKeyShown(false),
  };
}

function syncSummary({ phase, lastSyncAt }: SyncStatus): string {
  const { text } = PHASES[phase];
  return phase === 'idle' && lastSyncAt > 0 ? `${text} ${formatDateTime(lastSyncAt)}` : text;
}
