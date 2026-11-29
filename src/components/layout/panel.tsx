import type { ReactNode } from 'react';

type PanelProps = {
  children: ReactNode;
  pending?: boolean;
};

/** フォームや結果表示に共通の枠を提供し、処理中の状態を支援技術に伝える。 */
export function Panel({ children, pending }: PanelProps) {
  return (
    <section
      className="grid gap-4 rounded-panel border border-surface-border bg-surface p-5"
      aria-busy={pending}
    >
      {children}
    </section>
  );
}
