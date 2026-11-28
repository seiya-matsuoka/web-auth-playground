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
    if (response.status === 401) {
      return { kind: 'unauthenticated' };
    }

    if (response.status === 200) {
      const body: unknown = await response.json();
      if (isJsonObject(body) && isValidUsernameFormat(body.username)) {
        return { kind: 'authenticated', account: { username: body.username } };
      }
    }
  } catch {
    // 通信の失敗や壊れた応答からはセッションの有効性を判断できない。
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
      return await readAuthFailure(response);
    }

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
  path: '/api/login' | '/api/logout',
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
  if (isJsonObject(body) && isJsonObject(body.error) && isAuthErrorCode(body.error.code)) {
    return { kind: 'failure', code: body.error.code };
  }

  return { kind: 'failure' };
}
