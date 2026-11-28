/*
 * サーバーで使うアプリのオリジンと DB の接続先を、処理の実行時に読み取る。
 */

import 'server-only';

/**
 * リクエストのオリジン照合と Cookie 属性の決定に使う設定を取得する。
 *
 * @returns HTTP または HTTPS の正規形のオリジンを表す `URL`。
 * @throws `APP_ORIGIN` が未設定か、正規形の HTTP・HTTPS オリジンとして扱えない場合。
 */
export function requireAppOrigin(): URL {
  const configuredOrigin = process.env.APP_ORIGIN;
  if (!configuredOrigin) {
    throw new Error('APP_ORIGIN is required');
  }

  const appOrigin = new URL(configuredOrigin);
  const isHttp = appOrigin.protocol === 'http:' || appOrigin.protocol === 'https:';
  if (!isHttp || appOrigin.origin !== configuredOrigin) {
    throw new Error('APP_ORIGIN must be a canonical HTTP origin');
  }
  return appOrigin;
}

/**
 * DB クライアントの初期化に必要な接続先を取得する。
 *
 * @throws `DATABASE_URL` が未設定または空の場合。
 */
export function requireDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }
  return databaseUrl;
}
