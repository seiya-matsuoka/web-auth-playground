/*
 * 本人によるアカウント削除の HTTP 入口として、オリジン確認、削除結果の応答、Cookie の失効を扱う。
 */

import type { NextRequest } from 'next/server';

import { withSameOriginCheck } from '../../../../features/auth/server/http/request';
import {
  createAuthErrorResponse,
  createNoStoreNoContentResponse,
} from '../../../../features/auth/server/http/response';
import {
  clearSessionCookie,
  SESSION_COOKIE_NAME,
} from '../../../../features/auth/server/http/session-cookie';
import { deleteCurrentAccount } from '../../../../features/auth/server/use-cases';

export const runtime = 'nodejs';

/** 削除対象をセッション Cookie から特定し、削除が確定した場合に Cookie を期限切れにする。 */
export function POST(request: NextRequest) {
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
