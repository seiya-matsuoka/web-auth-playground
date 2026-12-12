/*
 * 登録・ログインの応答後に、同じインスタンスでの試行間隔を考慮して期限切れデータの削除を予約する。
 */

import 'server-only';

import { performance } from 'node:perf_hooks';

import { after } from 'next/server';

import { deleteExpiredAuthData } from '../repositories/expired-auth-data-repository';

const cleanupIntervalMs = 60 * 60 * 1000;
let lastCleanupScheduledAt: number | undefined;

/** 例外の内容や接続情報をログに渡さず、削除処理の失敗を知らせる。 */
function logCleanupFailure(): void {
  console.error('Expired auth data cleanup failed');
}

/** 組み立て済みの応答を返す前に呼び、試行間隔を満たす場合に応答後の削除を予約する。 */
export function scheduleExpiredAuthDataCleanup(): void {
  if (
    lastCleanupScheduledAt !== undefined &&
    performance.now() - lastCleanupScheduledAt < cleanupIntervalMs
  ) {
    return;
  }

  try {
    // 予約と時刻の記録を同期的に行い、同じインスタンスで短時間に予約が重なるのを防ぐ。
    after(() => deleteExpiredAuthData().catch(logCleanupFailure));
    lastCleanupScheduledAt = performance.now();
  } catch {
    logCleanupFailure();
  }
}
