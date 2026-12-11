/*
 * 登録・ログイン・本人確認・ログアウト・区分変更・アカウント削除の認証と永続化の処理を組み合わせる。
 */

import 'server-only';

import type { AccountCategory, CurrentAccountResponse } from '../contract';
import { generateLearningPassword, hashLearningPassword, verifyLearningPassword } from './password';
import {
  deleteAccountForValidSession,
  findActiveAccountByUsername,
  insertAccountIfUsernameAvailable,
  updateAccountCategoryForValidSession,
  type AccountWriteResult,
} from './repositories/account-repository';
import {
  createSessionForActiveAccount,
  deleteSessionByTokenHash,
  findAccountForValidSession,
} from './repositories/session-repository';
import { generateSessionToken, hashSessionToken, isSessionTokenFormat } from './session-token';

/**
 * 未使用のユーザー名で学習用アカウントを登録する。
 *
 * @param username 入力形式を確認済みのユーザー名。
 * @param category 利用者が選んだ検証済みの区分。
 * @returns 登録したユーザー名と今回発行したパスワード。同名のアカウントがあれば `undefined`。
 */
export async function registerAccount(username: string, category: AccountCategory) {
  const password = generateLearningPassword();
  const passwordHash = await hashLearningPassword(password);
  const account = await insertAccountIfUsernameAvailable(username, passwordHash, category);
  return account ? { username: account.username, password } : undefined;
}

/**
 * 入力された認証情報を照合し、有効なアカウントに新しいセッションを作成する。
 *
 * @param username 入力形式を確認済みのユーザー名。
 * @param password 照合対象となる学習用パスワードの平文。
 * @returns Cookie に渡すセッショントークン。認証が成立しない場合や作成時にアカウントが無効なら `undefined`。
 */
export async function logInWithPassword(
  username: string,
  password: string,
): Promise<string | undefined> {
  const account = await findActiveAccountByUsername(username);
  if (!account || !(await verifyLearningPassword(account.passwordHash, password))) {
    return undefined;
  }

  const token = generateSessionToken();
  const created = await createSessionForActiveAccount(account.id, hashSessionToken(token));
  return created ? token : undefined;
}

/**
 * 有効なセッションに対応する本人情報を取得する。
 * DB の照合処理で例外が起きた場合は、返した Promise が拒否される。
 *
 * @param token セッション Cookie の値。Cookie がなければ `undefined`。
 * @returns 本人のユーザー名と区分。有効なセッションを確認できなければ `undefined`。
 */
export async function getAuthenticatedAccount(token: string | undefined) {
  if (!isSessionTokenFormat(token)) {
    return undefined;
  }

  return findAccountForValidSession(hashSessionToken(token));
}

/**
 * 指定されたトークンに対応するセッションを失効させる。
 * トークンが欠落・形式不正の場合や、対象行がすでに存在しない場合も正常に完了する。
 *
 * @param token 現在のブラウザが送ったセッション Cookie の値。
 * @returns 失効処理の完了を示す Promise。DB での削除に失敗した場合は拒否される。
 */
export async function revokeCurrentSession(token: string | undefined): Promise<void> {
  if (isSessionTokenFormat(token)) {
    await deleteSessionByTokenHash(hashSessionToken(token));
  }
}

/**
 * 有効なセッションにひも付く本人の区分変更を依頼する。
 *
 * @param token 現在のブラウザが送ったセッション Cookie の値。
 * @param confirmedAccount 画面の ETag と一致した本人情報。
 * @param category 入力を検証済みの変更先の区分。
 * @returns 変更操作の完了、未認証、またはロック後の本人情報の不一致。
 * @throws DB での照合または更新に失敗した場合。
 */
export async function changeCurrentAccountCategory(
  token: string | undefined,
  confirmedAccount: CurrentAccountResponse,
  category: AccountCategory,
): Promise<AccountWriteResult> {
  if (!isSessionTokenFormat(token)) {
    return { kind: 'unauthenticated' };
  }

  return updateAccountCategoryForValidSession(hashSessionToken(token), confirmedAccount, category);
}

/**
 * セッショントークンを根拠に、本人のアカウントと全セッションの削除を依頼する。
 *
 * @param token 現在のブラウザが送ったセッション Cookie の値。
 * @param confirmedAccount 画面の ETag と一致した本人情報。
 * @returns 削除の完了、未認証、またはロック後の本人情報の不一致。
 * @throws DB での照合または削除に失敗した場合。
 */
export async function deleteCurrentAccount(
  token: string | undefined,
  confirmedAccount: CurrentAccountResponse,
): Promise<AccountWriteResult> {
  if (!isSessionTokenFormat(token)) {
    return { kind: 'unauthenticated' };
  }

  return deleteAccountForValidSession(hashSessionToken(token), confirmedAccount);
}
