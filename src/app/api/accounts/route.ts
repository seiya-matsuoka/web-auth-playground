/*
 * アカウント登録の HTTP 入口として、ユーザー名と区分の検証、登録結果の応答を担当する。
 */

import {
  isAccountCategory,
  isValidUsernameFormat,
  type RegisterAccountResponse,
} from '../../../features/auth/contract';
import {
  readJsonObjectBody,
  withSameOriginCheck,
} from '../../../features/auth/server/http/request';
import {
  createAuthErrorResponse,
  createNoStoreJsonResponse,
} from '../../../features/auth/server/http/response';
import { registerAccount } from '../../../features/auth/server/use-cases';

export const runtime = 'nodejs';

/** 発行した学習用パスワードは登録成功時の応答でだけ返す。 */
export function POST(request: Request) {
  return withSameOriginCheck(request, async () => {
    const body = await readJsonObjectBody(request);
    if (
      !body ||
      Object.keys(body).length !== 2 ||
      !isValidUsernameFormat(body.username) ||
      !isAccountCategory(body.category)
    ) {
      return createAuthErrorResponse('INVALID_INPUT');
    }

    const account = await registerAccount(body.username, body.category);
    if (!account) {
      return createAuthErrorResponse('USERNAME_TAKEN');
    }

    const response: RegisterAccountResponse = {
      username: account.username,
      password: account.password,
    };
    return createNoStoreJsonResponse(response, 201);
  });
}
