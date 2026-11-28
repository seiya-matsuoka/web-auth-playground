'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { requestRegistration } from '../../features/auth/client/auth-api';
import { useAuthFormUsername } from '../../features/auth/client/providers/auth-form-username';
import { useAuthMutation } from '../../features/auth/client/use-auth-mutation';
import { authMessages, getAuthErrorMessage } from '../../features/auth/messages.ja';
import { Panel } from '../layout/panel';
import { Notice } from '../ui/notice';
import { IssuedPasswordView } from './issued-password-view';
import { RegistrationForm } from './registration-form';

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

  function submitRegistration() {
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
        <RegistrationForm
          username={username}
          pending={busy}
          onUsernameChange={setUsername}
          onRegister={submitRegistration}
        />
      ) : (
        <IssuedPasswordView password={issuedPassword} onShowLogin={continueToLogin} />
      )}
      {busy && <Notice kind="status">{authMessages.pending}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
    </Panel>
  );
}
