import 'server-only';

import postgres from 'postgres';

let database: ReturnType<typeof postgres> | undefined;

/** 最初に DB が必要になったリクエストで接続設定を読み、プロセス内でプールを再利用する。 */
export function getDatabase() {
  if (database) {
    return database;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  // モジュール読み込み時に接続設定を必須にすると、DB を用意しない CI のビルドも失敗し得る。
  database = postgres(databaseUrl, { connect_timeout: 5 });
  return database;
}
