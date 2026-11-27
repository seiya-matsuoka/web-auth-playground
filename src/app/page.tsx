import { AuthPlayground } from './auth-playground';

/** ページの共通部分を表示し、ブラウザで認証の状態を確認する画面を置く。 */
export default function HomePage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">web-auth-playground</h1>
      <p className="mt-2">Web の認証・セッション管理・認可を試す学習用アプリ。</p>
      <AuthPlayground />
    </main>
  );
}
