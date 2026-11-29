/*
 * 学習用パスワードの発行と、Argon2id によるハッシュ化・照合を担当する。
 */

import 'server-only';

import { argon2id, hash, verify, type HashOptions } from 'argon2';
import { randomBytes } from 'node:crypto';

import { LEARNING_PASSWORD_PREFIX, LEARNING_PASSWORD_RANDOM_BYTES } from '../contract';

// OWASP が示す最小構成を使う。memoryCost の単位は KiB で、ソルトはライブラリが生成する。
const passwordHashOptions = {
  type: argon2id,
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
} satisfies HashOptions;

export function generateLearningPassword(): string {
  return `${LEARNING_PASSWORD_PREFIX}${randomBytes(LEARNING_PASSWORD_RANDOM_BYTES).toString('hex')}`;
}

export function hashLearningPassword(password: string): Promise<string> {
  return hash(password, passwordHashOptions);
}

/**
 * 保存したハッシュに含まれるソルトと設定を使って、入力されたパスワードを照合する。
 *
 * @param passwordHash DB から取得した Argon2id のハッシュ。
 * @param password 照合対象のパスワードの平文。
 * @returns 照合結果の真偽値。ハッシュの読み取りなどで例外が起きた場合は Promise が拒否される。
 */
export function verifyLearningPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}
