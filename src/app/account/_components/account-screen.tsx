'use client';

/*
 * 本人情報の取得結果に応じて、本人情報パネルとセッション確認の表示を切り替える。
 */

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Notice } from '../../../components/ui/notice';
import { useCurrentAccount } from '../../../features/auth/client/hooks/use-current-account';
import { authMessages } from '../../../features/auth/client/messages.ja';
import { SessionCheckPanel } from '../../_components/session-check-panel';
import { SignedInPanel } from './signed-in-panel';

/** セッション確認結果に応じて、本人情報の表示、ログインへの遷移、確認の再試行を扱う。 */
export function AccountScreen() {
  const router = useRouter();
  const { result, retry } = useCurrentAccount();
  const [recheckMessage, setRecheckMessage] = useState<string | null>(null);

  useEffect(() => {
    if (result.kind === 'unauthenticated') {
      router.replace('/login');
    }
  }, [result.kind, router]);

  function recheckAccount(message?: string) {
    // 再確認中はパネルを外し、以前の区分・取得結果・削除確認を破棄する。
    setRecheckMessage(message ?? null);
    retry();
  }

  if (result.kind === 'authenticated') {
    return (
      <div data-account-category={result.account.category} className="grid gap-3">
        {recheckMessage && <Notice kind="error">{recheckMessage}</Notice>}
        <SignedInPanel
          username={result.account.username}
          category={result.account.category}
          etag={result.etag}
          onAccountRecheck={recheckAccount}
        />
      </div>
    );
  }

  return (
    <SessionCheckPanel
      title={authMessages.signedIn.pageTitle}
      onRetry={result.kind === 'unavailable' ? retry : undefined}
    />
  );
}
