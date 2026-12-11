/*
 * ブラウザとサーバーで共有する認証・認可 API のデータ型、エラーコード、入力形式を定義する。
 */

export const USERNAME_MAX_LENGTH = 16;
export const USERNAME_PATTERN = `[A-Za-z0-9]{3,${USERNAME_MAX_LENGTH}}`;
export const LEARNING_PASSWORD_PREFIX = 'demo-';
export const LEARNING_PASSWORD_RANDOM_BYTES = 16;
const learningPasswordHexLength = LEARNING_PASSWORD_RANDOM_BYTES * 2;
export const LEARNING_PASSWORD_PATTERN = `${LEARNING_PASSWORD_PREFIX}[a-f0-9]{${learningPasswordHexLength}}`;
export const LEARNING_PASSWORD_LENGTH = LEARNING_PASSWORD_PREFIX.length + learningPasswordHexLength;

const usernameFormat = new RegExp(`^${USERNAME_PATTERN}$`);
const learningPasswordFormat = new RegExp(`^${LEARNING_PASSWORD_PATTERN}$`);

export const ACCOUNT_CATEGORIES = ['a', 'b'] as const;
const categorySampleKinds = ['guide', 'hint'] as const;

/** 本人のアカウントに設定し、区分別の情報取得の認可に使う学習用区分。 */
export type AccountCategory = (typeof ACCOUNT_CATEGORIES)[number];
/** 同じ区分について画面の二つのボタンから取得するメモの種類。 */
export type CategorySampleKind = (typeof categorySampleKinds)[number];

export type RegisterAccountRequest = { username: string; category: AccountCategory };
/** 学習用パスワードの平文は登録成功時の応答でだけ渡す。 */
export type RegisterAccountResponse = { username: string; password: string };
export type LoginRequest = { username: string; password: string };
export type CurrentAccountResponse = { username: string; category: AccountCategory };
/** 本人が指定する変更先の学習用区分。 */
export type ChangeAccountCategoryRequest = { category: AccountCategory };
/** サーバーが取得を許可した対象と、そのメモの本文。 */
export type CategorySampleResponse = {
  category: AccountCategory;
  sample: CategorySampleKind;
  text: string;
};
/** 認可された区分と、本人を含む有効アカウント数。 */
export type ActiveAccountCountResponse = { category: AccountCategory; count: number };

const authErrorCodes = [
  'INVALID_INPUT',
  'USERNAME_TAKEN',
  'INVALID_CREDENTIALS',
  'UNAUTHENTICATED',
  'FORBIDDEN_ORIGIN',
  'FORBIDDEN_CATEGORY',
  'PRECONDITION_FAILED',
  'PRECONDITION_REQUIRED',
  'SERVER_ERROR',
] as const;

export type AuthErrorCode = (typeof authErrorCodes)[number];
export type AuthErrorResponse = { error: { code: AuthErrorCode } };

const knownAuthErrorCodes = new Set<string>(authErrorCodes);

export function isAuthErrorCode(value: unknown): value is AuthErrorCode {
  return typeof value === 'string' && knownAuthErrorCodes.has(value);
}

/** 本人情報 API が発行する、単一の強い ETag の形式を確認する。 */
export function isCurrentAccountETag(value: string | null): value is string {
  return value !== null && /^"[a-f0-9]{64}"$/.test(value);
}

/** JSON から読み取ったキーを個別に検証できる形に絞る。 */
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** 入力や応答の区分を、アプリが扱う値に絞る。 */
export function isAccountCategory(value: unknown): value is AccountCategory {
  return ACCOUNT_CATEGORIES.some((category) => category === value);
}

/** 本人を含む件数を JSON の数値として正確に表せることを確認する。 */
export function isValidActiveAccountCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/** パスで指定されたメモの種類が定義済みかを確認する。 */
export function isCategorySampleKind(value: unknown): value is CategorySampleKind {
  return categorySampleKinds.some((sample) => sample === value);
}

/** 大文字・小文字や元の表記を保ったまま形式だけを確認する。 */
export function isValidUsernameFormat(value: unknown): value is string {
  return typeof value === 'string' && usernameFormat.test(value);
}

export function isLearningPasswordFormat(value: unknown): value is string {
  return typeof value === 'string' && learningPasswordFormat.test(value);
}
