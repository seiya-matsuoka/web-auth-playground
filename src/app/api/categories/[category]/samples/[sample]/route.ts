/*
 * 区分専用メモの HTTP 入口として、取得対象とセッションを読み、認可結果を応答に変換する。
 */

import type { NextRequest } from 'next/server';

import { getCategorySampleForSession } from '../../../../../../features/auth/server/category-samples';
import { withAuthApiErrorHandling } from '../../../../../../features/auth/server/http/request';
import {
  createAuthErrorResponse,
  createNoStoreJsonResponse,
} from '../../../../../../features/auth/server/http/response';
import { SESSION_COOKIE_NAME } from '../../../../../../features/auth/server/http/session-cookie';

export const runtime = 'nodejs';

/** 取得先とメモの種類を読み、有効なセッションの区分で認可する。 */
export function GET(
  request: NextRequest,
  { params }: { params: Promise<{ category: string; sample: string }> },
) {
  return withAuthApiErrorHandling(async () => {
    const { category, sample } = await params;
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const result = await getCategorySampleForSession(token, category, sample);

    return result.kind === 'allowed'
      ? createNoStoreJsonResponse(result.body, 200)
      : createAuthErrorResponse(result.code);
  });
}
