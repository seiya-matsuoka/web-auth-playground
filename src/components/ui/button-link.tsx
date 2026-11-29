import Link from 'next/link';
import type { ReactNode } from 'react';

import { getButtonClassName, type ButtonVariant } from './button';

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  disabled?: boolean;
};

/** ページへの移動をリンクとして提供し、操作ボタンと見た目をそろえる。 */
export function ButtonLink({ href, variant, children, disabled }: ButtonLinkProps) {
  const className = getButtonClassName(variant);

  if (disabled) {
    // 送信中はリンク先を持たせず、新規タブで開く操作も含めて画面内の移動を止める。
    return (
      <span className={className} role="link" aria-disabled="true">
        {children}
      </span>
    );
  }

  return (
    <Link className={className} href={href}>
      {children}
    </Link>
  );
}
