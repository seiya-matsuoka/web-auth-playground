/*
 * セッション Cookie で特定した本人のアカウントについて、情報の取得と削除の HTTP 処理を担当する。
 */

import type { NextRequest } from 'next/server';

import type { CurrentAccountResponse } from '../../../features/auth/contract';
import {
  withAuthApiErrorHandling,
  withSameOriginCheck,
} from '../../../features/auth/server/http/request';
import {
  createAuthErrorResponse,
  createNoStoreJsonResponse,
  createNoStoreNoContentResponse,
} from '../../../features/auth/server/http/response';
import {
  clearSessionCookie,
  SESSION_COOKIE_NAME,
} from '../../../features/auth/server/http/session-cookie';
import {
  deleteCurrentAccount,
  getAuthenticatedAccount,
} from '../../../features/auth/server/use-cases';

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

/** 削除対象をセッション Cookie から特定し、削除が確定した場合に Cookie を期限切れにする。 */
export function DELETE(request: NextRequest) {
  return withSameOriginCheck(request, async (appOrigin) => {
    const deleted = await deleteCurrentAccount(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!deleted) {
      return createAuthErrorResponse('UNAUTHENTICATED');
    }

    const response = createNoStoreNoContentResponse();
    clearSessionCookie(response, appOrigin);
    return response;
  });
}
