/*
 * アカウントの登録・削除と、ログインの照合に必要なデータの取得を担当する。
 */

import 'server-only';

import { getPostgresClient } from '../../../../infrastructure/postgres';
import type { AccountCategory } from '../../contract';

type AccountName = { username: string };
type AccountCredentials = { id: string; passwordHash: string };

/**
 * アカウントを登録し、同時に登録されたユーザー名の競合も DB の一意性制約で判定する。
 *
 * @param passwordHash 保存用として生成済みの Argon2id ハッシュ。
 * @param category 登録時の入力を検証した学習用区分。
 * @returns 登録したユーザー名を含む結果。同名の行があれば `undefined`。
 */
export async function insertAccountIfUsernameAvailable(
  username: string,
  passwordHash: string,
  category: AccountCategory,
): Promise<AccountName | undefined> {
  const sql = getPostgresClient();
  const [account] = await sql<AccountName[]>`
    INSERT INTO accounts (username, password_hash, category)
    VALUES (${username}, ${passwordHash}, ${category})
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

/**
 * 有効なセッションにひも付くアカウントを、関連する全セッションとともに削除する。
 *
 * @param tokenHash セッション Cookie から受け取ったトークンのハッシュ。
 * @returns 削除をコミットした場合は `true`。アカウントやセッションが存在しないか、期限切れの場合は `false`。
 * @throws DB 処理が失敗した場合。トランザクション内で行った変更は一部だけ確定しない。
 */
export async function deleteAccountForValidSession(tokenHash: string): Promise<boolean> {
  const sql = getPostgresClient();

  return sql.begin('isolation level read committed', async (transaction) => {
    // アカウントを先にロックし、同じアカウントの削除とログイン時のセッション作成の順序を決める。
    const [account] = await transaction<{ id: string }[]>`
      SELECT accounts.id
      FROM sessions
      INNER JOIN accounts ON accounts.id = sessions.account_id
      WHERE sessions.token_hash = ${tokenHash}
      FOR UPDATE OF accounts
    `;
    if (!account) {
      return false;
    }

    // アカウントを待っている間にログアウトしていた場合は、セッションを取得できず削除に進まない。
    const [session] = await transaction<{ token_hash: string }[]>`
      SELECT token_hash
      FROM sessions
      WHERE token_hash = ${tokenHash} AND account_id = ${account.id}
      FOR UPDATE
    `;
    if (!session) {
      return false;
    }

    // ロック待ちで期限を過ぎた場合も拒否できるよう、両方の期限を削除文の開始時刻で照合する。
    // 外部キーの ON DELETE CASCADE により、対象の全セッションも同じトランザクションで削除される。
    const [deletedAccount] = await transaction<{ id: string }[]>`
      DELETE FROM accounts
      USING sessions
      WHERE accounts.id = sessions.account_id
        AND accounts.id = ${account.id}
        AND sessions.token_hash = ${session.token_hash}
        AND accounts.expires_at > statement_timestamp()
        AND sessions.expires_at > statement_timestamp()
      RETURNING accounts.id
    `;

    return deletedAccount !== undefined;
  });
}
