import { isLearningPassword, isUsername } from '../../../lib/auth-input';
import { login } from '../../../server/auth';
import {
  authError,
  readJsonObject,
  sessionResponse,
  withAllowedOrigin,
} from '../../../server/auth-http';

export const runtime = 'nodejs';

/** パスワードの照合後に、作成済みセッションの Cookie を返す。 */
export function POST(request: Request) {
  return withAllowedOrigin(request, async (appOrigin) => {
    const body = await readJsonObject(request);
    if (
      !body ||
      Object.keys(body).length !== 2 ||
      !isUsername(body.username) ||
      !isLearningPassword(body.password)
    ) {
      return authError(400, 'INVALID_INPUT');
    }

    const token = await login(body.username, body.password);
    return token ? sessionResponse(appOrigin, token) : authError(401, 'INVALID_CREDENTIALS');
  });
}
