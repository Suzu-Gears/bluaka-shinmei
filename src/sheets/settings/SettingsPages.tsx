import { ReactNode, useEffect, useState } from 'react';
import Icon, { IconName } from '../../ui/Icon';
import Sheet from '../../ui/Sheet';

export interface SettingsEntry {
  id: string;
  icon: IconName;
  title: string;
  /** いまの状態か、何ができるか */
  sub: string;
  /** うまくいっていない (赤くする) */
  bad?: boolean;
  /** 知らせがある */
  dot?: boolean;
  /** 開くウィンドウの中身 */
  body?: ReactNode;
  /** ウィンドウの代わりに開くページ */
  href?: string;
}

interface Props {
  entries: SettingsEntry[];
  /** 開く所 ('index' は目次)。null なら閉じている。目次を通さずに項目を開いたときは、× で設定ごと閉じる */
  page: string | null;
  onClose: () => void;
  /** 項目のウィンドウを閉じたとき */
  onLeave: () => void;
}

/** 設定の目次。選ぶと、その項目だけのウィンドウを重ねて開く */
export default function SettingsPages({ entries, page, onClose, onLeave }: Props) {
  const [picked, setPicked] = useState<string | null>(null);

  const closePage = () => {
    setPicked(null);
    onLeave();
    if (page !== 'index') onClose();
  };

  // 項目の中の操作で設定ごと閉じたときも、次は目次から開く
  useEffect(() => {
    if (page === null) setPicked(null);
  }, [page]);

  const current = entries.find((e) => e.body && e.id === (page === 'index' ? picked : page));
  return (
    <>
      <Sheet open={page === 'index'} title="設定" onClose={onClose}>
        <div className="list">
          {entries.map((e) => {
            const className = `list-row${e.bad ? ' bad' : ''}`;
            const row = (
              <>
                <span className="badge-host">
                  <Icon name={e.icon} size={26} />
                  {e.dot && <span className="badge-dot" aria-hidden />}
                </span>
                <span className="main">
                  <span className="title">{e.title}</span> <span className="sub">{e.sub}</span>
                </span>
                <Icon name="right" size={18} strokeWidth={3} />
              </>
            );
            return e.href ? (
              <a key={e.id} className={className} href={e.href}>
                {row}
              </a>
            ) : (
              <button key={e.id} className={className} onClick={() => setPicked(e.id)}>
                {row}
              </button>
            );
          })}
        </div>
      </Sheet>
      {current && page !== null && (
        <Sheet key={current.id} open title={current.title} onClose={closePage}>
          {current.body}
        </Sheet>
      )}
    </>
  );
}
