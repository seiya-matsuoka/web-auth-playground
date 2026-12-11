import { authMessages } from '../../features/auth/client/messages.ja';
import {
  ACCOUNT_CATEGORIES,
  isAccountCategory,
  type AccountCategory,
} from '../../features/auth/contract';

type AccountCategorySelectProps = {
  label: string;
  value: AccountCategory | '';
  onCategoryChange: (category: AccountCategory) => void;
  disabled?: boolean;
};

/** 登録、本人区分の変更、区分別の情報取得で使う共通の区分選択欄。 */
export function AccountCategorySelect({
  label,
  value,
  onCategoryChange,
  disabled,
}: AccountCategorySelectProps) {
  return (
    <label className="grid gap-2">
      <span>{label}</span>
      <select
        name="category"
        value={value}
        required
        disabled={disabled}
        onChange={(event) => {
          const category = event.currentTarget.value;
          if (isAccountCategory(category)) {
            onCategoryChange(category);
          }
        }}
        className="w-full rounded border border-control-border px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
      >
        <option value="" disabled hidden>
          {authMessages.category.placeholder}
        </option>
        {ACCOUNT_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {authMessages.category.names[category]}
          </option>
        ))}
      </select>
    </label>
  );
}
