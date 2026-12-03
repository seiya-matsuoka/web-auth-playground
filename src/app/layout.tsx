import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { PageContainer } from '../components/layout/page-container';
import { SessionEndNoticeProvider } from '../features/auth/client/providers/session-end-notice';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'web-auth-playground',
    template: '%s | web-auth-playground',
  },
  description: 'Web の認証・セッション管理・認可を試す学習用アプリ',
};

/** 共通スタイルと文書の言語を App Router 配下の全ページに適用する。 */
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ja">
      <body className="bg-background text-foreground">
        <PageContainer>
          <header className="mb-6">
            <p className="text-2xl font-semibold">web-auth-playground</p>
            <p className="mt-2">Web の認証・セッション管理・認可を試す学習用アプリ。</p>
          </header>
          <SessionEndNoticeProvider>{children}</SessionEndNoticeProvider>
        </PageContainer>
      </body>
    </html>
  );
}
