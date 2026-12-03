'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Notice } from '../../../components/ui/notice';
import { useCurrentAccount } from '../../../features/auth/client/hooks/use-current-account';
import { authMessages } from '../../../features/auth/messages.ja';
import { SessionCheckPanel } from '../../_components/session-check-panel';
import { SignedInPanel } from './signed-in-panel';

/** セッション確認結果に応じて、本人情報の表示、ログインへの遷移、確認の再試行を扱う。 */
export function AccountScreen() {
  const router = useRouter();
  const { result, retry } = useCurrentAccount();
  const [needsDeletionConfirmation, setNeedsDeletionConfirmation] = useState(false);

  useEffect(() => {
    if (result.kind === 'unauthenticated') {
      router.replace('/login');
    }
  }, [result.kind, router]);

  function recheckAccountAfterDeletionRejection() {
    // 本人確認をやり直して、以前のユーザー名と開いていた削除確認を表示から外す。
    setNeedsDeletionConfirmation(true);
    retry();
  }

  if (result.kind === 'authenticated') {
    return (
      <div className="grid gap-3">
        {needsDeletionConfirmation && (
          <Notice kind="error">{authMessages.accountDeletion.reconfirm}</Notice>
        )}
        <SignedInPanel
          username={result.account.username}
          etag={result.etag}
          onDeletionConfirmationRejected={recheckAccountAfterDeletionRejection}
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
