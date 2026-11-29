import { useId, type ComponentProps } from 'react';

type TextFieldProps = Omit<ComponentProps<'input'>, 'id' | 'className' | 'aria-describedby'> & {
  label: string;
  hint?: string;
};

/** 入力欄の名前と補足を分けて関連付け、読み上げやキーボード操作でも利用できるようにする。 */
export function TextField({ label, hint, ...props }: TextFieldProps) {
  const inputId = useId();
  const hintId = hint ? `${inputId}-hint` : undefined;

  return (
    <div className="grid gap-2">
      <label htmlFor={inputId}>{label}</label>
      <input
        {...props}
        id={inputId}
        className="w-full rounded border border-control-border px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        aria-describedby={hintId}
      />
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
