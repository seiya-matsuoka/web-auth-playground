import { TextField } from '../../../components/ui/text-field';
import { authMessages } from '../../../features/auth/client/messages.ja';
import { USERNAME_MAX_LENGTH, USERNAME_PATTERN } from '../../../features/auth/contract';

type UsernameFieldProps = {
  username: string;
  onUsernameChange: (username: string) => void;
  disabled: boolean;
};

/** ログインと登録で、ユーザー名の入力制約と入力時の案内をそろえる。 */
export function UsernameField({ username, onUsernameChange, disabled }: UsernameFieldProps) {
  return (
    <TextField
      label={authMessages.username.label}
      hint={authMessages.username.hint}
      name="username"
      value={username}
      onChange={(event) => onUsernameChange(event.target.value)}
      pattern={USERNAME_PATTERN}
      maxLength={USERNAME_MAX_LENGTH}
      autoCapitalize="none"
      spellCheck={false}
      disabled={disabled}
      required
    />
  );
}
