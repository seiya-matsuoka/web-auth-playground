/*
 * セッション Cookie で特定した本人のアカウントについて、情報の取得・区分変更・削除の HTTP 処理を担当する。
 */

import { createHmac } from 'node:crypto';

import type { NextRequest } from 'next/server';

import {
  isAccountCategory,
  isCurrentAccountETag,
  type CurrentAccountResponse,
} from '../../../features/auth/contract';
import {
  readJsonObjectBody,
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
  changeCurrentAccountCategory,
  deleteCurrentAccount,
  getAuthenticatedAccount,
} from '../../../features/auth/server/use-cases';

export const runtime = 'nodejs';

const accountWriteErrorCodes = {
  unauthenticated: 'UNAUTHENTICATED',
  'precondition-failed': 'PRECONDITION_FAILED',
} as const;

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

/** 本人情報 API が発行したタグを一つ受け取り、現在の本人情報とセッションに対応する値と照合する。 */
function getIfMatchError(
  ifMatch: string | null,
  currentETag: string,
): 'PRECONDITION_REQUIRED' | 'PRECONDITION_FAILED' | undefined {
  if (!isCurrentAccountETag(ifMatch)) {
    return 'PRECONDITION_REQUIRED';
  }

  return ifMatch === currentETag ? undefined : 'PRECONDITION_FAILED';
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

/** 有効な本人セッションと表示中の本人情報を確認し、選択された区分へ変更する。 */
export function PATCH(request: NextRequest) {
  return withSameOriginCheck(request, async () => {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const account = token ? await getCurrentAccountRepresentation(token) : undefined;
    if (!token || !account) {
      return createAuthErrorResponse('UNAUTHENTICATED');
    }

    const body = await readJsonObjectBody(request);
    if (!body || Object.keys(body).length !== 1 || !isAccountCategory(body.category)) {
      return createAuthErrorResponse('INVALID_INPUT');
    }

    const preconditionError = getIfMatchError(request.headers.get('If-Match'), account.etag);
    if (preconditionError) {
      return createAuthErrorResponse(preconditionError);
    }

    const result = await changeCurrentAccountCategory(token, account.body, body.category);
    if (result.kind !== 'completed') {
      return createAuthErrorResponse(accountWriteErrorCodes[result.kind]);
    }

    return createNoStoreNoContentResponse();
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

    const preconditionError = getIfMatchError(request.headers.get('If-Match'), account.etag);
    if (preconditionError) {
      return createAuthErrorResponse(preconditionError);
    }

    // 照合した本人情報を渡し、区分変更と競合した場合も削除前に一致を確認する。
    const result = await deleteCurrentAccount(token, account.body);
    if (result.kind !== 'completed') {
      return createAuthErrorResponse(accountWriteErrorCodes[result.kind]);
    }

    const response = createNoStoreNoContentResponse();
    clearSessionCookie(response, appOrigin);
    return response;
  });
}
