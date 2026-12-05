import type { Metadata } from 'next';

import { authMessages } from '../../features/auth/client/messages.ja';
import { AccountScreen } from './_components/account-screen';

export const metadata: Metadata = { title: authMessages.signedIn.pageTitle };

/** セッションの確認から始め、本人の情報とログアウト操作を提供するページ。 */
export default function AccountPage() {
  return <AccountScreen />;
}
