/*
 * セッションの作成・照合・失効に必要な DB 操作を提供する。
 * 照合では、セッションと関連アカウントの両方の期限を DB の時刻で判定する。
 */

import 'server-only';

import { getPostgresClient } from '../../../../infrastructure/postgres';
import type { CurrentAccountResponse } from '../../contract';

/**
 * パスワード照合後にアカウントの有効性を再確認してセッションを作成する。
 *
 * @param accountId パスワードの照合を終えたアカウントの ID。
 * @param tokenHash 発行したトークンから作った DB 照合用のハッシュ。
 * @returns 保存できた場合は `true`。アカウントが削除済みまたは期限切れなら `false`。
 */
export async function createSessionForActiveAccount(
  accountId: string,
  tokenHash: string,
): Promise<boolean> {
  const sql = getPostgresClient();
  // パスワードのハッシュ照合中にアカウントの期限を過ぎた場合は、セッションを作成しない。
  // INSERT と同じ文で行をロックし、外部キーが参照するアカウントが途中で削除されないようにする。
  const [session] = await sql<{ account_id: string }[]>`
    INSERT INTO sessions (token_hash, account_id)
    SELECT ${tokenHash}, id
    FROM accounts
    WHERE id = ${accountId} AND expires_at > CURRENT_TIMESTAMP
    FOR KEY SHARE
    RETURNING account_id
  `;

  return session !== undefined;
}

/**
 * セッションとアカウントの有効性を確認し、対応する本人情報を取得する。
 *
 * @param tokenHash Cookie から受け取ったトークンのハッシュ。
 * @returns 有効な組み合わせに対応するユーザー名と現在の区分。条件を満たす行がなければ `undefined`。
 */
export async function findAccountForValidSession(
  tokenHash: string,
): Promise<CurrentAccountResponse | undefined> {
  const sql = getPostgresClient();
  // 両方の期限を同じ SQL の時刻で評価する。
  const [account] = await sql<CurrentAccountResponse[]>`
    SELECT accounts.username, accounts.category
    FROM sessions
    INNER JOIN accounts ON accounts.id = sessions.account_id
    WHERE sessions.token_hash = ${tokenHash}
      AND sessions.expires_at > CURRENT_TIMESTAMP
      AND accounts.expires_at > CURRENT_TIMESTAMP
  `;

  return account;
}

export async function deleteSessionByTokenHash(tokenHash: string): Promise<void> {
  const sql = getPostgresClient();
  // アカウント全体を条件にすると、別のブラウザで発行されたセッションも失効する。
  await sql`
    DELETE FROM sessions WHERE token_hash = ${tokenHash}
  `;
}
