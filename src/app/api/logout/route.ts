import type { NextRequest } from 'next/server';

import { logout } from '../../../server/auth';
import { SESSION_COOKIE, sessionResponse, withAllowedOrigin } from '../../../server/auth-http';

export const runtime = 'nodejs';

/** DB の失効処理が成功した後、ブラウザに Cookie の削除を指示する。 */
export function POST(request: NextRequest) {
  return withAllowedOrigin(request, async (appOrigin) => {
    await logout(request.cookies.get(SESSION_COOKIE)?.value);
    return sessionResponse(appOrigin);
  });
}
