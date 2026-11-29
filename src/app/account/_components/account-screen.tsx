'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { useCurrentAccount } from '../../../features/auth/client/hooks/use-current-account';
import { authMessages } from '../../../features/auth/messages.ja';
import { SessionCheckPanel } from '../../_components/session-check-panel';
import { SignedInPanel } from './signed-in-panel';

/** セッション確認結果に応じて、本人情報の表示、ログインへの遷移、確認の再試行を扱う。 */
export function AccountScreen() {
  const router = useRouter();
  const { result, retry } = useCurrentAccount();

  useEffect(() => {
    if (result.kind === 'unauthenticated') {
      router.replace('/login');
    }
  }, [result.kind, router]);

  if (result.kind === 'authenticated') {
    return <SignedInPanel username={result.account.username} />;
  }

  return (
    <SessionCheckPanel
      title={authMessages.signedIn.pageTitle}
      onRetry={result.kind === 'unavailable' ? retry : undefined}
    />
  );
}
