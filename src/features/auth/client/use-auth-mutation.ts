/*
 * 登録・ログイン・ログアウトで再利用する、変更リクエストの実行状態を管理する。
 */

import { useEffect, useRef, useState } from 'react';

/**
 * ページ上の変更操作を一件ずつ受け付け、ページ離脱時に実行中の操作へ中断を通知する。
 *
 * @returns 処理中の表示に使う `pending` と、操作に中断シグナルを渡す `runMutation`。
 */
export function useAuthMutation() {
  const [pending, setPending] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, []);

  async function runMutation(operation: (signal: AbortSignal) => Promise<void>) {
    // 無効状態を描画する前にイベントが続けて届く場合も、二件目の送信を防ぐ。
    if (activeRequest.current) {
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    setPending(true);
    try {
      await operation(controller.signal);
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setPending(false);
      }
    }
  }

  return { pending, runMutation };
}
