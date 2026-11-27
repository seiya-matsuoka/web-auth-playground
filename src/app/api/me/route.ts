import type { NextRequest } from 'next/server';

import { verifySession } from '../../../server/auth';
import { SESSION_COOKIE, authError, authJson, handleAuthRequest } from '../../../server/auth-http';

export const runtime = 'nodejs';

/** Cookie の照合で特定したアカウント以外の情報は返さない。 */
export function GET(request: NextRequest) {
  return handleAuthRequest(async () => {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const account = await verifySession(token);
    return account ? authJson(account, 200) : authError(401, 'UNAUTHENTICATED');
  });
}
