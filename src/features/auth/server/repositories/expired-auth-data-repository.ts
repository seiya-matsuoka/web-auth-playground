/*
 * アカウントとセッションの期限切れデータを一つのトランザクションで削除する。
 */

import 'server-only';

import { getPostgresClient } from '../../../../infrastructure/postgres';

/**
 * 削除処理同士の同時実行を避け、期限に達したアカウントとセッションを削除する。
 *
 * @throws ロック待ちの上限超過や、それ以外の DB 処理の失敗。
 */
export async function deleteExpiredAuthData(): Promise<void> {
  const sql = getPostgresClient();

  await sql.begin('isolation level read committed', async (transaction) => {
    // プロジェクトの固定値と Issue 番号を組み合わせ、別インスタンスでも同じロックを使う。
    const [lock] = await transaction<{ acquired: boolean }[]>`
      SELECT pg_try_advisory_xact_lock(5718352, 6) AS acquired
    `;
    if (!lock?.acquired) {
      return;
    }

    // 通常処理のロックを長く待つ場合は、削除側を中断して次の利用時に回す。
    await transaction`SET LOCAL lock_timeout = '1s'`;

    // アカウントの関連セッションは外部キーで消え、残ったものを同じ基準時刻で判定する。
    await transaction`
      DELETE FROM accounts
      WHERE expires_at <= CURRENT_TIMESTAMP
    `;
    await transaction`
      DELETE FROM sessions
      WHERE expires_at <= CURRENT_TIMESTAMP
    `;
  });
}
