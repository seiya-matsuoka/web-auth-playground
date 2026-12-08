/*
 * 現在のセッションに対応する区分を根拠に件数取得を認可し、許可された区分の有効アカウント数を返す。
 */

import 'server-only';

import {
  isAccountCategory,
  isValidActiveAccountCount,
  type ActiveAccountCountResponse,
} from '../contract';
import { findActiveAccountCountForValidSession } from './repositories/session-repository';
import { hashSessionToken, isSessionTokenFormat } from './session-token';

/** HTTP の応答に変換する、許可された区分と件数または拒否理由。 */
type ActiveAccountCountAuthorizationResult =
  | { kind: 'allowed'; body: ActiveAccountCountResponse }
  | { kind: 'rejected'; code: 'UNAUTHENTICATED' | 'INVALID_INPUT' | 'FORBIDDEN_CATEGORY' };

/**
 * セッションに対応する本人区分で取得先を認可し、集計結果を API の契約に合わせる。
 *
 * @param token リクエストのセッション Cookie の値。
 * @param category パスで指定された取得先の区分。
 * @returns 許可された区分と件数、または認証・入力・認可の拒否理由。
 * @throws DB 処理が失敗した場合や、認可済みの件数が正の安全な整数でない場合。
 */
export async function getActiveAccountCountForSession(
  token: string | undefined,
  category: string,
): Promise<ActiveAccountCountAuthorizationResult> {
  if (!isSessionTokenFormat(token)) {
    return { kind: 'rejected', code: 'UNAUTHENTICATED' };
  }

  const requestedCategory = isAccountCategory(category) ? category : null;
  const account = await findActiveAccountCountForValidSession(
    hashSessionToken(token),
    requestedCategory,
  );
  // 取得先が未定義の場合も、有効なセッションと本人の組を確認してから入力不正を返す。
  if (!account) {
    return { kind: 'rejected', code: 'UNAUTHENTICATED' };
  }
  if (requestedCategory === null) {
    return { kind: 'rejected', code: 'INVALID_INPUT' };
  }
  if (account.category !== requestedCategory) {
    return { kind: 'rejected', code: 'FORBIDDEN_CATEGORY' };
  }

  if (!isValidActiveAccountCount(account.count)) {
    throw new Error('Active account count must be a positive safe integer');
  }

  return { kind: 'allowed', body: { category: account.category, count: account.count } };
}
