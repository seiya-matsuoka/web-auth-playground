import { Panel } from '../../components/layout/panel';
import { Button } from '../../components/ui/button';
import { Notice } from '../../components/ui/notice';
import { authMessages } from '../../features/auth/client/messages.ja';

/** 認証関連のページで共有する、セッション確認中の表示と失敗時の再試行操作を提供する。 */
export function SessionCheckPanel({ title, onRetry }: { title: string; onRetry?: () => void }) {
  return (
    <Panel>
      <h1 className="text-page-heading font-semibold">{title}</h1>
      {onRetry ? (
        <>
          <Notice kind="error">{authMessages.session.failure}</Notice>
          <Button onClick={onRetry}>{authMessages.session.retry}</Button>
        </>
      ) : (
        <Notice kind="status">{authMessages.session.checking}</Notice>
      )}
    </Panel>
  );
}
