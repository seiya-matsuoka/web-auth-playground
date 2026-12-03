/*
 * ブラウザから認証 API を呼び出し、応答を検証して画面が判断できる結果に変換する。
 */

import {
  isAuthErrorCode,
  isJsonObject,
  isLearningPasswordFormat,
  isValidUsernameFormat,
  type AuthErrorCode,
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
  | { kind: 'authenticated'; account: CurrentAccountResponse }
  | { kind: 'unauthenticated' }
  | { kind: 'unavailable' };

/**
 * 現在のセッションに対応する本人情報を認証 API に問い合わせる。
 *
 * @param signal ページ離脱や再取得時に現在のリクエストを中断するためのシグナル。
 * @returns 本人情報、401 による未ログイン、または通信失敗や不正な応答で判定できない状態。
 */
export async function getCurrentAccount(signal: AbortSignal): Promise<CurrentAccountResult> {
  try {
    const response = await fetch('/api/me', { cache: 'no-store', signal });
    // API が未認証と判定した場合は、画面でログインを案内できるようにする。
    if (response.status === 401) {
      return { kind: 'unauthenticated' };
    }

    if (response.status === 200) {
      // 受信した JSON の形式を実行時に確認してから、本人情報として渡す。
      const body: unknown = await response.json();
      if (isJsonObject(body) && isValidUsernameFormat(body.username)) {
        return { kind: 'authenticated', account: { username: body.username } };
      }
    }
  } catch {
    // 通信や JSON の読み取りに失敗した場合も、画面で再試行を案内できる結果にまとめる。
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

/** 本人のアカウント削除を依頼する。削除対象はサーバーがセッション Cookie から特定する。 */
export function requestAccountDeletion(signal: AbortSignal): Promise<NoContentResult> {
  return requestNoContent('/api/me/delete', { method: 'POST', signal });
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

/** Cookie が更新される操作は、API が規定する 204 を受け取った時点で成功とする。 */
async function requestNoContent(
  path: '/api/login' | '/api/logout' | '/api/me/delete',
  options: RequestInit,
): Promise<NoContentResult> {
  try {
    const response = await fetch(path, options);
    // Cookie の更新はブラウザが応答ヘッダーから処理するため、画面にはステータスで成功を伝える。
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
