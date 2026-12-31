import { ReactNode, useState } from 'react';
import { HelpText } from '../text';
import Sheet from './Sheet';
import Phrases from './Phrases';

interface Props {
  /** ウィンドウの見出し (何の説明か) */
  title: string;
  /** 説明 (src/text.ts に書く) */
  text?: HelpText;
  /** 段落だけで足りないとき */
  children?: ReactNode;
}

/** 文の並びを、段落・箇条書き・小さな表にする */
export function Paragraphs({ text }: { text: HelpText }) {
  return text.map((t) => {
    if (typeof t === 'string') {
      return (
        <p key={t}>
          <Phrases text={t} />
        </p>
      );
    }
    if ('rows' in t) {
      return (
        <table key={t.columns.join()} className="help-table">
          <thead>
            <tr>
              {t.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map(([head, ...cells]) => (
              <tr key={head}>
                <th scope="row">{head}</th>
                {cells.map((cell, i) => (
                  <td key={i}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    return (
      <div key={t.head} className="help-list">
        <h3>{t.head}</h3>
        <ul>
          {t.list.map((item) => (
            <li key={item}>
              <Phrases text={item} />
            </li>
          ))}
        </ul>
      </div>
    );
  });
}

/** 見出しの横の「?」。押すと、その項目の説明をウィンドウで出す (画面には説明を書かない) */
export default function HelpButton({ title, text, children }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="help-btn"
        onClick={(e) => {
          // 行全体を押せるところに置いても、行の方は開かない
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={`${title}の説明`}
      >
        ?
      </button>
      <Sheet open={open} title={title} onClose={() => setOpen(false)}>
        <div className="help-body">
          {text && <Paragraphs text={text} />}
          {children}
        </div>
      </Sheet>
    </>
  );
}
