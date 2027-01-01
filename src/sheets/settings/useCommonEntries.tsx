import { useEffect, useState } from 'react';
import { formatDateTime } from '../../model/time';
import type { SyncEngine, SyncStatus } from '../../sync/createEngine';
import { appUpdater } from '../../update/appUpdate';
import { useAppUpdate } from '../../update/useAppUpdate';
import type { SettingsEntry } from './SettingsPages';
import RepairPage, { useCanRepair } from './RepairPage';
import SyncPage, { PHASES } from './SyncPage';
import VersionPage from './VersionPage';
import { useSettingsOpen } from './settingsNav';
import { useTask } from './useTask';

interface CommonEntries {
  sync: SettingsEntry;
  version: SettingsEntry;
  /** 困ったとき。要らないときは空 */
  repair: SettingsEntry[];
}

/** どのアプリの設定にもある項目 (同期・バージョン・困ったとき) */
export function useCommonEntries(engine: SyncEngine, item: string | null): CommonEntries {
  const status = engine.useSyncStatus();
  // 通信中に閉じて開き直しても続きが分かるよう、項目のウィンドウではなくここで持つ
  const { busy, run } = useTask();
  const [keyShown, setKeyShown] = useState(false);
  const canRepair = useCanRepair();
  const { available, offered, versionNote } = useAppUpdate();

  // 設定を開くたびに最新の情報にする (結果のメッセージは出さない)
  const open = useSettingsOpen() || item !== null;
  useEffect(() => {
    if (open && appUpdater.isPwa) void appUpdater.check();
  }, [open]);

  // 開き直したときに、同期コードが見えたままにならないように
  useEffect(() => {
    if (item === null) setKeyShown(false);
  }, [item]);

  return {
    sync: {
      id: 'sync',
      icon: 'sync',
      title: '同期',
      sub: syncSummary(status),
      bad: PHASES[status.phase].bad,
      body: (
        <SyncPage engine={engine} status={status} busy={busy} run={run} keyShown={keyShown} onShowKey={setKeyShown} />
      ),
    },
    version: {
      id: 'version',
      icon: 'farm',
      title: 'バージョン',
      sub: versionNote,
      // 更新があるときは上に知らせが出る。出ない通常のタブでだけ、ここに印を付ける
      dot: available && !offered,
      body: <VersionPage />,
    },
    repair: canRepair
      ? [{ id: 'repair', icon: 'help', title: '困ったとき', sub: 'キャッシュクリア', body: <RepairPage /> }]
      : [],
  };
}

function syncSummary({ phase, lastSyncAt }: SyncStatus): string {
  const { text } = PHASES[phase];
  return phase === 'idle' && lastSyncAt > 0 ? `${text} ${formatDateTime(lastSyncAt)}` : text;
}
