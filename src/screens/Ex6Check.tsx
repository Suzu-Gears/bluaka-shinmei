import CheckBox from '../ui/CheckBox';
import { EX6_ELEPH, canEx6 } from '../model/records';
import { setEx6, useStore } from '../store/store';

/** EX スキルの上限を Lv.6 に解放したかのチェック。固有の段階とは別に付ける。対象でない生徒には出さない */
export default function Ex6Check({ student }: { student: string | null }) {
  const done = useStore((s) => (student ? (s.doc.ex6[student]?.v ?? false) : false));
  if (!student || !canEx6(student)) return null;
  return (
    <div className="ex6-check">
      <CheckBox checked={done} onChange={() => setEx6(student, !done)}>
        EXスキルLv.6を解放済み
      </CheckBox>
      <span className="help">神名文字{EX6_ELEPH}個</span>
    </div>
  );
}
