/*
 * アカウントの登録と、有効なアカウントのログイン照合に必要なデータの取得を担当する。
 */

import 'server-only';

import { getPostgresClient } from '../../../../infrastructure/postgres';

type AccountName = { username: string };
type AccountCredentials = { id: string; passwordHash: string };

/**
 * アカウントを登録し、同時に登録されたユーザー名の競合も DB の一意性制約で判定する。
 *
 * @param passwordHash 保存用として生成済みの Argon2id ハッシュ。
 * @returns 登録したユーザー名を含む結果。同名の行があれば `undefined`。
 */
export async function insertAccountIfUsernameAvailable(
  username: string,
  passwordHash: string,
): Promise<AccountName | undefined> {
  const sql = getPostgresClient();
  const [account] = await sql<AccountName[]>`
    INSERT INTO accounts (username, password_hash)
    VALUES (${username}, ${passwordHash})
    ON CONFLICT (username) DO NOTHING
    RETURNING username
  `;

  return account;
}

/**
 * ログイン時のパスワード照合とセッション作成に必要なアカウントの情報を取得する。
 *
 * @returns アカウント ID と保存済みハッシュ。名前が未登録またはアカウントが期限切れなら `undefined`。
 */
export async function findActiveAccountByUsername(
  username: string,
): Promise<AccountCredentials | undefined> {
  const sql = getPostgresClient();
  const [account] = await sql<AccountCredentials[]>`
    SELECT id, password_hash AS "passwordHash"
    FROM accounts
    WHERE username = ${username} AND expires_at > CURRENT_TIMESTAMP
  `;

  return account;
}
