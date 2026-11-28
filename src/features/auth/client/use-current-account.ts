/*
 * 認証関連のページに、本人情報の取得・再試行・中断を含むセッション確認の状態を提供する。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { getCurrentAccount, type CurrentAccountResult } from './auth-api';

type AccountCheckResult = { kind: 'checking' } | CurrentAccountResult;

/**
 * ページを開いたときとブラウザがページを復元したときに、現在のセッションを確認する。
 *
 * @returns 確認中または取得結果を表す `result` と、確認をやり直す `retry`。
 */
export function useCurrentAccount() {
  const [result, setResult] = useState<AccountCheckResult>({ kind: 'checking' });
  const activeRequest = useRef<AbortController | null>(null);

  const cancelCheck = useCallback(() => {
    activeRequest.current?.abort();
    activeRequest.current = null;
  }, []);

  const checkCurrentAccount = useCallback(() => {
    cancelCheck();

    const controller = new AbortController();
    activeRequest.current = controller;
    void getCurrentAccount(controller.signal).then((account) => {
      if (!controller.signal.aborted) {
        activeRequest.current = null;
        setResult(account);
      }
    });
  }, [cancelCheck]);

  function retry() {
    setResult({ kind: 'checking' });
    checkCurrentAccount();
  }

  useEffect(() => {
    function prepareForPageCache(event: PageTransitionEvent) {
      cancelCheck();
      if (event.persisted) {
        // ブラウザが DOM を保存する前に本人情報やフォームを外し、発行済みパスワードも破棄する。
        flushSync(() => setResult({ kind: 'checking' }));
      }
    }

    function checkOnPageRestore(event: PageTransitionEvent) {
      if (event.persisted) {
        checkCurrentAccount();
      }
    }

    checkCurrentAccount();
    window.addEventListener('pagehide', prepareForPageCache);
    window.addEventListener('pageshow', checkOnPageRestore);

    return () => {
      cancelCheck();
      window.removeEventListener('pagehide', prepareForPageCache);
      window.removeEventListener('pageshow', checkOnPageRestore);
    };
  }, [cancelCheck, checkCurrentAccount]);

  return { result, retry };
}
