/*
 * アカウントの登録・区分変更・削除と、ログインの照合に必要なデータの取得を担当する。
 */

import 'server-only';

import type { TransactionSql } from 'postgres';

import { getPostgresClient } from '../../../../infrastructure/postgres';
import type { AccountCategory } from '../../contract';

type AccountName = { username: string };
type AccountCredentials = { id: string; passwordHash: string };

/** 書き込みを依頼した時点で照合済みの本人情報。 */
type ConfirmedAccount = AccountName & { category: AccountCategory };
type AccountWriteRow = ConfirmedAccount & { active: boolean };
type AccountWriteRejection = { kind: 'unauthenticated' | 'precondition-failed' };

/** 本人の書き込みの完了、または有効性・事前条件の再確認による拒否。 */
export type AccountWriteResult = { kind: 'completed' } | AccountWriteRejection;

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
 * 確認済みの本人情報を条件に、セッションにひも付くアカウントの区分を変更する。
 *
 * @param tokenHash セッション Cookie から受け取ったトークンのハッシュ。
 * @param confirmedAccount リクエストの照合に使った本人情報。
 * @param category 入力を検証済みの変更先の区分。
 * @returns 変更の完了、現在と同じ区分の指定による完了、または拒否。
 * @throws DB での照合または更新に失敗した場合。
 */
export async function updateAccountCategoryForValidSession(
  tokenHash: string,
  confirmedAccount: ConfirmedAccount,
  category: AccountCategory,
): Promise<AccountWriteResult> {
  const sql = getPostgresClient();

  return sql.begin<AccountWriteResult>('isolation level read committed', async (transaction) => {
    const account = await lockAndCheckAccountForWrite(transaction, tokenHash, confirmedAccount);
    if (account.kind !== 'locked') {
      return account;
    }
    if (account.category === category) {
      return { kind: 'completed' };
    }

    const [updatedAccount] = await transaction<{ id: string }[]>`
      UPDATE accounts
      SET category = ${category}
      FROM sessions
      WHERE accounts.id = sessions.account_id
        AND accounts.id = ${account.id}
        AND sessions.token_hash = ${tokenHash}
        AND accounts.expires_at > statement_timestamp()
        AND sessions.expires_at > statement_timestamp()
      RETURNING accounts.id
    `;

    // 照合と更新の間に期限に達した場合は、更新行を返さず未認証として扱う。
    return updatedAccount ? { kind: 'completed' } : { kind: 'unauthenticated' };
  });
}

/**
 * 確認済みの本人情報を条件に、本人のアカウントと関連する全セッションを削除する。
 *
 * @param tokenHash セッション Cookie から受け取ったトークンのハッシュ。
 * @param confirmedAccount リクエストの照合に使った本人情報。
 * @returns 削除の完了、または拒否。
 * @throws DB での照合または削除に失敗した場合。
 */
export async function deleteAccountForValidSession(
  tokenHash: string,
  confirmedAccount: ConfirmedAccount,
): Promise<AccountWriteResult> {
  const sql = getPostgresClient();

  return sql.begin<AccountWriteResult>('isolation level read committed', async (transaction) => {
    const account = await lockAndCheckAccountForWrite(transaction, tokenHash, confirmedAccount);
    if (account.kind !== 'locked') {
      return account;
    }

    // 外部キーの ON DELETE CASCADE により、対象の全セッションも同じトランザクションで削除される。
    const [deletedAccount] = await transaction<{ id: string }[]>`
      DELETE FROM accounts
      USING sessions
      WHERE accounts.id = sessions.account_id
        AND accounts.id = ${account.id}
        AND sessions.token_hash = ${tokenHash}
        AND accounts.expires_at > statement_timestamp()
        AND sessions.expires_at > statement_timestamp()
      RETURNING accounts.id
    `;

    return deletedAccount ? { kind: 'completed' } : { kind: 'unauthenticated' };
  });
}

/**
 * 変更と削除で同じ順序で行をロックし、書き込みに使う本人情報と有効性を再確認する。
 *
 * @param transaction 書き込みまで同じ接続を使うトランザクション。
 * @returns ロック済みの本人の内部 ID と区分、または拒否。
 */
async function lockAndCheckAccountForWrite(
  transaction: TransactionSql,
  tokenHash: string,
  confirmedAccount: ConfirmedAccount,
): Promise<{ kind: 'locked'; id: string; category: AccountCategory } | AccountWriteRejection> {
  // アカウントを先にロックし、同じ本人への書き込みとセッション作成の順序を決める。
  const [account] = await transaction<{ id: string }[]>`
    SELECT accounts.id
    FROM sessions
    INNER JOIN accounts ON accounts.id = sessions.account_id
    WHERE sessions.token_hash = ${tokenHash}
    FOR UPDATE OF accounts
  `;
  if (!account) {
    return { kind: 'unauthenticated' };
  }

  // アカウントのロックを待つ間にログアウトした場合は、セッションを取得できない。
  const [session] = await transaction<{ token_hash: string }[]>`
    SELECT token_hash
    FROM sessions
    WHERE token_hash = ${tokenHash} AND account_id = ${account.id}
    FOR UPDATE
  `;
  if (!session) {
    return { kind: 'unauthenticated' };
  }

  // 両方のロックを取得した後の時刻と本人情報で判定する。
  const [currentAccount] = await transaction<AccountWriteRow[]>`
    SELECT accounts.username, accounts.category,
      (accounts.expires_at > statement_timestamp()
        AND sessions.expires_at > statement_timestamp()) AS active
    FROM accounts
    INNER JOIN sessions ON sessions.account_id = accounts.id
    WHERE accounts.id = ${account.id} AND sessions.token_hash = ${tokenHash}
  `;
  if (!currentAccount?.active) {
    return { kind: 'unauthenticated' };
  }
  if (
    currentAccount.username !== confirmedAccount.username ||
    currentAccount.category !== confirmedAccount.category
  ) {
    return { kind: 'precondition-failed' };
  }

  return { kind: 'locked', id: account.id, category: currentAccount.category };
}
