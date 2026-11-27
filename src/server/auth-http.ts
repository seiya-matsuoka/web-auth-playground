import 'server-only';

import { NextResponse } from 'next/server';

export const SESSION_COOKIE = 'session';
const SESSION_MAX_AGE = 60 * 60;
const noStore = { 'Cache-Control': 'no-store' };

type AuthErrorCode =
  | 'INVALID_INPUT'
  | 'USERNAME_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN_ORIGIN'
  | 'SERVER_ERROR';

/** DB や設定の失敗を、内部情報を含まない同一形式の応答に変換する。 */
export async function handleAuthRequest(
  action: () => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    return await action();
  } catch {
    return authError(500, 'SERVER_ERROR');
  }
}

/** 状態を変更する API は、DB 処理に入る前に設定済みのオリジンを確認する。 */
export function withAllowedOrigin(
  request: Request,
  action: (appOrigin: URL) => Promise<NextResponse>,
): Promise<NextResponse> {
  return handleAuthRequest(async () => {
    const configuredOrigin = process.env.APP_ORIGIN;
    if (!configuredOrigin) {
      throw new Error('APP_ORIGIN is required');
    }

    const appOrigin = new URL(configuredOrigin);
    const isHttp = appOrigin.protocol === 'http:' || appOrigin.protocol === 'https:';
    if (!isHttp || appOrigin.origin !== configuredOrigin) {
      throw new Error('APP_ORIGIN must be a canonical HTTP origin');
    }

    if (request.headers.get('origin') !== appOrigin.origin) {
      return authError(403, 'FORBIDDEN_ORIGIN');
    }

    return action(appOrigin);
  });
}

/** JSON のオブジェクトだけを返す。項目ごとの検証は各 API で行う。 */
export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') {
    return null;
  }

  try {
    const value: unknown = await request.json();
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return null;
    }
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** 認証に関わる JSON 応答へ、ブラウザや共有キャッシュへの保存を防ぐヘッダーを付ける。 */
export function authJson(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: noStore });
}

export function authError(status: number, code: AuthErrorCode): NextResponse {
  return authJson({ error: { code } }, status);
}

/** 値が指定されると Cookie を発行する。undefined の場合は同じ名前とパスで失効させる。 */
export function sessionResponse(appOrigin: URL, token?: string): NextResponse {
  // 204 は空の本文を返す。Cookie の保持期間にかかわらず、実際の有効性は DB で判定する。
  const response = new NextResponse(null, { status: 204, headers: noStore });
  response.cookies.set(SESSION_COOKIE, token ?? '', {
    httpOnly: true,
    secure: appOrigin.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: token ? SESSION_MAX_AGE : 0,
  });
  return response;
}
