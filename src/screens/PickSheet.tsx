import { ReactNode } from 'react';
import Sheet from '../ui/Sheet';
import GradeText from './GradeText';

interface Props<T extends string | number> {
  open: boolean;
  title: string;
  /** 題の下に出す短い字 (「Hard 5・12」) */
  note?: string;
  options: readonly T[];
  value: T | undefined;
  label?: (v: T) => string;
  onPick: (v: T) => void;
  onClose: () => void;
  /** 選択肢の下に足す部品 */
  children?: ReactNode;
}

/** 決まった選択肢から 1 つ選ぶ窓 (固有の段階・神名文字の所持数) */
export default function PickSheet<T extends string | number>({
  open,
  title,
  note,
  options,
  value,
  label = String,
  onPick,
  onClose,
  children,
}: Props<T>) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {note && <p className="pick-note muted">{note}</p>}
      <div className="pick-grid" role="radiogroup" aria-label={title}>
        {options.map((o) => (
          <button
            key={String(o)}
            className="chip"
            role="radio"
            aria-checked={o === value}
            onClick={() => {
              onPick(o);
              onClose();
            }}
          >
            <GradeText text={label(o)} />
          </button>
        ))}
      </div>
      {children}
    </Sheet>
  );
}
