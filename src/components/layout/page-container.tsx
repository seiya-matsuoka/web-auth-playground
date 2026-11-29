import type { ReactNode } from 'react';

/** 各ページの本文に共通の表示幅と余白を適用する。 */
export function PageContainer({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-page px-page-gutter py-page-block">{children}</main>;
}
