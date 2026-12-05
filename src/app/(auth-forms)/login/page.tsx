import type { Metadata } from 'next';

import { authMessages } from '../../../features/auth/client/messages.ja';
import { SignedOutOnly } from '../_components/signed-out-only';
import { LoginForm } from './_components/login-form';

export const metadata: Metadata = { title: authMessages.login.title };

/** 未ログインの利用者に、学習用アカウントでログインするフォームを提供する。 */
export default function LoginPage() {
  return (
    <SignedOutOnly title={authMessages.login.title}>
      <LoginForm />
    </SignedOutOnly>
  );
}
