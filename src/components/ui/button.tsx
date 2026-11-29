import type { ComponentProps } from 'react';

export type ButtonVariant = 'primary' | 'secondary';
type ButtonProps = Omit<ComponentProps<'button'>, 'className'> & { variant?: ButtonVariant };

const baseClasses =
  'inline-flex w-fit items-center rounded border px-3 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60 aria-disabled:opacity-60';
const variantClasses: Record<ButtonVariant, string> = {
  primary: 'border-action bg-action text-on-action',
  secondary: 'border-control-border',
};

/** 操作ボタンとページ移動リンクで、強調度に応じたスタイルを共有する。 */
export function getButtonClassName(variant: ButtonVariant = 'primary'): string {
  return `${baseClasses} ${variantClasses[variant]}`;
}

/** 共通スタイルの操作ボタンを提供する。既定の `type` は `button` とし、フォーム内の意図しない送信を防ぐ。 */
export function Button({ variant, type = 'button', ...props }: ButtonProps) {
  return <button {...props} type={type} className={getButtonClassName(variant)} />;
}
