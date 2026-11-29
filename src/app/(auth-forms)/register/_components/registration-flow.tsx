'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Panel } from '../../../../components/layout/panel';
import { Button } from '../../../../components/ui/button';
import { ButtonLink } from '../../../../components/ui/button-link';
import { Notice } from '../../../../components/ui/notice';
import { requestRegistration } from '../../../../features/auth/client/auth-api';
import { useAuthMutation } from '../../../../features/auth/client/hooks/use-auth-mutation';
import { useAuthFormUsername } from '../../../../features/auth/client/providers/auth-form-username';
import { authMessages, getAuthErrorMessage } from '../../../../features/auth/messages.ja';
import { UsernameField } from '../../_components/username-field';
import { IssuedPasswordView } from './issued-password-view';

/**
 * アカウント登録を実行し、登録フォームから発行結果の表示へ切り替える。
 * 発行パスワードの保持は登録ページ内に限る。
 */
export function RegistrationFlow() {
  const router = useRouter();
  const { username, setUsername } = useAuthFormUsername();
  const { pending, runMutation } = useAuthMutation();
  const [issuedPassword, setIssuedPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const busy = pending || leaving;

  function submitRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) {
      return;
    }

    void runMutation(async (signal) => {
      setError(null);
      const result = await requestRegistration({ username }, signal);
      if (signal.aborted) {
        return;
      }

      if (result.kind === 'failure') {
        setError(getAuthErrorMessage(result.code, authMessages.registration.failure));
        return;
      }

      setUsername(result.account.username);
      setIssuedPassword(result.account.password);
    });
  }

  function continueToLogin() {
    setIssuedPassword(null);
    setLeaving(true);
    router.replace('/login');
  }

  return (
    <Panel pending={busy}>
      {issuedPassword === null ? (
        <>
          <h1 className="text-page-heading font-semibold">{authMessages.registration.title}</h1>
          <form className="grid gap-3" onSubmit={submitRegistration} autoComplete="off">
            <UsernameField username={username} onUsernameChange={setUsername} disabled={busy} />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={busy}>
                {authMessages.registration.submit}
              </Button>
              <ButtonLink href="/login" variant="secondary" disabled={busy}>
                {authMessages.registration.back}
              </ButtonLink>
            </div>
          </form>
        </>
      ) : (
        <IssuedPasswordView password={issuedPassword} onShowLogin={continueToLogin} />
      )}
      {busy && <Notice kind="status">{authMessages.pending}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
    </Panel>
  );
}
