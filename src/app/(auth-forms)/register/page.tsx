import type { Metadata } from 'next';

import { authMessages } from '../../../features/auth/client/messages.ja';
import { SignedOutOnly } from '../_components/signed-out-only';
import { RegistrationFlow } from './_components/registration-flow';

export const metadata: Metadata = { title: authMessages.registration.title };

/** 未ログインの利用者に、アカウント登録から発行パスワードの確認までの画面を提供する。 */
export default function RegisterPage() {
  return (
    <SignedOutOnly title={authMessages.registration.title}>
      <RegistrationFlow />
    </SignedOutOnly>
  );
}
