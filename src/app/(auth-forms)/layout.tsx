import type { ReactNode } from 'react';

import { AuthFormUsernameProvider } from '../../features/auth/client/providers/auth-form-username';

/** ログインと登録で入力したユーザー名を共有する範囲を定める。 */
export default function AuthFormsLayout({ children }: { children: ReactNode }) {
  return <AuthFormUsernameProvider>{children}</AuthFormUsernameProvider>;
}
