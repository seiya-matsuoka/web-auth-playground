/*
 * 登録・ログイン・ログアウト・区分変更・アカウント削除で使う、変更リクエストの実行状態を管理する。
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
      // 画面から離れた後に応答を反映しないよう、呼び出し元に中断を通知する。
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, []);

  async function runMutation(operation: (signal: AbortSignal) => Promise<void>) {
    // pending は表示に使い、描画前に続けて届くイベントは同期的に参照できる ref で止める。
    if (activeRequest.current) {
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    setPending(true);
    try {
      await operation(controller.signal);
    } finally {
      // 離脱時に参照が破棄されることがあるため、完了した操作が現在も登録されている場合だけ表示を戻す。
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setPending(false);
      }
    }
  }

  return { pending, runMutation };
}
