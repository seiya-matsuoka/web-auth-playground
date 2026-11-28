import type { Metadata } from 'next';

import { LoginForm } from '../../../components/auth/login-form';
import { SignedOutOnly } from '../../../components/auth/signed-out-only';
import { authMessages } from '../../../features/auth/messages.ja';

export const metadata: Metadata = { title: authMessages.login.title };

/** 未ログインの利用者に、学習用アカウントでログインするフォームを提供する。 */
export default function LoginPage() {
  return (
    <SignedOutOnly title={authMessages.login.title}>
      <LoginForm />
    </SignedOutOnly>
  );
}
