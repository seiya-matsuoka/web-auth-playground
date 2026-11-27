'use client';

import { useEffect, useState, type FormEvent } from 'react';

import { LEARNING_PASSWORD_PATTERN, USERNAME_PATTERN } from '../lib/auth-input';

type Screen =
  | { kind: 'checking' }
  | { kind: 'check-error' }
  | { kind: 'login' }
  | { kind: 'register' }
  | { kind: 'issued'; password: string }
  | { kind: 'account'; username: string };

type Notice = { kind: 'status' | 'error'; message: string };

const apiMessages = new Map([
  ['INVALID_INPUT', 'ユーザー名や学習用パスワードの形式を確認してください。'],
  ['USERNAME_TAKEN', 'このユーザー名は登録済みです。別の名前を入力してください。'],
  [
    'INVALID_CREDENTIALS',
    'ユーザー名かパスワードを確認してください。期限切れの場合は新しく登録してください。',
  ],
  ['FORBIDDEN_ORIGIN', '開発手順に記載されたアプリの URL から、もう一度操作してください。'],
]);

/** 未ログインは 401 で判断し、通信やサーバーの失敗は再試行できる画面に分ける。 */
async function readSession(signal?: AbortSignal): Promise<Screen> {
  try {
    const response = await fetch('/api/me', { cache: 'no-store', signal });
    if (response.status === 401) {
      return { kind: 'login' };
    }
    if (response.ok) {
      const { username }: { username: string } = await response.json();
      return { kind: 'account', username };
    }
  } catch {
    // 通信が途切れた場合も、認証状態が失われたとみなさず、再確認できるようにする。
  }
  return { kind: 'check-error' };
}

/** サーバーのコードから画面向けの文言を選ぶ。解析できない応答には操作ごとの案内を使う。 */
async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body: { error?: { code?: unknown } } = await response.json();
    const code = body.error?.code;
    return typeof code === 'string' ? (apiMessages.get(code) ?? fallback) : fallback;
  } catch {
    return fallback;
  }
}

/** 登録結果をページ内にだけ保持し、ログイン状態は API の応答を基準に表示する。 */
export function AuthPlayground() {
  const [screen, setScreen] = useState<Screen>({ kind: 'checking' });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void readSession(controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setScreen(result);
      }
    });
    // 再マウントや画面を離れた後に、古い確認結果で状態を上書きしない。
    return () => controller.abort();
  }, []);

  function showAuthForm(kind: 'login' | 'register') {
    // 発行結果の画面を離れると、残るのは入力済みのユーザー名だけになる。
    setPassword('');
    setNotice(null);
    setScreen({ kind });
  }

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (screen.kind !== 'login' && screen.kind !== 'register')) {
      return;
    }

    const registering = screen.kind === 'register';
    const fallback = registering
      ? '登録できませんでした。時間をおいて再試行してください。'
      : 'ログインできませんでした。時間をおいて再試行してください。';
    setPending(true);
    setNotice(null);

    try {
      const response = await fetch(registering ? '/api/accounts' : '/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registering ? { username } : { username, password }),
      });

      if (!response.ok) {
        setNotice({ kind: 'error', message: await readErrorMessage(response, fallback) });
        return;
      }

      if (registering) {
        const issued: { username: string; password: string } = await response.json();
        setUsername(issued.username);
        setScreen({ kind: 'issued', password: issued.password });
      } else {
        // ログイン応答を受けた後、ブラウザが Cookie を送る別のリクエストで本人情報を得る。
        setPassword('');
        setScreen(await readSession());
      }
    } catch {
      setNotice({ kind: 'error', message: fallback });
    } finally {
      setPending(false);
    }
  }

  async function copyPassword() {
    if (screen.kind !== 'issued' || pending) {
      return;
    }
    setPending(true);
    try {
      await navigator.clipboard.writeText(screen.password);
      setNotice({ kind: 'status', message: '学習用パスワードをコピーしました。' });
    } catch {
      setNotice({
        kind: 'error',
        message: 'コピーできませんでした。表示された値を控えてください。',
      });
    } finally {
      setPending(false);
    }
  }

  async function retrySession() {
    setNotice(null);
    setScreen({ kind: 'checking' });
    setScreen(await readSession());
  }

  async function signOut() {
    if (pending) {
      return;
    }
    const fallback = 'ログアウトできませんでした。もう一度お試しください。';
    setPending(true);
    setNotice(null);

    try {
      const response = await fetch('/api/logout', { method: 'POST' });
      if (!response.ok) {
        setNotice({ kind: 'error', message: await readErrorMessage(response, fallback) });
        return;
      }

      // サーバーの失効が成功してから、未ログインの表示に切り替える。
      setUsername('');
      showAuthForm('login');
      setNotice({ kind: 'status', message: 'ログアウトしました。' });
    } catch {
      setNotice({ kind: 'error', message: fallback });
    } finally {
      setPending(false);
    }
  }

  const registering = screen.kind === 'register';

  return (
    <section className="auth-panel" aria-busy={pending}>
      {screen.kind === 'checking' && <p role="status">ログイン状態を確認中です。</p>}

      {screen.kind === 'check-error' && (
        <>
          <p role="alert">ログイン状態を確認できませんでした。</p>
          <button className="auth-button" type="button" onClick={retrySession}>
            再試行
          </button>
        </>
      )}

      {(screen.kind === 'login' || registering) && (
        <>
          <h2 className="auth-heading">{registering ? 'アカウント登録' : 'ログイン'}</h2>
          <form className="auth-form" onSubmit={submitCredentials} autoComplete="off">
            <label className="auth-field">
              ユーザー名
              <input
                className="auth-input"
                name="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                pattern={USERNAME_PATTERN}
                maxLength={16}
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="username-hint"
                disabled={pending}
                required
              />
            </label>
            <p className="auth-hint" id="username-hint">
              学習用の名前を半角英数字 3〜16 文字で入力してください。大文字・小文字を区別します。
            </p>
            {!registering && (
              <label className="auth-field">
                学習用パスワード
                <input
                  className="auth-input"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  pattern={LEARNING_PASSWORD_PATTERN}
                  maxLength={37}
                  disabled={pending}
                  required
                />
                <span className="auth-hint">登録時に発行された値を使ってください。</span>
              </label>
            )}
            <div className="auth-actions">
              <button className="auth-button" type="submit" disabled={pending}>
                {registering ? '登録する' : 'ログイン'}
              </button>
              <button
                className="auth-button-secondary"
                type="button"
                onClick={() => showAuthForm(registering ? 'login' : 'register')}
                disabled={pending}
              >
                {registering ? 'ログインに戻る' : '新規登録へ'}
              </button>
            </div>
          </form>
        </>
      )}

      {screen.kind === 'issued' && (
        <>
          <h2 className="auth-heading">発行した学習用パスワード</h2>
          <p className="auth-hint">
            この画面を離れる前に控えてください。利用期限は登録から 24 時間です。
          </p>
          <code className="auth-secret">{screen.password}</code>
          <div className="auth-actions">
            <button
              className="auth-button-secondary"
              type="button"
              onClick={copyPassword}
              disabled={pending}
            >
              コピー
            </button>
            <button
              className="auth-button"
              type="button"
              onClick={() => showAuthForm('login')}
              disabled={pending}
            >
              ログインに進む
            </button>
          </div>
        </>
      )}

      {screen.kind === 'account' && (
        <>
          <h2 className="auth-heading">ログイン中</h2>
          <p>ユーザー名 {screen.username}</p>
          <button className="auth-button" type="button" onClick={signOut} disabled={pending}>
            ログアウト
          </button>
        </>
      )}

      {pending && <p role="status">処理中です。</p>}
      {notice?.kind === 'error' && (
        <p className="auth-error" role="alert">
          {notice.message}
        </p>
      )}
      {notice?.kind === 'status' && <p role="status">{notice.message}</p>}
    </section>
  );
}
