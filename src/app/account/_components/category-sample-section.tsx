/*
 * 本人情報画面で、取得先に応じたボタンの状態とサーバーの認可結果を表示する。
 */

import { useEffect, useRef, useState } from 'react';

import { Button } from '../../../components/ui/button';
import { Notice } from '../../../components/ui/notice';
import {
  requestCategorySample,
  type CategorySampleResult,
} from '../../../features/auth/client/auth-api';
import { authMessages } from '../../../features/auth/client/messages.ja';
import type { AccountCategory, CategorySampleKind } from '../../../features/auth/contract';
import { AccountCategorySelect } from '../../_components/account-category-select';

type CategorySampleSectionProps = {
  category: AccountCategory;
  disabled: boolean;
  onUnauthenticated: () => void;
};

/** 区分によるボタンの有効・無効と、取得 API の許可・拒否を比べられるようにする。 */
export function CategorySampleSection({
  category,
  disabled,
  onUnauthenticated,
}: CategorySampleSectionProps) {
  const [target, setTarget] = useState(category);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Exclude<
    CategorySampleResult,
    { kind: 'unauthenticated' }
  > | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const busy = disabled || pending;
  const messages = authMessages.categorySample;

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
  async function loadSample(sample: CategorySampleKind) {
    // 再描画より先に操作が重なっても、同時に複数件を取得しない。
    if (disabled || activeRequest.current || (sample === 'guide' && target !== category)) {
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    setResult(null);
    setPending(true);
    const nextResult = await requestCategorySample(target, sample, controller.signal);
    if (controller.signal.aborted) {
      return;
    }

    activeRequest.current = null;
    setPending(false);
    if (nextResult.kind === 'unauthenticated') {
      onUnauthenticated();
    } else {
      setResult(nextResult);
    }
  }

  return (
    <section
      aria-labelledby="category-sample-title"
      aria-busy={pending}
      className="grid gap-3 rounded-panel border border-control-border p-3"
    >
      <h2 id="category-sample-title" className="font-semibold">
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
          onClick={() => void loadSample('guide')}
          disabled={busy || target !== category}
          aria-describedby="category-sample-guide-availability"
        >
          {messages.guide}
        </Button>
        <Button onClick={() => void loadSample('hint')} disabled={busy}>
          {messages.hint}
        </Button>
      </div>
      <p id="category-sample-guide-availability" className="text-sm text-muted">
        {messages.guideAvailability}
      </p>
      {pending && <Notice kind="status">{authMessages.pending}</Notice>}
      {result?.kind === 'allowed' && (
        <Notice kind="status">
          <span className="block">{messages.allowed}</span>
          <span className="block">{result.sample.text}</span>
        </Notice>
      )}
      {result?.kind === 'forbidden' && (
        <Notice kind="error">
          <span className="block">{messages.forbidden}</span>
          <span className="block">{messages.forbiddenMessage}</span>
        </Notice>
      )}
      {result?.kind === 'unavailable' && <Notice kind="error">{messages.failure}</Notice>}
    </section>
  );
}
