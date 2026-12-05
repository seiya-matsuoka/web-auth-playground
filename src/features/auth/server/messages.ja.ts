/*
 * 認可に成功したときに返す学習用メモなど、サーバー専用の固定文言を定義する。
 */

import 'server-only';

export const authServerMessages = {
  categorySample: {
    aGuide: '区分 A の演習では、登録した区分が本人情報に表示されることを確認する。',
    aHint: '取得先を区分 B に変更し、練習ヒントを押して HTTP 403 を確認する。',
    bGuide: '区分 B の演習では、取得先を変えてボタンの状態を見比べる。',
    bHint: '取得先を区分 A に変更し、利用案内のボタンが無効になることを確認する。',
  },
};
