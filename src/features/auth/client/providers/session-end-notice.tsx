'use client';

/*
 * ログアウトとアカウント削除の成功通知を、ページ遷移をまたいで受け渡す状態を管理する。
 */

import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

/** 本人情報画面の操作が成功した後、ログイン画面に渡す通知の種類。 */
export type SessionEndReason = 'logout' | 'account-deletion';

type SessionEndNotice = {
  notice: SessionEndReason | null;
  announce: (reason: SessionEndReason) => void;
  dismiss: () => void;
};

const SessionEndNoticeContext = createContext<SessionEndNotice | null>(null);

/**
 * ログアウトまたはアカウント削除の成功通知を、遷移先のログインフォームに一度だけ渡す。
 * ログインページからの離脱時と、履歴からのページ復元時に通知を破棄する。
 */
export function SessionEndNoticeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [previousPathname, setPreviousPathname] = useState(pathname);
  // 本人情報画面とログイン画面を包むルートレイアウトに、遷移先で表示する通知を保持する。
  const [notice, setNotice] = useState<SessionEndReason | null>(null);

  if (pathname !== previousPathname) {
    setPreviousPathname(pathname);
    // 表示先であるログイン画面を離れた時点で、次の訪問に持ち越さないよう通知を消す。
    if (previousPathname === '/login') {
      setNotice(null);
    }
  }

  useEffect(() => {
    function clearRestoredNotice(event: PageTransitionEvent) {
      if (event.persisted) {
        // 履歴に保存された以前の通知を、復元した画面でもう一度表示しないようにする。
        setNotice(null);
      }
    }

    window.addEventListener('pageshow', clearRestoredNotice);
    return () => window.removeEventListener('pageshow', clearRestoredNotice);
  }, []);

  return (
    <SessionEndNoticeContext
      value={{
        notice: pathname === '/login' ? notice : null,
        announce: setNotice,
        dismiss: () => setNotice(null),
      }}
    >
      {children}
    </SessionEndNoticeContext>
  );
}

/**
 * 表示する通知の種類と、遷移元で通知を登録し、遷移先で通知を消す操作を取得する。
 *
 * @throws 通知を管理する Provider の外で呼び出した場合。
 */
export function useSessionEndNotice(): SessionEndNotice {
  const value = useContext(SessionEndNoticeContext);
  if (!value) {
    throw new Error('SessionEndNoticeProvider is required');
  }
  return value;
}
