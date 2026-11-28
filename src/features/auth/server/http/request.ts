/*
 * 認証 API の入力を読み取り、変更操作のオリジン確認と処理失敗の扱いを共通化する。
 */

import 'server-only';

import type { NextResponse } from 'next/server';

import { requireAppOrigin } from '../../../../infrastructure/env';
import { isJsonObject } from '../../contract';
import { createAuthErrorResponse } from './response';

/**
 * 認証 API の実行中に発生した例外を、公開用の共通エラーへ変換する。
 *
 * @returns 処理の応答。設定や DB などで例外が発生した場合は `SERVER_ERROR` の 500 応答。
 */
export async function withAuthApiErrorHandling(
  handleRequest: () => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    return await handleRequest();
  } catch {
    return createAuthErrorResponse('SERVER_ERROR');
  }
}

/**
 * 認証 API の状態変更を、設定済みのオリジンからのリクエストに限定する。
 *
 * @param request `Origin` ヘッダーを照合するリクエスト。
 * @param handleRequest 一致した場合に実行する処理。渡されたオリジンは Cookie 属性の決定にも使える。
 * @returns 処理の応答。オリジンが欠落または不一致なら 403、例外が発生した場合は 500。
 */
export function withSameOriginCheck(
  request: Request,
  handleRequest: (appOrigin: URL) => Promise<NextResponse>,
): Promise<NextResponse> {
  return withAuthApiErrorHandling(async () => {
    const appOrigin = requireAppOrigin();
    if (request.headers.get('origin') !== appOrigin.origin) {
      return createAuthErrorResponse('FORBIDDEN_ORIGIN');
    }

    return handleRequest(appOrigin);
  });
}

/**
 * リクエスト本文を JSON オブジェクトとして読み取る。項目ごとの検証は呼び出し元が担う。
 *
 * @returns 読み取れたオブジェクト。メディアタイプ、構文、値の種類が受け付けられなければ `null`。
 */
export async function readJsonObjectBody(
  request: Request,
): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') {
    return null;
  }

  try {
    const body: unknown = await request.json();
    return isJsonObject(body) ? body : null;
  } catch {
    return null;
  }
}
