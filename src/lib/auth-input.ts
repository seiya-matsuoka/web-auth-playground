// 同じ形式をフォームの pattern と API の入力検証で使う。
export const USERNAME_PATTERN = '[A-Za-z0-9]{3,16}';
export const LEARNING_PASSWORD_PATTERN = 'demo-[a-f0-9]{32}';

const usernameFormat = new RegExp(`^${USERNAME_PATTERN}$`);
const learningPasswordFormat = new RegExp(`^${LEARNING_PASSWORD_PATTERN}$`);

/** 大文字・小文字を保ったまま、許可された文字種と長さを確認する。 */
export function isUsername(value: unknown): value is string {
  return typeof value === 'string' && usernameFormat.test(value);
}

/** 登録時に発行する学習用パスワードの形式だけを受け付ける。 */
export function isLearningPassword(value: unknown): value is string {
  return typeof value === 'string' && learningPasswordFormat.test(value);
}
