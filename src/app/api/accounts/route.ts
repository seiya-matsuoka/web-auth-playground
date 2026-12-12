/*
 * アカウント登録の HTTP 入口として、入力の検証、登録結果の応答、応答後の期限切れデータ削除の予約を担当する。
 */

import {
  isAccountCategory,
  isValidUsernameFormat,
  type RegisterAccountResponse,
} from '../../../features/auth/contract';
import { scheduleExpiredAuthDataCleanup } from '../../../features/auth/server/http/expired-auth-data-cleanup';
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
      const response = createAuthErrorResponse('USERNAME_TAKEN');
      // 期限切れの同名行が残っている場合も、重複の応答後に削除を試みる。
      scheduleExpiredAuthDataCleanup();
      return response;
    }

    const responseBody: RegisterAccountResponse = {
      username: account.username,
      password: account.password,
    };
    const response = createNoStoreJsonResponse(responseBody, 201);
    scheduleExpiredAuthDataCleanup();
    return response;
  });
}
