/*
 * 区分別の有効アカウント数の HTTP 入口として、取得先と Cookie を読み、認可と集計の結果を応答に変換する。
 */

import type { NextRequest } from 'next/server';

import { getActiveAccountCountForSession } from '../../../../../features/auth/server/active-account-count';
import { withAuthApiErrorHandling } from '../../../../../features/auth/server/http/request';
import {
  createAuthErrorResponse,
  createNoStoreJsonResponse,
} from '../../../../../features/auth/server/http/response';
import { SESSION_COOKIE_NAME } from '../../../../../features/auth/server/http/session-cookie';

export const runtime = 'nodejs';

/** 取得先とセッションを読み取り、本人の区分で認可された件数を返す。 */
export function GET(request: NextRequest, { params }: { params: Promise<{ category: string }> }) {
  return withAuthApiErrorHandling(async () => {
    const { category } = await params;
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const result = await getActiveAccountCountForSession(token, category);

    return result.kind === 'allowed'
      ? createNoStoreJsonResponse(result.body, 200)
      : createAuthErrorResponse(result.code);
  });
}
