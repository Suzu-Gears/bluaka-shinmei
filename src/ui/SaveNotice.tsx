import { useStore } from '../store/store';
import { saveText } from '../text';
import Phrases from './Phrases';

/** 端末に保存できないときの知らせ。直るまで残す */
export default function SaveNotice({ synced }: { synced: boolean }) {
  if (!useStore((s) => s.saveFailed)) return null;
  return (
    <div className="notice error save-notice" role="alert">
      <p>
        <Phrases text={synced ? saveText.failedSynced : saveText.failed} />
      </p>
    </div>
  );
}
