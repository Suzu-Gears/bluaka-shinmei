import { syncEngine } from '../sync/engine';
import SettingsPages from './settings/SettingsPages';
import { useCommonEntries } from './settings/useCommonEntries';

/** イベント周回ソルバー (別のアプリ) */
const SOLVER_URL = 'https://bluaka-event-solver.pages.dev/';

interface Props {
  /** 開いている項目のウィンドウ */
  item: string | null;
  onItem: (id: string | null) => void;
}

/** 設定。項目を選ぶと、その項目だけのウィンドウを開く */
export default function Settings({ item, onItem }: Props) {
  const { sync, version, repair } = useCommonEntries(syncEngine, item);
  return (
    <SettingsPages
      entries={[
        sync,
        version,
        ...repair,
        { id: 'solver', icon: 'target', title: '周回ソルバーを開く', sub: 'ほかのアプリ', href: SOLVER_URL },
      ]}
      item={item}
      onItem={onItem}
    />
  );
}
