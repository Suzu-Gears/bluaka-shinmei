# ブルアカ 神名文字カウンター

Blue Archive の神名文字の所持数と、生徒の育成状況（★・固有）を記録する PWA です。ショップの購入計画や、神秘解放に必要な神名のカケラの数の計算もできます。

個人が作った非公式のツールで、Blue Archive の開発・運営会社とは関係ありません。

| タブ | 内容 |
|---|---|
| ショップ | 熟達証書と指名手配で交換する品物を選ぶと、必要な数を合計する。生徒ごとの★と神名文字の所持数も記録する |
| Hard | Hard で神名文字が出る生徒の★を記録し、次の★までに必要な数を出す。生徒ごとにも、ステージごとにも見られる |
| 計算 | 今の★と所持数から、目標の★までに必要な神名のカケラの数を出す |

- 変更は上部の「元に戻す」ボタンで取り消せます
- 記録は端末に保存し、オフラインでも使えます。同期コードを発行すると、複数の端末で同期できます
- ホーム画面に追加すると、アプリとして開けます

イベントの周回数の計算は、別のアプリ「[イベント周回ソルバー](https://github.com/Suzu-Gears/bluaka_event_solver)」にあります。
同期コードとデータは、アプリごとに別です。

## 生徒とショップの一覧

`src/data/` に置いています。ゲームの更新で変わったら作り直し、差分を確かめてからコミットします。

```bash
npm run data
```

| ファイル | 内容 | もと |
|---|---|---|
| `hard.json` | Hard の各ステージで神名文字が出る生徒 | [SchaleDB](https://schaledb.com/) |
| `shops.json` | ショップの品物・単価・在庫 | [ブルーアーカイブ 攻略 Wiki](https://bluearchive.wikiru.jp/) |
| `ex6.json` | EX スキルを Lv.6 にできる生徒 | 手で足す |

## 同期 (Cloudflare D1)

- 端末内 (localStorage) が常に正で、同期は裏で追いかけます
- 記録は項目ごとに書いた時刻を持ち、端末をまたいだら新しい方を採ります ([`src/model/records.ts`](src/model/records.ts))
- 保存は版番号で衝突を検出し、ほかの端末が先に保存していたら、まとめ直してから保存します
- 同期コードはサーバーが発行する 80bit のランダムな文字列です。D1 には SHA-256 のハッシュだけを保存します
- 同期コードは `Authorization` ヘッダーで送り、URL には載せません
- 間違った同期コードが 1 つの IP から 10 分に 20 回続くとブロック、発行は 1 時間に 10 回・1 日に 20 回まで (IPv6 は /64 で 1 つと数える)
- 環境変数 `SYNC_INVITE` を設定すると、同期コードの発行にその招待コードが必要になります

サーバーの処理は [`functions/api/sync/[[path]].ts`](functions/api/sync/[[path]].ts) と [`server/sync.ts`](server/sync.ts) です。

### セットアップ (最初の 1 回だけ)

```bash
npx wrangler login
```

```bash
npx wrangler d1 create bluaka-shinmei-sync
```

1. Cloudflare ダッシュボード → Workers & Pages → このプロジェクト → Settings → Bindings → Add →
   **D1 database**。Variable name を **`DB`**、D1 database に作ったデータベースを選ぶ
   (Production と Preview の両方)
2. 再デプロイする。テーブルは最初のリクエストで自動的に作られます

## 開発

Node.js 22 以上を使います。

```bash
npm ci
```

```bash
npm run dev
```

同期 API も手元で動かすときは、ビルドしてから wrangler で起動します。`npm run dev` の `/api` はこちらに転送されます。

```bash
npm run build && npm run dev:api
```

```bash
npm test
```

| 場所 | 内容 |
|---|---|
| `src/text.ts` | 画面に出る文。短いボタン名や見出しは使う場所に書く |
| `src/model/` | 記録の型と計算 |
| `src/store/` | 状態・端末への保存・元に戻す |
| `src/sync/` | 同期 |
| `src/update/` | アプリの更新 (pwa-app-update を呼ぶところ) |
| `src/screens/` | タブごとの画面 |
| `src/sheets/` | 設定の画面と、項目ごとのウィンドウ |
| `src/ui/` | 共通の部品 (数字の入力・ウィンドウ・知らせなど) |
| `src/styles/` | 見た目。入口は [`src/App.css`](src/App.css)。色・寸法は [`tokens.css`](src/styles/tokens.css) の変数にまとめる |

### 書体

[aomaru](https://github.com/Suzu-Gears/aomaru) を使います。英数字は Aomaru の Medium、漢字とかなは Aomaru JP です。
[`tools/build-fonts.py`](tools/build-fonts.py) で、先に読む分 (`src/styles/aomaru-jp-core.woff2`) と、
その字が画面に出たときだけ読む分 (`public/fonts/`) に分けています。
画面の文言や一覧を変えたときと、aomaru の版を上げたときに作り直します。

```bash
pip install fonttools brotli
```

```bash
python3 tools/build-fonts.py
```

書体のライセンスは、Aomaru が GUST Font License、Aomaru JP が Apache License 2.0 です。`public/fonts/` に置いています
(`src/styles/aomaru-jp-core.woff2` も Aomaru JP です)。

### アイコン

[`tools/icon.html`](tools/icon.html) がアプリのアイコンの元の絵です。大きさごとの撮り方は、ファイルの先頭に書いています。
[`tools/og-image.html`](tools/og-image.html) は、リンクを貼ったときに出る画像 (`public/og-image.png`) の元です。
画面の中のアイコン (`src/assets/` の SVG) は、ゲームの絵に寄せて図形で描き起こしたものです。

## デプロイ (Cloudflare Pages)

| 設定項目 | 値 |
|---|---|
| ビルドコマンド | `npm run build` |
| 出力ディレクトリ | `dist` |
| Node.js バージョン | `22` 以上 |

`production` ブランチへのプッシュで本番に、`develop` ブランチへのプッシュで確認用の URL に自動でデプロイされます。

## ライセンス

コードは [MIT License](LICENSE) です。次のものは含みません。

- 書体: 上の「書体」のとおり、それぞれのライセンスに従います
- Blue Archive の名称と、ゲームの絵に寄せて描いたアイコン (`src/assets/`・`public/icons/`・`public/favicon.png`・`public/og-image.png`): ゲームの権利は、その権利者にあります

使っているライブラリのライセンス文は [`public/licenses.txt`](public/licenses.txt) にまとめています。
