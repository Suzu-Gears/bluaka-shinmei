import CheckBox from '../ui/CheckBox';
import Phrases from '../ui/Phrases';
import { EX6_ELEPH, canEx6 } from '../model/records';
import { setEx6, useStore } from '../store/store';

/** EX スキルの上限を Lv.6 に解放したかのチェック (その後に素材で Lv.6 へ成長させたかは問わない)。固有の段階とは別に付ける。対象でない生徒には出さない */
export default function Ex6Check({ student }: { student: string | null }) {
  const done = useStore((s) => (student ? (s.doc.ex6[student]?.v ?? false) : false));
  if (!student || !canEx6(student)) return null;
  return (
    <div className="ex6-check">
      <CheckBox checked={done} onChange={() => setEx6(student, !done)}>
        <span>
          <Phrases text="EXスキルの上限をLv.6に解放済み" />
          <span className="ex6-cost">神名文字{EX6_ELEPH}個を使用</span>
        </span>
      </CheckBox>
    </div>
  );
}
