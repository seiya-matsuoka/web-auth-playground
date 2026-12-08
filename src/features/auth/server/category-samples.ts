/*
 * 現在のセッションに対応する区分で学習用メモの取得を認可し、該当する本文を返す。
 */

import 'server-only';

import {
  isAccountCategory,
  isCategorySampleKind,
  type AccountCategory,
  type CategorySampleKind,
  type CategorySampleResponse,
} from '../contract';
import { authServerMessages } from './messages.ja';
import { getAuthenticatedAccount } from './use-cases';

const categorySamples: Record<AccountCategory, Record<CategorySampleKind, string>> = {
  a: {
    guide: authServerMessages.categorySample.aGuide,
    hint: authServerMessages.categorySample.aHint,
  },
  b: {
    guide: authServerMessages.categorySample.bGuide,
    hint: authServerMessages.categorySample.bHint,
  },
};

/** HTTP の応答に変換する、許可されたメモまたは拒否理由。 */
type CategorySampleAuthorizationResult =
  | { kind: 'allowed'; body: CategorySampleResponse }
  | { kind: 'rejected'; code: 'UNAUTHENTICATED' | 'INVALID_INPUT' | 'FORBIDDEN_CATEGORY' };

/**
 * 有効なセッションに対応する本人の区分を確認し、許可したメモだけを返す。
 *
 * @param token リクエストのセッション Cookie の値。
 * @param category パスで指定された取得先の区分。
 * @param sample パスで指定されたメモの種類。
 * @returns 許可されたメモか、応答に変換する拒否理由。
 */
export async function getCategorySampleForSession(
  token: string | undefined,
  category: string,
  sample: string,
): Promise<CategorySampleAuthorizationResult> {
  const account = await getAuthenticatedAccount(token);
  if (!account) {
    return { kind: 'rejected', code: 'UNAUTHENTICATED' };
  }

  if (!isAccountCategory(category) || !isCategorySampleKind(sample)) {
    return { kind: 'rejected', code: 'INVALID_INPUT' };
  }

  // パスは取得対象を示す。認可の根拠はセッションから照合した本人の区分とする。
  if (account.category !== category) {
    return { kind: 'rejected', code: 'FORBIDDEN_CATEGORY' };
  }

  return { kind: 'allowed', body: { category, sample, text: categorySamples[category][sample] } };
}
