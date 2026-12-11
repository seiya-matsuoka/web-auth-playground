/*
 * 認証画面とページタイトルの文言、API エラーに対応する利用者向けの案内を提供する。
 */

import type { AccountCategory, AuthErrorCode } from '../contract';

export const authMessages = {
  session: {
    checking: 'ログイン状態を確認中です。',
    failure: 'ログイン状態を確認できませんでした。',
    retry: '再試行',
  },
  username: {
    label: 'ユーザー名',
    hint: '学習用の名前を半角英数字 3〜16 文字で入力してください。大文字・小文字を区別します。',
  },
  category: {
    label: 'アカウント区分',
    placeholder: '区分を選択してください',
    names: { a: '区分 A', b: '区分 B' } satisfies Record<AccountCategory, string>,
  },
  registration: {
    title: 'アカウント登録',
    submit: '登録する',
    back: 'ログインに戻る',
    invalidInput: 'ユーザー名の形式とアカウント区分を確認してください。',
    failure: '登録できませんでした。時間をおいて再試行してください。',
  },
  login: {
    title: 'ログイン',
    passwordLabel: '学習用パスワード',
    passwordHint: '登録時に発行された値を使ってください。',
    register: '新規登録へ',
    failure: 'ログインできませんでした。時間をおいて再試行してください。',
  },
  issuedPassword: {
    title: '発行した学習用パスワード',
    hint: 'この画面を離れる前に控えてください。利用期限は登録から 24 時間です。',
    copy: 'コピー',
    copied: '学習用パスワードをコピーしました。',
    copyFailure: 'コピーできませんでした。表示された値を控えてください。',
    login: 'ログインに進む',
  },
  signedIn: {
    pageTitle: '本人情報',
    title: 'ログイン中',
    logout: 'ログアウト',
    logoutSuccess: 'ログアウトしました。',
    logoutFailure: 'ログアウトできませんでした。もう一度お試しください。',
  },
  categoryInformation: {
    title: '区分別の情報',
    target: '取得先の区分',
    guide: '利用案内を取得',
    hint: '練習ヒントを取得',
    guideAvailability: '利用案内は本人と同じ区分を選んだときに取得できます。',
    allowed: '許可（HTTP 200）',
    forbidden: '拒否（HTTP 403）',
    sample: {
      forbidden: 'この区分のメモは取得できません。',
      unavailable: 'メモを取得できませんでした。もう一度お試しください。',
    },
    count: {
      button: '有効アカウント数を取得',
      forbidden: 'この区分の有効アカウント数は取得できません。',
      unavailable: '有効アカウント数を取得できませんでした。もう一度お試しください。',
    },
  },
  accountCategoryChange: {
    target: '変更先の区分',
    submit: '区分を変更',
    invalidInput: '変更先の区分を確認してください。',
    reconfirm: '現在の本人情報を確認し、変更先の区分を選び直してください。',
    failure: '区分変更の結果を確認できませんでした。現在の区分を確認してください。',
  },
  accountDeletion: {
    open: 'アカウントを削除',
    title: 'アカウントの削除を確認',
    impact: '削除は取り消せません。すべてのブラウザや端末でログアウトされます。',
    cancel: 'キャンセル',
    confirm: '削除する',
    success: 'アカウントを削除しました',
    failure: '削除結果を確認できませんでした。時間をおいてもう一度お試しください。',
    reconfirm: '削除を中止しました。現在のユーザー名と区分を確認し、削除操作をやり直してください。',
  },
  pending: '処理中です。',
};

const errorMessages: Partial<Record<AuthErrorCode, string>> = {
  INVALID_INPUT: 'ユーザー名や学習用パスワードの形式を確認してください。',
  USERNAME_TAKEN: 'このユーザー名は登録済みです。別の名前を入力してください。',
  INVALID_CREDENTIALS:
    'ユーザー名かパスワードを確認してください。期限切れの場合は新しく登録してください。',
  FORBIDDEN_ORIGIN: '正しいアプリの URL から、もう一度操作してください。',
};

export function getAuthErrorMessage(code: AuthErrorCode | undefined, fallback: string): string {
  return code ? (errorMessages[code] ?? fallback) : fallback;
}

/** 取得先の区分名と確認済みの件数から、本人情報画面で使う表示文を組み立てる。 */
export function formatActiveAccountCountMessage(categoryName: string, count: number): string {
  return `${categoryName} の有効アカウント数は ${count} 件です。`;
}
