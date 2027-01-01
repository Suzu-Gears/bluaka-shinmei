import { useState } from 'react';
import { fmt } from '../ui/format';
import CheckBox from '../ui/CheckBox';
import HelpButton from '../ui/HelpButton';
import SectionHead from '../ui/SectionHead';
import Segment from '../ui/Segment';
import Stepper from '../ui/Stepper';
import {
  BOUGHT_MAX,
  CALC_STEPS,
  MAX_GRADE,
  PRICE_MAX,
  PRICE_SPAN,
  boughtFromPrice,
  elephBetween,
  kakeraNeeded,
  priceFromBought,
} from '../model/records';
import GradeText from './GradeText';
import { CalcInput, setLocal, useStore } from '../store/store';
import { calcText } from '../text';

const INPUTS: readonly { value: CalcInput; label: string }[] = [
  { value: 'total', label: '累計' },
  { value: 'price', label: '単価' },
];
const PRICES = Array.from({ length: PRICE_MAX }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));

/**
 * 神名のカケラの計算。今の段階 (行) から目標の段階 (列) まで上げるのに要る神名のカケラを表で出す。
 * EX スキル Lv.6 の対象の生徒はまだ少ないので、EX6 の列と行はチェックを入れたときだけ出す。
 * 生徒は選ばず、入れた数も覚えない (その場で数を入れて見るだけ)
 */
export default function CalcScreen() {
  const [held, setHeld] = useState(0);
  /** 最初は、単価がいちばん高い (必要なカケラがいちばん多い) 状態で見せる */
  const [bought, setBought] = useState(BOUGHT_MAX);
  const [ex6, setEx6] = useState(false);
  const input = useStore((s) => s.local.calcBy);
  /** 覚えておくのは累計だけ。単価と購入可能数は累計から出す (入れ方を切り替えても数が変わらない) */
  const { price, left } = priceFromBought(bought);
  const steps = ex6 ? CALC_STEPS : CALC_STEPS.filter((s) => s !== 'EX6');
  const targets = steps.slice(1);
  /** 表の端から端までに要る神名文字。所持数はこれより多くても結果が変わらない */
  const heldMax = (withEx6: boolean) => elephBetween('星1', withEx6 ? 'EX6' : MAX_GRADE);
  const toggleEx6 = () => {
    setEx6(!ex6);
    setHeld(Math.min(held, heldMax(!ex6)));
  };

  return (
    <div className="screen">
      <section className="section">
        <SectionHead title="所持数と購入状況" />
        <div className="panel calc-inputs">
          <div className="calc-row calc-held">
            <span>神名文字の所持数</span>
            {/* 上限は表の都合で決めた数なので、MIN / MAX は出さない */}
            <Stepper
              label="神名文字の所持数"
              value={held}
              min={0}
              max={heldMax(ex6)}
              ends={false}
              onChange={setHeld}
            />
          </div>
          <div className="calc-field">
            <div className="calc-label">
              <span className="calc-name">
                カケラでの購入
                <HelpButton title="カケラでの購入" text={calcText.boughtHelp} />
              </span>
              <Segment
                label="カケラでの購入の入力方法"
                options={INPUTS}
                value={input}
                onChange={(v) => setLocal({ calcBy: v })}
              />
            </div>
            {input === 'total' ? (
              <Stepper label="カケラで買った神名文字の累計" value={bought} min={0} max={BOUGHT_MAX} onChange={setBought} />
            ) : (
              <>
                <div className="calc-row">
                  <span>単価</span>
                  <Segment
                    label="単価"
                    options={PRICES}
                    value={String(price)}
                    onChange={(v) => setBought(boughtFromPrice(Number(v), left))}
                  />
                </div>
                {left === null ? (
                  <div className="calc-row">
                    <span>購入可能数</span>
                    <span className="calc-nolimit">上限なし</span>
                  </div>
                ) : (
                  <div className="calc-left">
                    <span>購入可能数</span>
                    <Stepper
                      label="購入可能数"
                      value={left}
                      min={1}
                      max={PRICE_SPAN}
                      onChange={(v) => setBought(boughtFromPrice(price, v))}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHead
          title="必要な神名のカケラ"
          help={<HelpButton title="必要な神名のカケラ" text={calcText.needHelp} />}
        />
        <div className="rec-filter">
          <CheckBox checked={ex6} onChange={toggleEx6}>
            EX6も表示
          </CheckBox>
        </div>
        <div className={`panel calc-panel${ex6 ? ' ex6' : ''}`}>
          <div className="calc-wrap">
            <table className="calc-table">
              <thead>
                <tr>
                  <th className="calc-now" scope="col" rowSpan={2}>
                    現在
                  </th>
                  <th className="calc-goal" scope="colgroup" colSpan={targets.length}>
                    目標
                  </th>
                </tr>
                <tr>
                  {targets.map((g) => (
                    <th key={g} scope="col">
                      <GradeText text={g} inside />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {steps.slice(0, -1).map((from, i) => (
                  <tr key={from}>
                    <th scope="row">
                      <GradeText text={from} />
                    </th>
                    {targets.map((to, k) => {
                      if (k < i) return <td key={to} />;
                      const n = kakeraNeeded(from, to, held, bought);
                      return (
                        <td key={to} className={n === 0 ? 'zero' : undefined}>
                          {fmt(n)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
