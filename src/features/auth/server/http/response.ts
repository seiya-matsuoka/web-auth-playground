/*
 * 認証・認可 API のエラーコードとステータスの対応、応答のキャッシュ制御を定義する。
 */

import 'server-only';

import { NextResponse } from 'next/server';

import type { AuthErrorCode, AuthErrorResponse } from '../../contract';

const noStoreHeaders = { 'Cache-Control': 'no-store' };

const statusByErrorCode: Record<AuthErrorCode, number> = {
  INVALID_INPUT: 400,
  USERNAME_TAKEN: 409,
  INVALID_CREDENTIALS: 401,
  UNAUTHENTICATED: 401,
  FORBIDDEN_ORIGIN: 403,
  FORBIDDEN_CATEGORY: 403,
  PRECONDITION_FAILED: 412,
  PRECONDITION_REQUIRED: 428,
  SERVER_ERROR: 500,
};

/**
 * 発行パスワード、本人情報、区分専用メモなどの JSON 応答に `Cache-Control: no-store` を適用する。
 *
 * @param body 呼び出し元で公開する項目を選別済みの JSON データ。
 */
export function createNoStoreJsonResponse(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: noStoreHeaders });
}

export function createAuthErrorResponse(code: AuthErrorCode): NextResponse {
  const body: AuthErrorResponse = { error: { code } };
  return createNoStoreJsonResponse(body, statusByErrorCode[code]);
}

export function createNoStoreNoContentResponse(): NextResponse {
  return new NextResponse(null, { status: 204, headers: noStoreHeaders });
}
