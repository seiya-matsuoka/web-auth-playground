/*
 * ブラウザから認証・認可 API を呼び出し、応答を検証して画面が判断できる結果に変換する。
 */

import {
  isAccountCategory,
  isAuthErrorCode,
  isCurrentAccountETag,
  isJsonObject,
  isLearningPasswordFormat,
  isValidActiveAccountCount,
  isValidUsernameFormat,
  type AccountCategory,
  type ActiveAccountCountResponse,
  type AuthErrorCode,
  type CategorySampleKind,
  type CategorySampleResponse,
  type ChangeAccountCategoryRequest,
  type CurrentAccountResponse,
  type LoginRequest,
  type RegisterAccountRequest,
  type RegisterAccountResponse,
} from '../contract';

type AuthRequestFailure = { kind: 'failure'; code?: AuthErrorCode };
type RegistrationResult =
  { kind: 'registered'; account: RegisterAccountResponse } | AuthRequestFailure;
type NoContentResult = { kind: 'success' } | AuthRequestFailure;

export type CurrentAccountResult =
  | { kind: 'authenticated'; account: CurrentAccountResponse; etag: string }
  | { kind: 'unauthenticated' }
  | { kind: 'unavailable' };

/** メモと件数の取得で共通する、区分の拒否、本人の再確認、再試行を表す結果。 */
type CategoryInformationFailure =
  { kind: 'forbidden' } | { kind: 'unauthenticated' } | { kind: 'unavailable' };

/** 取得を許可されたメモ、または画面で案内する取得失敗。 */
type CategorySampleRequestResult =
  { kind: 'allowed'; sample: CategorySampleResponse } | CategoryInformationFailure;

/** 取得を許可された有効アカウント数、または画面で案内する取得失敗。 */
type ActiveAccountCountRequestResult =
  { kind: 'allowed'; accountCount: ActiveAccountCountResponse } | CategoryInformationFailure;

/**
 * 現在のセッションに対応する本人情報を認証 API に問い合わせる。
 *
 * @param signal ページ離脱や再取得時に現在のリクエストを中断するためのシグナル。
 * @returns 本人情報と対応する ETag、401 による未ログイン、または通信失敗や不正な応答で判定できない状態。
 */
export async function getCurrentAccount(signal: AbortSignal): Promise<CurrentAccountResult> {
  try {
    const response = await fetch('/api/me', { cache: 'no-store', signal });
    // API が未認証と判定した場合は、画面でログインを案内できるようにする。
    if (response.status === 401) {
      return { kind: 'unauthenticated' };
    }

    if (response.status === 200) {
      // 画面に表示するユーザー名・区分と、変更・削除に使う ETag を同じ応答から取得する。
      const body: unknown = await response.json();
      const etag = response.headers.get('ETag');
      if (
        isJsonObject(body) &&
        isValidUsernameFormat(body.username) &&
        isAccountCategory(body.category) &&
        isCurrentAccountETag(etag)
      ) {
        return {
          kind: 'authenticated',
          account: { username: body.username, category: body.category },
          etag,
        };
      }
    }
  } catch {
    // 通信や JSON の読み取りに失敗した場合も、画面で再試行を案内できる結果にまとめる。
  }
  return { kind: 'unavailable' };
}

/**
 * 取得先の区分と種類を指定し、認可の結果と表示できるメモを取得する。
 *
 * @param signal 本人確認のやり直しやページ離脱で取得を中断するためのシグナル。
 * @returns 取得内容、区分の拒否、未認証、取得結果を確認できない状態のいずれか。
 */
export async function requestCategorySample(
  category: AccountCategory,
  sample: CategorySampleKind,
  signal: AbortSignal,
): Promise<CategorySampleRequestResult> {
  const result = await requestCategoryInformation(
    `/api/categories/${category}/samples/${sample}`,
    signal,
  );
  if (result.kind !== 'received') {
    return result;
  }

  const { body } = result;
  // 許可を表示する前に、応答が今回の取得対象に対応していることを確かめる。
  if (
    isJsonObject(body) &&
    body.category === category &&
    body.sample === sample &&
    typeof body.text === 'string'
  ) {
    return { kind: 'allowed', sample: { category, sample, text: body.text } };
  }
  return { kind: 'unavailable' };
}

/**
 * 取得先の区分を指定し、応答の区分と件数を確かめてから画面へ渡す。
 *
 * @param signal 本人確認のやり直しやページ離脱で取得を中断するためのシグナル。
 */
export async function requestActiveAccountCount(
  category: AccountCategory,
  signal: AbortSignal,
): Promise<ActiveAccountCountRequestResult> {
  const result = await requestCategoryInformation(
    `/api/categories/${category}/active-account-count`,
    signal,
  );
  if (result.kind !== 'received') {
    return result;
  }

  const { body } = result;
  if (isJsonObject(body) && body.category === category && isValidActiveAccountCount(body.count)) {
    return { kind: 'allowed', accountCount: { category, count: body.count } };
  }
  return { kind: 'unavailable' };
}

/** 区分による情報取得で共通する応答を判定し、成功時の JSON を各取得処理へ渡す。 */
async function requestCategoryInformation(
  path: string,
  signal: AbortSignal,
): Promise<{ kind: 'received'; body: unknown } | CategoryInformationFailure> {
  try {
    const response = await fetch(path, { cache: 'no-store', signal });

    if (response.status === 401) {
      return { kind: 'unauthenticated' };
    }

    if (response.status === 403) {
      const failure = await readAuthFailure(response);
      if (failure.code === 'FORBIDDEN_CATEGORY') {
        return { kind: 'forbidden' };
      }
    }

    if (response.status === 200) {
      const body: unknown = await response.json();
      return { kind: 'received', body };
    }
  } catch {
    // 通信や JSON の読み取りの失敗は、再試行を案内する結果にまとめる。
  }
  return { kind: 'unavailable' };
}

/**
 * アカウントの登録を要求し、発行結果を画面へ渡す前に実行時に検証する。
 *
 * @param signal 発行結果を待っている間に登録ページを離れた場合に使う中断シグナル。
 * @returns ユーザー名と発行パスワードの形式を確認できた登録結果、または登録・通信・検証の失敗。
 */
export async function requestRegistration(
  input: RegisterAccountRequest,
  signal: AbortSignal,
): Promise<RegistrationResult> {
  try {
    const response = await fetch('/api/accounts', jsonPostOptions(input, signal));
    if (response.status !== 201) {
      // エラー応答の JSON を読み取れない場合も、この関数の catch で扱う。
      return await readAuthFailure(response);
    }

    // 登録が成功しても、ユーザー名と発行パスワードを確認できる場合にだけ発行結果を表示する。
    const body: unknown = await response.json();
    if (
      isJsonObject(body) &&
      isValidUsernameFormat(body.username) &&
      isLearningPasswordFormat(body.password)
    ) {
      return { kind: 'registered', account: { username: body.username, password: body.password } };
    }
    return { kind: 'failure' };
  } catch {
    return { kind: 'failure' };
  }
}

export function requestLogin(input: LoginRequest, signal: AbortSignal): Promise<NoContentResult> {
  return requestNoContent('/api/login', jsonPostOptions(input, signal));
}

export function requestLogout(signal: AbortSignal): Promise<NoContentResult> {
  return requestNoContent('/api/logout', { method: 'POST', signal });
}

/** 画面に表示した本人情報に対応する ETag を条件として、区分変更を依頼する。 */
export function requestAccountCategoryChange(
  input: ChangeAccountCategoryRequest,
  etag: string,
  signal: AbortSignal,
): Promise<NoContentResult> {
  return requestNoContent('/api/me', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'If-Match': etag },
    body: JSON.stringify(input),
    signal,
  });
}

/** 画面に表示した本人情報に対応する ETag を条件として、アカウント削除を依頼する。 */
export function requestAccountDeletion(
  etag: string,
  signal: AbortSignal,
): Promise<NoContentResult> {
  return requestNoContent('/api/me', { method: 'DELETE', headers: { 'If-Match': etag }, signal });
}

function jsonPostOptions(
  input: RegisterAccountRequest | LoginRequest,
  signal: AbortSignal,
): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  };
}

/** 本文のない 204 を成功とする変更 API を呼び、拒否時は共通のエラー応答を確認する。 */
async function requestNoContent(
  path: '/api/login' | '/api/logout' | '/api/me',
  options: RequestInit,
): Promise<NoContentResult> {
  try {
    const response = await fetch(path, options);
    return response.status === 204 ? { kind: 'success' } : await readAuthFailure(response);
  } catch {
    return { kind: 'failure' };
  }
}

async function readAuthFailure(response: Response): Promise<AuthRequestFailure> {
  const body: unknown = await response.json();
  // API と共有しているエラーコードを確認できたときだけ、画面の文言選択に使える形で返す。
  if (isJsonObject(body) && isJsonObject(body.error) && isAuthErrorCode(body.error.code)) {
    return { kind: 'failure', code: body.error.code };
  }

  return { kind: 'failure' };
}
