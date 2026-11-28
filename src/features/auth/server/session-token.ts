/*
 * セッショントークンの生成、形式の確認、DB の照合に使うハッシュへの変換を担当する。
 */

import 'server-only';

import { createHash, randomBytes } from 'node:crypto';

export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** 32 バイトの乱数をパディングなしの Base64URL にした形式を確認する。 */
export function isSessionTokenFormat(value: string | undefined): value is string {
  return value !== undefined && /^[A-Za-z0-9_-]{43}$/.test(value);
}

/** Cookie の照合用の値に対応する、DB 保存用の固定長ハッシュを返す。 */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
