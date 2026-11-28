import type { FormEvent } from 'react';

import { authMessages } from '../../features/auth/messages.ja';
import { Button } from '../ui/button';
import { ButtonLink } from '../ui/button-link';
import { UsernameField } from './username-field';

type RegistrationFormProps = {
  username: string;
  pending: boolean;
  onUsernameChange: (username: string) => void;
  onRegister: () => void;
};

/** 登録用のユーザー名入力と画面内の操作を提供し、登録の実行は呼び出し元に委ねる。 */
export function RegistrationForm({
  username,
  pending,
  onUsernameChange,
  onRegister,
}: RegistrationFormProps) {
  function submitRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onRegister();
  }

  return (
    <>
      <h1 className="text-page-heading font-semibold">{authMessages.registration.title}</h1>
      <form className="grid gap-3" onSubmit={submitRegistration} autoComplete="off">
        <UsernameField username={username} onUsernameChange={onUsernameChange} disabled={pending} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {authMessages.registration.submit}
          </Button>
          <ButtonLink href="/login" variant="secondary" disabled={pending}>
            {authMessages.registration.back}
          </ButtonLink>
        </div>
      </form>
    </>
  );
}
