import { useState } from 'react';

import { Button } from '../../../../components/ui/button';
import { Notice } from '../../../../components/ui/notice';
import { authMessages } from '../../../../features/auth/client/messages.ja';

type IssuedPasswordViewProps = {
  password: string;
  onShowLogin: () => void;
};

type CopyState = 'idle' | 'copying' | 'copied' | 'failure';

/**
 * 発行済みの学習用パスワードの表示とコピーを担当する。
 * 発行結果を保持する期間は登録フローが管理する。
 */
export function IssuedPasswordView({ password, onShowLogin }: IssuedPasswordViewProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const copying = copyState === 'copying';
  const messages = authMessages.issuedPassword;

  async function copyIssuedPassword() {
    setCopyState('copying');
    try {
      await navigator.clipboard.writeText(password);
      setCopyState('copied');
    } catch {
      // 権限などでコピーできなくても、利用者が表示中に値を控えられるようにする。
      setCopyState('failure');
    }
  }

  return (
    <>
      <h1 className="text-page-heading font-semibold">{messages.title}</h1>
      <p className="text-sm text-muted">{messages.hint}</p>
      <code className="rounded bg-background p-3 break-all select-all">{password}</code>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={copyIssuedPassword} disabled={copying}>
          {messages.copy}
        </Button>
        <Button onClick={onShowLogin} disabled={copying}>
          {messages.login}
        </Button>
      </div>
      {copying && <Notice kind="status">{authMessages.pending}</Notice>}
      {copyState === 'copied' && <Notice kind="status">{messages.copied}</Notice>}
      {copyState === 'failure' && <Notice kind="error">{messages.copyFailure}</Notice>}
    </>
  );
}
