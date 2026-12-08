/*
 * セッションの作成・照合・失効と、有効なセッションに対応する区分での集計に必要な DB 操作を提供する。
 * 照合では、セッションと関連アカウントの両方の期限を DB の時刻で判定する。
 */

import 'server-only';

import { getPostgresClient } from '../../../../infrastructure/postgres';
import type { AccountCategory } from '../../contract';

/** 有効なセッションに対応する本人の名前と区分。 */
type AuthenticatedAccount = { username: string; category: AccountCategory };

/** 本人の区分と、集計を許可できた場合に Postgres.js から文字列で受け取る COUNT の値。 */
type ActiveAccountCountRow = { category: AccountCategory; count: string | null };

/** 認可処理に渡す本人の区分と、数値に変換した件数。 */
type ActiveAccountCountLookupResult = { category: AccountCategory; count: number | null };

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
): Promise<AuthenticatedAccount | undefined> {
  const sql = getPostgresClient();
  const [account] = await sql<AuthenticatedAccount[]>`
    SELECT accounts.username, accounts.category
    ${fromValidSessionAccount(sql, tokenHash)}
  `;

  return account;
}

/**
 * 本人区分の照合と、有効アカウント数の集計を同じ DB の状態で行う。
 *
 * @param tokenHash Cookie から受け取ったトークンのハッシュ。
 * @param requestedCategory 取得先の区分。未定義の区分を受け取った場合は `null`。
 * @returns 有効な本人の区分と集計結果。取得先を許可できない場合の件数は `null`、有効な組がなければ `undefined`。
 */
export async function findActiveAccountCountForValidSession(
  tokenHash: string,
  requestedCategory: AccountCategory | null,
): Promise<ActiveAccountCountLookupResult | undefined> {
  const sql = getPostgresClient();
  // 集計元を accounts に限定し、セッションを複数持つアカウントも 1 件として数える。
  const [row] = await sql<ActiveAccountCountRow[]>`
    SELECT accounts.category,
      CASE WHEN accounts.category = ${requestedCategory} THEN (
        SELECT COUNT(*)
        FROM accounts AS active_accounts
        WHERE active_accounts.category = accounts.category
          AND active_accounts.expires_at > CURRENT_TIMESTAMP
      ) END AS count
    ${fromValidSessionAccount(sql, tokenHash)}
  `;

  if (!row) {
    return undefined;
  }

  return { category: row.category, count: row.count === null ? null : Number(row.count) };
}

/** 本人情報の取得と区分別集計で、セッションとアカウントの有効性の条件をそろえる。 */
function fromValidSessionAccount(sql: ReturnType<typeof getPostgresClient>, tokenHash: string) {
  return sql`
    FROM sessions
    INNER JOIN accounts ON accounts.id = sessions.account_id
    WHERE sessions.token_hash = ${tokenHash}
      AND sessions.expires_at > CURRENT_TIMESTAMP
      AND accounts.expires_at > CURRENT_TIMESTAMP
  `;
}

export async function deleteSessionByTokenHash(tokenHash: string): Promise<void> {
  const sql = getPostgresClient();
  // アカウント全体を条件にすると、別のブラウザで発行されたセッションも失効する。
  await sql`
    DELETE FROM sessions WHERE token_hash = ${tokenHash}
  `;
}
