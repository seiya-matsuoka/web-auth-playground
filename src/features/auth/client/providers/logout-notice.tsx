'use client';

/*
 * ログアウト成功の通知を、ページ遷移をまたいで受け渡す状態を管理する。
 */

import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type LogoutNotice = {
  visible: boolean;
  announceLogout: () => void;
  dismissLogoutNotice: () => void;
};

const LogoutNoticeContext = createContext<LogoutNotice | null>(null);

/**
 * ログアウト成功の通知を、遷移先のログインフォームに一度だけ渡す。
 * ログインページからの離脱時と、履歴からのページ復元時に通知を破棄する。
 */
export function LogoutNoticeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [previousPathname, setPreviousPathname] = useState(pathname);
  const [hasLogoutNotice, setHasLogoutNotice] = useState(false);

  if (pathname !== previousPathname) {
    setPreviousPathname(pathname);
    if (previousPathname === '/login') {
      setHasLogoutNotice(false);
    }
  }

  useEffect(() => {
    function clearRestoredNotice(event: PageTransitionEvent) {
      if (event.persisted) {
        setHasLogoutNotice(false);
      }
    }

    window.addEventListener('pageshow', clearRestoredNotice);
    return () => window.removeEventListener('pageshow', clearRestoredNotice);
  }, []);

  return (
    <LogoutNoticeContext
      value={{
        visible: pathname === '/login' && hasLogoutNotice,
        announceLogout: () => setHasLogoutNotice(true),
        dismissLogoutNotice: () => setHasLogoutNotice(false),
      }}
    >
      {children}
    </LogoutNoticeContext>
  );
}

/**
 * ログアウト通知の表示状態と、遷移元から通知を登録し遷移先で消す操作を取得する。
 *
 * @throws ログアウト通知の Provider の外で呼び出した場合。
 */
export function useLogoutNotice(): LogoutNotice {
  const value = useContext(LogoutNoticeContext);
  if (!value) {
    throw new Error('LogoutNoticeProvider is required');
  }
  return value;
}
