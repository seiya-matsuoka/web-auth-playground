'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';

import { useCurrentAccount } from '../../../features/auth/client/hooks/use-current-account';
import { SessionCheckPanel } from '../../_components/session-check-panel';

/**
 * セッション確認後に未ログインの利用者へフォームを表示する。
 * ログイン済みの利用者は本人情報ページへ案内する。
 */
export function SignedOutOnly({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const { result, retry } = useCurrentAccount();

  useEffect(() => {
    if (result.kind === 'authenticated') {
      router.replace('/account');
    }
  }, [result.kind, router]);

  if (result.kind === 'unauthenticated') {
    return children;
  }

  return (
    <SessionCheckPanel title={title} onRetry={result.kind === 'unavailable' ? retry : undefined} />
  );
}
