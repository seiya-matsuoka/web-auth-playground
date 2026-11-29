/*
 * 認証 API が発行・失効を指示するセッション Cookie の名前と属性を定義する。
 */

import 'server-only';

import type { NextResponse } from 'next/server';

export const SESSION_COOKIE_NAME = 'session';
const SESSION_MAX_AGE = 60 * 60;

/**
 * 保存したセッションを次のリクエストで照合できるよう、Cookie の発行指示を応答に付ける。
 *
 * @param appOrigin HTTPS の場合に `Secure` を付けるためのサーバー側の設定値。
 * @param token ブラウザに渡すハッシュ化前のセッショントークン。
 */
export function setSessionCookie(response: NextResponse, appOrigin: URL, token: string): void {
  writeSessionCookie(response, appOrigin, token, SESSION_MAX_AGE);
}

/** セッション失効の完了後、発行時と同じ名前・パスの Cookie を期限切れにする指示を応答に付ける。 */
export function clearSessionCookie(response: NextResponse, appOrigin: URL): void {
  writeSessionCookie(response, appOrigin, '', 0);
}

function writeSessionCookie(
  response: NextResponse,
  appOrigin: URL,
  token: string,
  maxAge: number,
): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: appOrigin.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
}
