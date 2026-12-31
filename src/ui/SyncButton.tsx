import type { SyncPhase, SyncStatus } from '../sync/createEngine';
import Icon, { IconName } from './Icon';
import { syncText } from '../text';

type ShownPhase = Exclude<SyncPhase, 'off'>;

const SYNC_ICON: Record<ShownPhase, IconName> = {
  idle: 'cloudOk',
  syncing: 'cloud',
  error: 'cloudErr',
  offline: 'cloudOff',
  unauthorized: 'cloudErr',
};

/** 上のバーの同期の状態。同期を使っていないときは出さない (斜線の雲がエラーに見えるので) */
export default function SyncButton({ status, onClick }: { status: SyncStatus; onClick: () => void }) {
  if (status.phase === 'off') return null;
  return (
    <button
      className="icon-btn sync-btn"
      data-phase={status.phase}
      onClick={onClick}
      // アイコンだけでは状態が伝わらないので、読み上げにも出す
      aria-label={`同期: ${syncText.phase[status.phase]} (同期の設定を開く)`}
      title={syncText.phase[status.phase]}
    >
      <Icon name={SYNC_ICON[status.phase]} size={26} />
    </button>
  );
}
