/*
 * サーバーの DB 処理が再利用する Postgres.js の接続プールを管理する。
 */

import 'server-only';

import postgres from 'postgres';

import { requireDatabaseUrl } from './env';

let postgresClient: ReturnType<typeof postgres> | undefined;

/** DB が必要になった時点で設定を読み、同じプロセスでは接続プールを再利用する。 */
export function getPostgresClient() {
  // CI では DB や接続設定を用意しないため、モジュールの読み込み時点では初期化しない。
  postgresClient ??= postgres(requireDatabaseUrl(), { connect_timeout: 5 });
  return postgresClient;
}
