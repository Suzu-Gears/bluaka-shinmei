import { useState } from 'react';
import { fmt } from '../ui/format';
import CheckBox from '../ui/CheckBox';
import NumInput from '../ui/NumInput';
import SectionHead from '../ui/SectionHead';
import Segment from '../ui/Segment';
import Stepper from '../ui/Stepper';
import {
  ELEPH_CHOICES,
  ELEPH_PER_BUY,
  ELEPH_STEP,
  GRADES,
  Grade,
  SHOPS,
  ShopItem,
  canEx6,
  chosenCount,
  elephLabel,
  elephLeft,
  nextNeed,
  reachable,
  shopCountKey,
  shopGradeOf,
  shopTotal,
  soldOut,
} from '../model/records';
import { setLocal, setShopCount, setShopEleph, setShopGrade, useStore } from '../store/store';
import Ex6Check from './Ex6Check';
import GradeText from './GradeText';
import PickSheet from './PickSheet';
import { shopText } from '../text';
// 4KB を超えると別ファイルになるので、ほかのアイコンと同じく埋め込む
import cert from '../assets/cert.svg?inline';
import coin from '../assets/coin.svg?inline';

/** 交換に使うもののアイコン */
const SHOP_MARK = {
  proficiency: <img className="shop-mark cert" src={cert} alt="" />,
  wanted: <img className="shop-mark" src={coin} alt="" />,
};
const SHOP_OPTIONS = SHOPS.map((s) => ({
  value: s.id,
  label: (
    <>
      {SHOP_MARK[s.id]}
      {s.label}
    </>
  ),
}));
const HELD_MAX = ELEPH_CHOICES[ELEPH_CHOICES.length - 1];

/** 熟達証書・指名手配のショップ。毎月の交換を選んで合計を出し、買うたびに生徒ごとの所持数を直す */
export default function ShopScreen() {
  const doc = useStore((s) => s.doc);
  const shopId = useStore((s) => s.local.shop);
  const chosenOnly = useStore((s) => s.local.shopChecked);
  const hideMax = useStore((s) => s.local.shopHideMax);
  const [pickGrade, setPickGrade] = useState<string | null>(null);
  const [pickEleph, setPickEleph] = useState<string | null>(null);
  /** 交換数を打っている品物 */
  const [typing, setTyping] = useState<string | null>(null);

  const shop = SHOPS.find((s) => s.id === shopId) ?? SHOPS[0];
  const countOf = (item: ShopItem) => chosenCount(doc, shop.id, item);
  const isMax = (item: ShopItem) => !!item.student && elephLeft(doc, item.student, shopGradeOf(doc, item.student)) === 0;
  // 「選んだものだけ」でも、交換数を消して打ち直しているあいだと、所持数が足りて交換できなくなったあとは残す
  // (＋ を続けて押している途中で行が消えると、下の生徒の ＋ を押してしまう)
  const isChosen = (item: ShopItem) =>
    countOf(item) > 0 ||
    item.name === typing ||
    (!isMax(item) && (doc.shopCount[shopCountKey(shop.id, item.name)]?.v ?? 0) > 0);
  const items = shop.items.filter((item) => (!chosenOnly || isChosen(item)) && !(hideMax && isMax(item)));
  const total = shopTotal(doc, shop.id, shop.items);

  /** 交換するかのチェックと、値段と個数 */
  const check = (item: ShopItem, count: number, disabled: boolean) => (
    <CheckBox
      checked={count >= item.stock || (count > 0 && 'mixed')}
      label={`${item.name}を交換する`}
      disabled={disabled}
      onChange={() => setShopCount(shop.id, item.name, count >= item.stock ? 0 : item.stock)}
    />
  );
  const amount = (item: ShopItem, count: number) => (
    <div className="rec-count">
      <span>{fmt(item.price)} ×</span>
      <label className={`cell${item.stock > 99 ? ' wide' : ''}`}>
        <NumInput
          value={count}
          onChange={(v) => setShopCount(shop.id, item.name, v)}
          ariaLabel={`${item.name}の交換数`}
          max={item.stock}
          onFocus={() => setTyping(item.name)}
          onBlur={() => setTyping(null)}
        />
      </label>
      <span>/ {fmt(item.stock)}</span>
    </div>
  );

  const studentRow = (item: ShopItem, student: string) => {
    const grade = shopGradeOf(doc, student);
    const held = doc.shopEleph[student]?.v ?? 0;
    const ex = canEx6(student) ? `、EX6${doc.ex6[student]?.v ? '済' : '未'}` : '';
    const gradeName = `${student}の星・固有: ${grade ?? '未設定'}${ex}`;
    // 完凸の生徒は、もう直すところが無いので 1 段にする。段階を選び直せるよう、行を押せるようにしておく
    if (isMax(item)) {
      return (
        <li key={item.name}>
          <button className="rec-row rec-max" onClick={() => setPickGrade(student)} aria-label={`${gradeName}、完凸`}>
            <span className="rec-name">{student}</span>
            <span className="tag">完凸</span>
          </button>
        </li>
      );
    }
    const count = countOf(item);
    // 完凸までの神名文字をもう持っている生徒は交換できない。所持数を減らせば、また選べる
    const enough = soldOut(doc, item) && count === 0;
    const need = nextNeed(doc, student, grade);
    const next = reachable(doc, student, grade, held);
    return (
      <li key={item.name} className="rec-row">
        {check(item, count, enough)}
        <div className="rec-line rec-who">
          <div className="rec-title-box">
            <span className="rec-name">{student}</span>
            {next && (
              <span className="rec-next">
                <GradeText text={shopText.canRaise(next)} />
              </span>
            )}
          </div>
          <button className="btn grade-btn" onClick={() => setPickGrade(student)} aria-label={gradeName}>
            <GradeText text={grade ?? '未設定'} />
          </button>
        </div>
        <div className="rec-line rec-nums">
          {enough ? <span className="help">所持数で足りる</span> : amount(item, count)}
          <Stepper
            className="rec-held"
            label={`${student}の神名文字の所持数`}
            value={held}
            min={0}
            max={HELD_MAX}
            next={(v, dir) => v + dir * ELEPH_STEP}
            onChange={(v) => setShopEleph(student, v)}
            ends={false}
          >
            <button
              type="button"
              onClick={() => setPickEleph(student)}
              aria-label={`${student}の神名文字の所持数を選ぶ (いま${elephLabel(held)}${need ? `、次に上げるには${need}` : ''})`}
            >
              {elephLabel(held)}
              {need && <small>/{need}</small>}
            </button>
          </Stepper>
        </div>
      </li>
    );
  };

  const students = items.filter((it) => it.student);
  const others = items.filter((it) => !it.student);
  return (
    <div className="screen rec-shop">
      <div className="rec-pick">
        <Segment label="ショップ" options={SHOP_OPTIONS} value={shop.id} onChange={(id) => setLocal({ shop: id })} />
        <div className="rec-filter">
          <CheckBox checked={chosenOnly} onChange={() => setLocal({ shopChecked: !chosenOnly })}>
            選んだものだけ
          </CheckBox>
          <CheckBox checked={hideMax} onChange={() => setLocal({ shopHideMax: !hideMax })}>
            完凸を隠す
          </CheckBox>
        </div>
      </div>

      {items.length === 0 && (
        <div className="panel empty">
          <p className="empty-title">{chosenOnly ? shopText.noneChosen : shopText.noneShown}</p>
        </div>
      )}
      {students.length > 0 && (
        <section className="section">
          <SectionHead title={`神名文字（1回で${ELEPH_PER_BUY}個）`} />
          <ul className="panel rec-list">{students.map((item) => studentRow(item, item.student!))}</ul>
        </section>
      )}
      {others.length > 0 && (
        <section className="section">
          <SectionHead title="そのほかの品物" />
          <ul className="panel rec-list">
            {others.map((item) => (
              <li key={item.name} className="rec-row">
                {check(item, countOf(item), false)}
                <span className="rec-name rec-who">{item.name}</span>
                <div className="rec-line rec-nums">{amount(item, countOf(item))}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="rec-sum">
        <div className="rec-sum-in">
          <span className="muted">合計</span>
          <b>
            {SHOP_MARK[shop.id]}
            {fmt(total)}
          </b>
        </div>
      </div>

      <PickSheet<Grade>
        open={pickGrade !== null}
        title={pickGrade ?? ''}
        options={GRADES}
        value={pickGrade ? shopGradeOf(doc, pickGrade) : undefined}
        onPick={(g) => pickGrade && setShopGrade(pickGrade, g)}
        onClose={() => setPickGrade(null)}
      >
        <Ex6Check student={pickGrade} />
      </PickSheet>
      <PickSheet<number>
        open={pickEleph !== null}
        title={pickEleph ? `${pickEleph}の神名文字` : ''}
        options={ELEPH_CHOICES}
        value={pickEleph ? (doc.shopEleph[pickEleph]?.v ?? 0) : undefined}
        label={elephLabel}
        onPick={(n) => pickEleph && setShopEleph(pickEleph, n)}
        onClose={() => setPickEleph(null)}
      />
    </div>
  );
}
