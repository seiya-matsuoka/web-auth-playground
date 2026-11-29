/*
 * ログアウトの HTTP 入口として、現在のセッションの失効と Cookie の期限切れの指示を扱う。
 */

import type { NextRequest } from 'next/server';

import { withSameOriginCheck } from '../../../features/auth/server/http/request';
import { createNoStoreNoContentResponse } from '../../../features/auth/server/http/response';
import {
  clearSessionCookie,
  SESSION_COOKIE_NAME,
} from '../../../features/auth/server/http/session-cookie';
import { revokeCurrentSession } from '../../../features/auth/server/use-cases';

export const runtime = 'nodejs';

/** 失効に失敗したときは、ブラウザが同じ Cookie で再試行できるようにする。 */
export function POST(request: NextRequest) {
  return withSameOriginCheck(request, async (appOrigin) => {
    await revokeCurrentSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    const response = createNoStoreNoContentResponse();
    clearSessionCookie(response, appOrigin);
    return response;
  });
}
