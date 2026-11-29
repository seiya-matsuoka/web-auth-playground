/*
 * セッション Cookie から認証済みの本人情報を取得する HTTP 入口。
 */

import type { NextRequest } from 'next/server';

import type { CurrentAccountResponse } from '../../../features/auth/contract';
import { withAuthApiErrorHandling } from '../../../features/auth/server/http/request';
import {
  createAuthErrorResponse,
  createNoStoreJsonResponse,
} from '../../../features/auth/server/http/response';
import { SESSION_COOKIE_NAME } from '../../../features/auth/server/http/session-cookie';
import { getAuthenticatedAccount } from '../../../features/auth/server/use-cases';

export const runtime = 'nodejs';

/** 読み取り専用の GET は、ブラウザが送る Cookie の照合で本人情報の取得を判断する。 */
export function GET(request: NextRequest) {
  return withAuthApiErrorHandling(async () => {
    const account = await getAuthenticatedAccount(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!account) {
      return createAuthErrorResponse('UNAUTHENTICATED');
    }

    const response: CurrentAccountResponse = { username: account.username };
    return createNoStoreJsonResponse(response, 200);
  });
}
