/*
 * ログインの HTTP 入口として、入力の検証と認証結果に応じた Cookie の発行を担当する。
 */

import { isLearningPasswordFormat, isValidUsernameFormat } from '../../../features/auth/contract';
import {
  readJsonObjectBody,
  withSameOriginCheck,
} from '../../../features/auth/server/http/request';
import {
  createAuthErrorResponse,
  createNoStoreNoContentResponse,
} from '../../../features/auth/server/http/response';
import { setSessionCookie } from '../../../features/auth/server/http/session-cookie';
import { logInWithPassword } from '../../../features/auth/server/use-cases';

export const runtime = 'nodejs';

/** DB にセッションを作成できた場合だけブラウザへ Cookie を渡す。 */
export function POST(request: Request) {
  return withSameOriginCheck(request, async (appOrigin) => {
    const body = await readJsonObjectBody(request);
    if (
      !body ||
      Object.keys(body).length !== 2 ||
      !isValidUsernameFormat(body.username) ||
      !isLearningPasswordFormat(body.password)
    ) {
      return createAuthErrorResponse('INVALID_INPUT');
    }

    const token = await logInWithPassword(body.username, body.password);
    if (!token) {
      return createAuthErrorResponse('INVALID_CREDENTIALS');
    }

    const response = createNoStoreNoContentResponse();
    setSessionCookie(response, appOrigin, token);
    return response;
  });
}
