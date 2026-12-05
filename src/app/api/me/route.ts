/*
 * セッション Cookie で特定した本人のアカウントについて、情報の取得と削除の HTTP 処理を担当する。
 */

import { createHmac } from 'node:crypto';

import type { NextRequest } from 'next/server';

import { isCurrentAccountETag, type CurrentAccountResponse } from '../../../features/auth/contract';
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

/** 本人情報とその取得に使ったセッションに対応する ETag を組み合わせる。 */
async function getCurrentAccountRepresentation(token: string) {
  const account = await getAuthenticatedAccount(token);
  if (!account) {
    return undefined;
  }

  const body: CurrentAccountResponse = { username: account.username, category: account.category };
  // セッショントークンを HMAC の鍵に使い、同じ本人情報でもセッションが変われば ETag を変える。
  const digest = createHmac('sha256', token)
    .update('GET /api/me\n')
    .update(JSON.stringify(body))
    .digest('hex');
  return { body, etag: `"${digest}"` };
}

/** 読み取り専用の GET は、ブラウザが送る Cookie の照合で本人情報の取得を判断する。 */
export function GET(request: NextRequest) {
  return withAuthApiErrorHandling(async () => {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const account = token ? await getCurrentAccountRepresentation(token) : undefined;
    if (!account) {
      return createAuthErrorResponse('UNAUTHENTICATED');
    }

    const response = createNoStoreJsonResponse(account.body, 200);
    response.headers.set('ETag', account.etag);
    return response;
  });
}

/** 現在のセッションに対して本人情報を取得済みの場合だけ、削除の処理を開始する。 */
export function DELETE(request: NextRequest) {
  return withSameOriginCheck(request, async (appOrigin) => {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const account = token ? await getCurrentAccountRepresentation(token) : undefined;
    if (!token || !account) {
      return createAuthErrorResponse('UNAUTHENTICATED');
    }

    const ifMatch = request.headers.get('If-Match');
    if (!isCurrentAccountETag(ifMatch)) {
      return createAuthErrorResponse('PRECONDITION_REQUIRED');
    }
    if (ifMatch !== account.etag) {
      return createAuthErrorResponse('PRECONDITION_FAILED');
    }

    // ETag の照合に使った Cookie の値を渡し、削除時にも同じセッションの有効性を確認する。
    if (!(await deleteCurrentAccount(token))) {
      return createAuthErrorResponse('UNAUTHENTICATED');
    }

    const response = createNoStoreNoContentResponse();
    clearSessionCookie(response, appOrigin);
    return response;
  });
}
