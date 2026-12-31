import blueStar from '../assets/star-b.svg';
import yellowStar from '../assets/star-y.svg';

const GRADE = /((?:星|固有)[1-4])/;

/** 「星3」は黄色い★を 3 つ、「固有2」は水色の★を 2 つ。inside は、★ 1 つの中に数を書く形 (幅の狭い所で使う) */
function Stars({ grade, inside }: { grade: string; inside: boolean }) {
  const blue = grade.startsWith('固有');
  const n = Number(grade.slice(-1));
  const src = blue ? blueStar : yellowStar;
  return (
    <span className={`stars${blue ? ' blue' : ''}${inside ? ' inside' : ''}`} role="img" aria-label={grade}>
      {inside ? (
        <>
          <img src={src} alt="" />
          <span aria-hidden>{n}</span>
        </>
      ) : (
        Array.from({ length: n }, (_, i) => <img key={i} src={src} alt="" />)
      )}
    </span>
  );
}

/** 文の中の「星3」「固有2」を★の絵にして出す。読み上げでは元の言葉のまま読む */
export default function GradeText({ text, inside = false }: { text: string; inside?: boolean }) {
  return text
    .split(GRADE)
    .map((part, i) => (i % 2 ? <Stars key={i} grade={part} inside={inside} /> : part));
}
