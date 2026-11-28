import type { Metadata } from 'next';

import { RegistrationFlow } from '../../../components/auth/registration-flow';
import { SignedOutOnly } from '../../../components/auth/signed-out-only';
import { authMessages } from '../../../features/auth/messages.ja';

export const metadata: Metadata = { title: authMessages.registration.title };

/** 未ログインの利用者に、アカウント登録から発行パスワードの確認までの画面を提供する。 */
export default function RegisterPage() {
  return (
    <SignedOutOnly title={authMessages.registration.title}>
      <RegistrationFlow />
    </SignedOutOnly>
  );
}
