'use client';

/*
 * 登録とログインの間で引き継ぐ入力状態を管理する。
 * 両フォームで共有する項目はユーザー名に限る。
 */

import { createContext, useContext, useState, type ReactNode } from 'react';

type AuthFormUsername = {
  username: string;
  setUsername: (username: string) => void;
};

const AuthFormUsernameContext = createContext<AuthFormUsername | null>(null);

/** 共通レイアウトが保持されている間、配下のフォームに同じ入力状態を提供する。 */
export function AuthFormUsernameProvider({ children }: { children: ReactNode }) {
  // ログイン・登録間の遷移で共通レイアウトが保持される間、両フォームがこの値を共有する。
  // 発行パスワードは、発行結果を表示する期間に限って登録フロー内の状態に保持する。
  const [username, setUsername] = useState('');

  return (
    <AuthFormUsernameContext value={{ username, setUsername }}>{children}</AuthFormUsernameContext>
  );
}

/**
 * フォーム間で共有するユーザー名と、その値を更新する手段を取得する。
 *
 * @throws ユーザー名を共有する Provider の外で呼び出した場合。
 */
export function useAuthFormUsername(): AuthFormUsername {
  const value = useContext(AuthFormUsernameContext);
  if (!value) {
    throw new Error('AuthFormUsernameProvider is required');
  }
  return value;
}
