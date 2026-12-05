'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Panel } from '../../../../components/layout/panel';
import { Button } from '../../../../components/ui/button';
import { ButtonLink } from '../../../../components/ui/button-link';
import { Notice } from '../../../../components/ui/notice';
import { TextField } from '../../../../components/ui/text-field';
import { requestLogin } from '../../../../features/auth/client/auth-api';
import { useAuthMutation } from '../../../../features/auth/client/hooks/use-auth-mutation';
import { authMessages, getAuthErrorMessage } from '../../../../features/auth/client/messages.ja';
import { useAuthFormUsername } from '../../../../features/auth/client/providers/auth-form-username';
import { useSessionEndNotice } from '../../../../features/auth/client/providers/session-end-notice';
import {
  LEARNING_PASSWORD_LENGTH,
  LEARNING_PASSWORD_PATTERN,
} from '../../../../features/auth/contract';
import { UsernameField } from '../../_components/username-field';

const sessionEndMessages = {
  logout: authMessages.signedIn.logoutSuccess,
  'account-deletion': authMessages.accountDeletion.success,
};

/** ログインの入力と失敗時の案内を扱い、成功後は本人情報を確認するページに案内する。 */
export function LoginForm() {
  const router = useRouter();
  const { username, setUsername } = useAuthFormUsername();
  const { notice, dismiss } = useSessionEndNotice();
  const { pending, runMutation } = useAuthMutation();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const busy = pending || leaving;

  function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) {
      return;
    }

    void runMutation(async (signal) => {
      dismiss();
      setError(null);
      const result = await requestLogin({ username, password }, signal);
      if (signal.aborted) {
        return;
      }

      if (result.kind === 'failure') {
        setError(getAuthErrorMessage(result.code, authMessages.login.failure));
        return;
      }

      // 入力した値を外してから、Cookie を使って本人情報を確認するページへ進む。
      setPassword('');
      setLeaving(true);
      router.replace('/account');
    });
  }

  return (
    <Panel pending={busy}>
      <h1 className="text-page-heading font-semibold">{authMessages.login.title}</h1>
      <form className="grid gap-3" onSubmit={submitLogin} autoComplete="off">
        <UsernameField username={username} onUsernameChange={setUsername} disabled={busy} />
        <TextField
          label={authMessages.login.passwordLabel}
          hint={authMessages.login.passwordHint}
          name="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          pattern={LEARNING_PASSWORD_PATTERN}
          maxLength={LEARNING_PASSWORD_LENGTH}
          disabled={busy}
          required
        />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy}>
            {authMessages.login.title}
          </Button>
          <ButtonLink href="/register" variant="secondary" disabled={busy}>
            {authMessages.login.register}
          </ButtonLink>
        </div>
      </form>
      {busy && <Notice kind="status">{authMessages.pending}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="status">{sessionEndMessages[notice]}</Notice>}
    </Panel>
  );
}
