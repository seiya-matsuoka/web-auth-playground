import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Panel } from '../../../components/layout/panel';
import { Button } from '../../../components/ui/button';
import { Notice } from '../../../components/ui/notice';
import { requestLogout } from '../../../features/auth/client/auth-api';
import { useAuthMutation } from '../../../features/auth/client/hooks/use-auth-mutation';
import { useLogoutNotice } from '../../../features/auth/client/providers/logout-notice';
import { authMessages, getAuthErrorMessage } from '../../../features/auth/messages.ja';

/** 認証済みのユーザー名を表示し、現在のセッションのログアウトと結果の通知を担当する。 */
export function SignedInPanel({ username }: { username: string }) {
  const router = useRouter();
  const { announceLogout } = useLogoutNotice();
  const { pending, runMutation } = useAuthMutation();
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const busy = pending || leaving;

  function logout() {
    if (busy) {
      return;
    }

    void runMutation(async (signal) => {
      setError(null);
      const result = await requestLogout(signal);
      if (signal.aborted) {
        return;
      }

      if (result.kind === 'failure') {
        setError(getAuthErrorMessage(result.code, authMessages.signedIn.logoutFailure));
        return;
      }

      setLeaving(true);
      announceLogout();
      router.replace('/login');
    });
  }

  return (
    <Panel pending={busy}>
      <h1 className="text-page-heading font-semibold">{authMessages.signedIn.pageTitle}</h1>
      <p>{authMessages.signedIn.title}</p>
      <p>
        {authMessages.username.label} {username}
      </p>
      <Button onClick={logout} disabled={busy}>
        {authMessages.signedIn.logout}
      </Button>
      {busy && <Notice kind="status">{authMessages.pending}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
    </Panel>
  );
}
