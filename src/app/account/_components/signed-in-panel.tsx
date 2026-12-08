import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { Panel } from '../../../components/layout/panel';
import { Button } from '../../../components/ui/button';
import { Notice } from '../../../components/ui/notice';
import { requestAccountDeletion, requestLogout } from '../../../features/auth/client/auth-api';
import { useAuthMutation } from '../../../features/auth/client/hooks/use-auth-mutation';
import { authMessages, getAuthErrorMessage } from '../../../features/auth/client/messages.ja';
import {
  useSessionEndNotice,
  type SessionEndReason,
} from '../../../features/auth/client/providers/session-end-notice';
import type { AccountCategory } from '../../../features/auth/contract';
import { CategoryInformationSection } from './category-information-section';

type SignedInPanelProps = {
  username: string;
  category: AccountCategory;
  etag: string;
  onDeletionConfirmationRejected: () => void;
  onSessionInvalid: () => void;
};

/** 本人情報と削除の確認を表示し、ログアウトまたはアカウント削除の結果に応じて案内する。 */
export function SignedInPanel({
  username,
  category,
  etag,
  onDeletionConfirmationRejected,
  onSessionInvalid,
}: SignedInPanelProps) {
  const router = useRouter();
  const { announce } = useSessionEndNotice();
  const { pending, runMutation } = useAuthMutation();
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const openDeletionButton = useRef<HTMLButtonElement>(null);
  const cancelDeletionButton = useRef<HTMLButtonElement>(null);
  const restoreDeletionFocus = useRef(false);
  const busy = pending || leaving;

  useEffect(() => {
    if (confirmingDeletion) {
      // 確認を開いた操作の直後に削除が確定しないよう、取り消せる操作にフォーカスを移す。
      cancelDeletionButton.current?.focus();
    } else if (restoreDeletionFocus.current) {
      restoreDeletionFocus.current = false;
      openDeletionButton.current?.focus();
    }
  }, [confirmingDeletion]);

  function openDeletionConfirmation() {
    setError(null);
    setConfirmingDeletion(true);
  }

  function cancelDeletion() {
    restoreDeletionFocus.current = true;
    setError(null);
    setConfirmingDeletion(false);
  }

  function endSession(reason: SessionEndReason) {
    if (busy) {
      return;
    }

    void runMutation(async (signal) => {
      setError(null);
      const deletingAccount = reason === 'account-deletion';
      const result = deletingAccount
        ? await requestAccountDeletion(etag, signal)
        : await requestLogout(signal);
      if (signal.aborted) {
        return;
      }

      if (result.kind === 'failure') {
        // 確認画面を表示した後にセッションが失効した場合は、成功通知を出さずログインへ戻す。
        if (deletingAccount && result.code === 'UNAUTHENTICATED') {
          setLeaving(true);
          router.replace('/login');
          return;
        }

        if (
          deletingAccount &&
          (result.code === 'PRECONDITION_FAILED' || result.code === 'PRECONDITION_REQUIRED')
        ) {
          onDeletionConfirmationRejected();
          return;
        }

        const fallback = deletingAccount
          ? authMessages.accountDeletion.failure
          : authMessages.signedIn.logoutFailure;
        setError(getAuthErrorMessage(result.code, fallback));
        return;
      }

      setLeaving(true);
      announce(reason);
      router.replace('/login');
    });
  }

  return (
    <Panel pending={busy}>
      <h1 className="text-page-heading font-semibold">{authMessages.signedIn.pageTitle}</h1>
      {!leaving && (
        <>
          <p>{authMessages.signedIn.title}</p>
          <p>
            {authMessages.username.label} {username}
          </p>
          <p>
            {authMessages.category.label} {authMessages.category.names[category]}
          </p>
          {confirmingDeletion ? (
            <section
              aria-labelledby="account-deletion-title"
              className="grid gap-3 rounded-panel border border-control-border p-3"
            >
              <h2 className="font-semibold" id="account-deletion-title">
                {authMessages.accountDeletion.title}
              </h2>
              <p>{authMessages.accountDeletion.impact}</p>
              <div className="flex flex-wrap gap-3">
                <Button ref={cancelDeletionButton} onClick={cancelDeletion} disabled={busy}>
                  {authMessages.accountDeletion.cancel}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => endSession('account-deletion')}
                  disabled={busy}
                >
                  {authMessages.accountDeletion.confirm}
                </Button>
              </div>
            </section>
          ) : (
            <>
              <CategoryInformationSection
                category={category}
                disabled={busy}
                onUnauthenticated={onSessionInvalid}
              />
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => endSession('logout')} disabled={busy}>
                  {authMessages.signedIn.logout}
                </Button>
                <Button
                  ref={openDeletionButton}
                  variant="secondary"
                  onClick={openDeletionConfirmation}
                  disabled={busy}
                >
                  {authMessages.accountDeletion.open}
                </Button>
              </div>
            </>
          )}
        </>
      )}
      {busy && <Notice kind="status">{authMessages.pending}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
    </Panel>
  );
}
