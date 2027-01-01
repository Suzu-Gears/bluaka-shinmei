const PATHS: Record<string, string> = {
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
  farm: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5',
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  // 歯車は、太さの違う線を組み合わせるので、下で別に描く
  gear: '',
  cloudOff: 'M3 3l18 18M8.5 6.3A6 6 0 0 1 18 8.5a4.5 4.5 0 0 1 2.3 8.4M16 18H7a4.5 4.5 0 0 1-1.4-8.8',
  right: 'M9 5l7 7-7 7',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.3 9.4a2.8 2.8 0 1 1 4.2 2.5c-1 .6-1.5 1.1-1.5 2.1M12 17h.01',
  // 設定の画面の戻るボタン
  back: 'M22.5 12h-21M9.2 4.3 1.5 12l7.7 7.7',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4.5 3.5l15 17',
  plus: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  close: 'M5 5l14 14M19 5 5 19',
  // 設定の目次の絵。上のバーの雲 (SOLID) と違い、線だけで描く
  sync: 'M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.6a4 4 0 0 1-.5 7.9z',
  shop: 'M5 8h14l1 12H4zM8.5 8a3.5 3.5 0 0 1 7 0',
  flag: 'M6 21V4M6 4h12l-3 4.5 3 4.5H6',
  calc: 'M5 3h14v18H5zM8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01',
};

/** 塗りつぶしの絵 (ゲームのボタンの絵と同じ作り)。重ねた形は、くり抜きになる */
const SOLID: Record<string, string> = {
  cloud: 'M7 19.5a5.5 5.5 0 0 1-.9-10.9 6.6 6.6 0 0 1 12.7 1.3A4.9 4.9 0 0 1 18 19.5z',
  cloudOk: 'M7 19.5a5.5 5.5 0 0 1-.9-10.9 6.6 6.6 0 0 1 12.7 1.3A4.9 4.9 0 0 1 18 19.5zM7.6 14.3 9.2 12.7 11 14.5 14.9 10.6 16.5 12.2 11 17.7z',
  cloudErr: 'M7 19.5a5.5 5.5 0 0 1-.9-10.9 6.6 6.6 0 0 1 12.7 1.3A4.9 4.9 0 0 1 18 19.5zM10.9 8.3h2.2v5.4h-2.2zM10.9 15.2h2.2v2.2h-2.2z',
  key: 'M8 6a6 6 0 1 0 5.65 8H15v3h3.4v-3H22v-4h-8.35A6 6 0 0 0 8 6zm0 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  copy: 'M4 2h11a1.5 1.5 0 0 1 1.5 1.5V5H9a3 3 0 0 0-3 3v9.5H4A1.5 1.5 0 0 1 2.5 16V3.5A1.5 1.5 0 0 1 4 2zM9.5 7h10A1.5 1.5 0 0 1 21 8.5v12a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 8 20.5v-12A1.5 1.5 0 0 1 9.5 7z',
};

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
}

const TEETH = [0, 45, 90, 135, 180, 225, 270, 315];

export default function Icon({ name, size = 20, className, strokeWidth = 2 }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {name === 'gear' ? (
        <g strokeLinecap="butt">
          <circle cx="12" cy="12" r="6" strokeWidth="4.5" />
          {TEETH.map((a) => (
            <path key={a} d="M12 .8v3.4" strokeWidth="5" transform={`rotate(${a} 12 12)`} />
          ))}
        </g>
      ) : name in SOLID ? (
        <path d={SOLID[name]} fill="currentColor" fillRule="evenodd" stroke="none" />
      ) : (
        <path d={PATHS[name]} />
      )}
    </svg>
  );
}
