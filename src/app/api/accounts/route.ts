import { isUsername } from '../../../lib/auth-input';
import { registerAccount } from '../../../server/auth';
import { authError, authJson, readJsonObject, withAllowedOrigin } from '../../../server/auth-http';

export const runtime = 'nodejs';

/** 新規アカウントを作り、発行した学習用パスワードをこの応答だけで返す。 */
export function POST(request: Request) {
  return withAllowedOrigin(request, async () => {
    const body = await readJsonObject(request);
    if (!body || Object.keys(body).length !== 1 || !isUsername(body.username)) {
      return authError(400, 'INVALID_INPUT');
    }

    const account = await registerAccount(body.username);
    return account ? authJson(account, 201) : authError(409, 'USERNAME_TAKEN');
  });
}
