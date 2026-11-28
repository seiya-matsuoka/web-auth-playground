import type { ReactNode } from 'react';

type NoticeProps = {
  kind: 'status' | 'error';
  children: ReactNode;
};

/** 処理の進行や結果を共通の形式で表示し、通知の種類に応じた読み上げの役割を付ける。 */
export function Notice({ kind, children }: NoticeProps) {
  if (kind === 'error') {
    return (
      <p className="text-sm text-danger" role="alert">
        {children}
      </p>
    );
  }

  return <p role="status">{children}</p>;
}
