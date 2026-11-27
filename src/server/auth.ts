import 'server-only';

import { argon2id, hash, verify, type HashOptions } from 'argon2';
import { createHash, randomBytes } from 'node:crypto';

import { getDatabase } from './database';

// OWASP の最小構成を使用する。memoryCost の単位は KiB で、ソルトはライブラリが生成する。
const passwordHashOptions = {
  type: argon2id,
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
} satisfies HashOptions;

type AccountIdentity = {
  username: string;
};

type IssuedAccount = AccountIdentity & {
  password: string;
};

/** 登録済みなら undefined を返し、新規登録時だけ発行パスワードを呼び出し元に渡す。 */
export async function registerAccount(username: string): Promise<IssuedAccount | undefined> {
  const sql = getDatabase();
  const password = `demo-${randomBytes(16).toString('hex')}`;
  const passwordHash = await hash(password, passwordHashOptions);

  // 同時に同名の登録が届いた場合も、一意性制約でどちらを受け付けるか決める。
  const [account] = await sql<AccountIdentity[]>`
    INSERT INTO accounts (username, password_hash)
    VALUES (${username}, ${passwordHash})
    ON CONFLICT (username) DO NOTHING
    RETURNING username
  `;

  return account ? { username: account.username, password } : undefined;
}

/** 有効なアカウントとパスワードを確認し、作成したセッションの照合用の値を返す。 */
export async function login(username: string, password: string): Promise<string | undefined> {
  const sql = getDatabase();
  const [account] = await sql<{ id: string; password_hash: string }[]>`
    SELECT id, password_hash
    FROM accounts
    WHERE username = ${username} AND expires_at > CURRENT_TIMESTAMP
  `;

  if (!account || !(await verify(account.password_hash, password))) {
    return undefined;
  }

  const token = randomBytes(32).toString('base64url');
  // ハッシュの照合と DB の書き込みは分け、挿入する時点のアカウント利用期限を再確認する。
  const [session] = await sql<{ account_id: string }[]>`
    INSERT INTO sessions (token_hash, account_id)
    SELECT ${hashSessionToken(token)}, id
    FROM accounts
    WHERE id = ${account.id} AND expires_at > CURRENT_TIMESTAMP
    FOR KEY SHARE
    RETURNING account_id
  `;

  return session ? token : undefined;
}

/** Cookie に対応する有効なセッションがあれば、本人のユーザー名を返す。 */
export async function verifySession(
  token: string | undefined,
): Promise<AccountIdentity | undefined> {
  if (!isSessionToken(token)) {
    return undefined;
  }

  const sql = getDatabase();
  // アカウントの期限とセッションの期限を同じ SQL の時刻で照合する。
  const [account] = await sql<AccountIdentity[]>`
    SELECT accounts.username
    FROM sessions
    INNER JOIN accounts ON accounts.id = sessions.account_id
    WHERE sessions.token_hash = ${hashSessionToken(token)}
      AND sessions.expires_at > CURRENT_TIMESTAMP
      AND accounts.expires_at > CURRENT_TIMESTAMP
  `;

  return account;
}

/** 現在の Cookie に対応するセッションを失効させる。行が消えていれば操作は完了済みである。 */
export async function logout(token: string | undefined): Promise<void> {
  if (!isSessionToken(token)) {
    return;
  }

  const sql = getDatabase();
  // ユーザー名やアカウント ID では絞らず、他のブラウザのセッションを保持する。
  await sql`
    DELETE FROM sessions WHERE token_hash = ${hashSessionToken(token)}
  `;
}

/** 32 バイトの乱数をパディングなしの Base64URL にした形式を受け付ける。 */
function isSessionToken(value: string | undefined): value is string {
  return value !== undefined && /^[A-Za-z0-9_-]{43}$/.test(value);
}

/** 高エントロピーな照合用の値を、DB に保存する固定長のハッシュへ変換する。 */
function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
