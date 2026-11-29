/*
 * 認証関連のページに、本人情報の取得・再試行・中断を含むセッション確認の状態を提供する。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { getCurrentAccount, type CurrentAccountResult } from '../auth-api';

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
    // 再試行や履歴復元で確認が重なった場合に備え、前の通信を先に中断する。
    cancelCheck();

    const controller = new AbortController();
    activeRequest.current = controller;
    void getCurrentAccount(controller.signal).then((account) => {
      // 中断された通信からも結果が返り得るため、シグナルを見て画面への反映を防ぐ。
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
        // ブラウザが DOM を保存する前に確認中の表示へ切り替え、本人情報やフォームを外す。
        // このとき登録フローも取り外され、部品内で保持していた発行パスワードが破棄される。
        flushSync(() => setResult({ kind: 'checking' }));
      }
    }

    function checkOnPageRestore(event: PageTransitionEvent) {
      if (event.persisted) {
        // ページを離れている間にセッションが変わる可能性があるため、現在の状態を API で確認する。
        checkCurrentAccount();
      }
    }

    checkCurrentAccount();
    window.addEventListener('pagehide', prepareForPageCache);
    window.addEventListener('pageshow', checkOnPageRestore);

    return () => {
      // 離脱したページの通信を中断し、そのページのために登録したイベントの監視を解除する。
      cancelCheck();
      window.removeEventListener('pagehide', prepareForPageCache);
      window.removeEventListener('pageshow', checkOnPageRestore);
    };
  }, [cancelCheck, checkCurrentAccount]);

  return { result, retry };
}
