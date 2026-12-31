import SettingsPages from './settings/SettingsPages';
import { useCommonEntries } from './settings/useCommonEntries';
import { syncEngine } from '../sync/engine';

/** 設定で開く所。index は目次 */
export type SettingsPage = 'index' | 'sync' | 'update';

/** イベント周回ソルバー (別のアプリ) */
const SOLVER_URL = 'https://bluaka-event-solver.pages.dev/';

interface Props {
  /** 開く所。null なら閉じている */
  page: SettingsPage | null;
  onClose: () => void;
}

/** 設定。目次から選ぶ */
export default function SettingsSheet({ page, onClose }: Props) {
  const { sync, update, hideKey } = useCommonEntries(syncEngine, page !== null);
  return (
    <SettingsPages
      entries={[
        sync,
        update,
        { id: 'solver', icon: 'target', title: '周回ソルバーを開く', sub: 'ほかのアプリ', href: SOLVER_URL },
      ]}
      page={page}
      onClose={onClose}
      onLeave={hideKey}
    />
  );
}
