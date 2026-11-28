import type { Metadata } from 'next';

import { AccountScreen } from '../../components/account/account-screen';
import { authMessages } from '../../features/auth/messages.ja';

export const metadata: Metadata = { title: authMessages.signedIn.pageTitle };

/** セッションの確認から始め、本人の情報とログアウト操作を提供するページ。 */
export default function AccountPage() {
  return <AccountScreen />;
}
