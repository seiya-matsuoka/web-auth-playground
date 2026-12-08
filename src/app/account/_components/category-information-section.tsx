/*
 * 本人情報画面で、区分専用メモと有効アカウント数の取得先、実行中の状態、認可の結果を扱う。
 */

import { useEffect, useRef, useState } from 'react';

import { Button } from '../../../components/ui/button';
import { Notice } from '../../../components/ui/notice';
import {
  requestActiveAccountCount,
  requestCategorySample,
} from '../../../features/auth/client/auth-api';
import {
  authMessages,
  formatActiveAccountCountMessage,
} from '../../../features/auth/client/messages.ja';
import type { AccountCategory, CategorySampleKind } from '../../../features/auth/contract';
import { AccountCategorySelect } from '../../_components/account-category-select';

type CategoryInformationSectionProps = {
  category: AccountCategory;
  disabled: boolean;
  onUnauthenticated: () => void;
};

/** 共通の結果欄で表示する、許可された情報または再試行・拒否の案内。 */
type CategoryInformationDisplay = {
  kind: 'allowed' | 'forbidden' | 'unavailable';
  text: string;
};

/** 取得先の選択と結果欄を共有し、メモと有効アカウント数の認可を確認できるようにする。 */
export function CategoryInformationSection({
  category,
  disabled,
  onUnauthenticated,
}: CategoryInformationSectionProps) {
  const [target, setTarget] = useState(category);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CategoryInformationDisplay | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const busy = disabled || pending;
  const messages = authMessages.categoryInformation;

  useEffect(() => {
    return () => {
      // 本人情報の再確認やセッション終了でこの表示を外した後の応答を破棄する。
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, []);

  function changeTarget(nextCategory: AccountCategory) {
    if (activeRequest.current) {
      return;
    }
    setTarget(nextCategory);
    setResult(null);
  }

  /** 表示を現在の取得にひも付け、未認証の場合は本人情報の確認に戻す。 */
  async function loadInformation(information: CategorySampleKind | 'active-account-count') {
    // 再描画より先に操作が重なっても、同時に複数件を取得しない。
    if (disabled || activeRequest.current || (information === 'guide' && target !== category)) {
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    setResult(null);
    setPending(true);
    const requestingCount = information === 'active-account-count';
    const nextResult = requestingCount
      ? await requestActiveAccountCount(target, controller.signal)
      : await requestCategorySample(target, information, controller.signal);
    if (activeRequest.current !== controller) {
      return;
    }

    activeRequest.current = null;
    setPending(false);
    if (nextResult.kind === 'unauthenticated') {
      onUnauthenticated();
    } else if (nextResult.kind === 'allowed') {
      const text =
        'sample' in nextResult
          ? nextResult.sample.text
          : formatActiveAccountCountMessage(
              authMessages.category.names[nextResult.accountCount.category],
              nextResult.accountCount.count,
            );
      setResult({ kind: 'allowed', text });
    } else {
      const failureMessages = requestingCount ? messages.count : messages.sample;
      setResult({ kind: nextResult.kind, text: failureMessages[nextResult.kind] });
    }
  }

  return (
    <section
      aria-labelledby="category-information-title"
      aria-busy={pending}
      className="grid gap-3 rounded-panel border border-control-border p-3"
    >
      <h2 id="category-information-title" className="font-semibold">
        {messages.title}
      </h2>
      <AccountCategorySelect
        label={messages.target}
        value={target}
        onCategoryChange={changeTarget}
        disabled={busy}
      />
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() => void loadInformation('guide')}
          disabled={busy || target !== category}
          aria-describedby="category-sample-guide-availability"
        >
          {messages.guide}
        </Button>
        <Button onClick={() => void loadInformation('hint')} disabled={busy}>
          {messages.hint}
        </Button>
        <Button onClick={() => void loadInformation('active-account-count')} disabled={busy}>
          {messages.count.button}
        </Button>
      </div>
      <p id="category-sample-guide-availability" className="text-sm text-muted">
        {messages.guideAvailability}
      </p>
      {pending && <Notice kind="status">{authMessages.pending}</Notice>}
      {result?.kind === 'allowed' && (
        <Notice kind="status">
          <span className="block">{messages.allowed}</span>
          <span className="block">{result.text}</span>
        </Notice>
      )}
      {result?.kind === 'forbidden' && (
        <Notice kind="error">
          <span className="block">{messages.forbidden}</span>
          <span className="block">{result.text}</span>
        </Notice>
      )}
      {result?.kind === 'unavailable' && <Notice kind="error">{result.text}</Notice>}
    </section>
  );
}
