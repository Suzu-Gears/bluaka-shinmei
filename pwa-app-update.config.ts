import type { AppUpdateConfig } from 'pwa-app-update';

/**
 * PWA の更新の設定 (pwa-app-update)。
 * Vite プラグイン (vite.config.ts) とページ側 (src/update/appUpdate.ts) の両方がこれを読む。
 *
 * - 画面を動かすファイルはアプリシェルとして先読みし、更新で入れ替える。
 *   public/ に置くものを増やしたら、オフラインでも要るものは shell に足す
 * - fonts/ は書体のうち、いつもは使わない字 (tools/build-fonts.py)。先読みはせず、
 *   画面に出た分だけ残す
 * - 同期 API (/api/) は SW を通さない
 * - appId と cacheName を変えると、端末のキャッシュと試行記録を失う
 */
export const appUpdateConfig: AppUpdateConfig = {
  appId: 'bluaka-shinmei',
  cacheName: 'bluaka-shinmei-v1',
  shell: { prefixes: ['assets/', 'icons/'], paths: ['favicon.png', 'manifest.webmanifest'] },
  keepAssets: { prefixes: ['fonts/'] },
  passthrough: { prefixes: ['api/'] },
};
