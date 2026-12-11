# web-auth-playground 認証フローの構成図

登録・ログイン・本人情報の取得・ログアウト、本人区分の変更と本人削除、区分専用メモと有効アカウント数の取得について、画面の部品とサーバー側のモジュールの関係を示す。
API の入出力、データベース、認証の判定条件は [認証・認可設計](./auth-design.md) を参照する。
削除の確定と通知の流れは [本人によるアカウント削除](./auth-design.md#本人によるアカウント削除) を参照する。

## 画面とコンポーネントの関係

矢印は、レイアウトとページの組み合わせ、および画面の状態に応じた部品の表示を示す。

```mermaid
flowchart TD
    RootLayout["ルートレイアウト<br/>SessionEndNoticeProvider"]
    FormsLayout["(auth-forms) の共通レイアウト<br/>AuthFormUsernameProvider"]
    LoginPage["/login の page.tsx"]
    RegisterPage["/register の page.tsx"]
    AccountPage["/account の page.tsx"]
    LoginGate["SignedOutOnly"]
    RegisterGate["SignedOutOnly"]
    LoginForm["LoginForm"]
    RegistrationFlow["RegistrationFlow"]
    AccountScreen["AccountScreen"]
    UsernameField["UsernameField"]
    CategorySelect["AccountCategorySelect"]
    IssuedPasswordView["IssuedPasswordView"]
    SignedInPanel["SignedInPanel"]
    CategoryInformationSection["CategoryInformationSection"]
    SessionCheckPanel["SessionCheckPanel"]

    RootLayout --> FormsLayout
    RootLayout --> AccountPage
    FormsLayout --> LoginPage
    FormsLayout --> RegisterPage

    LoginPage --> LoginGate
    RegisterPage --> RegisterGate
    LoginGate -->|未ログイン| LoginForm
    RegisterGate -->|未ログイン| RegistrationFlow
    LoginForm --> UsernameField
    RegistrationFlow -->|発行前のフォーム| UsernameField
    RegistrationFlow -->|発行前のフォーム| CategorySelect
    RegistrationFlow -->|パスワード発行後| IssuedPasswordView

    AccountPage --> AccountScreen
    AccountScreen -->|認証済み| SignedInPanel
    SignedInPanel -->|本人の変更先| CategorySelect
    SignedInPanel -->|通常表示| CategoryInformationSection
    CategoryInformationSection -->|メモと件数の取得先| CategorySelect
    LoginGate -->|確認中・確認不能| SessionCheckPanel
    RegisterGate -->|確認中・確認不能| SessionCheckPanel
    AccountScreen -->|確認中・確認不能| SessionCheckPanel
```

- フォームの共通レイアウトは `AuthFormUsernameProvider` を通じて、`LoginForm` と `RegistrationFlow` で使うユーザー名を保持する。 [フォームの共通レイアウト](<../src/app/(auth-forms)/layout.tsx>)
- ルートレイアウトの `SessionEndNoticeProvider` は、`SignedInPanel` が登録したログアウト・本人削除の成功通知を、遷移先の `LoginForm` に渡す。 [ルートレイアウト](../src/app/layout.tsx)
- `SignedOutOnly` と `AccountScreen` は `useCurrentAccount` で本人確認を行い、確認不能の場合は `SessionCheckPanel` で再試行を案内する。 [本人確認の Hook](../src/features/auth/client/hooks/use-current-account.ts)
- `AccountCategorySelect` は登録時の区分、本人の変更先、メモ・件数の取得先の選択に使う。
  `CategoryInformationSection` はメモと件数で取得先・通信中の状態・結果欄を共有し、API の許可・拒否を表示する。 [区分の選択欄](../src/app/_components/account-category-select.tsx) · [区分別の情報の取得と結果表示](../src/app/account/_components/category-information-section.tsx)
- 区分変更後は `SignedInPanel` から `AccountScreen` に本人確認の再実行を依頼する。
  再取得した区分でパネルを表示し、変更先と取得先を初期化する。 [変更操作](../src/app/account/_components/signed-in-panel.tsx) · [本人情報画面](../src/app/account/_components/account-screen.tsx)
- 画面の表示文言は `client/messages.ja.ts` に置き、タイトルの文言はページのメタデータからも参照する。 [画面用の文言](../src/features/auth/client/messages.ja.ts)

ログイン済みで `/login` や `/register` を開くと `/account` へ移る。
未ログインで `/account` を開くと `/login` へ移る。

各ページの入口では、その画面に専用の部品と共用する部品を確認できる。 [ログインページ](<../src/app/(auth-forms)/login/page.tsx>)、[登録ページ](<../src/app/(auth-forms)/register/page.tsx>)、[本人情報ページ](../src/app/account/page.tsx)

## サーバー側のモジュール構成

矢印は、それぞれのモジュールが利用する処理や接続先を示す。

```mermaid
flowchart TD
    Routes["Route Handler<br/>POST /api/accounts ・ POST /api/login ・ POST /api/logout"]
    MeRoute["Route Handler<br/>GET ・ PATCH ・ DELETE /api/me"]
    SampleRoute["Route Handler<br/>GET /api/categories/{category}/samples/{sample}"]
    CountRoute["Route Handler<br/>GET /api/categories/{category}/active-account-count"]
    Http["server/http<br/>リクエスト・応答・Cookie"]
    UseCases["use-cases.ts<br/>登録・ログイン・本人確認・ログアウト<br/>区分変更・本人削除"]
    CategorySamples["category-samples.ts<br/>メモの取得を認可"]
    ActiveAccountCount["active-account-count.ts<br/>有効アカウント数の取得を認可"]
    CategorySampleTexts["server/messages.ja.ts<br/>メモの日本語本文"]
    Password["password.ts<br/>パスワードの生成・ハッシュ化・照合"]
    SessionToken["session-token.ts<br/>トークンの生成・形式確認・ハッシュ化"]
    AccountRepository["account-repository.ts<br/>アカウントの登録・取得・区分変更・削除"]
    SessionRepository["session-repository.ts<br/>セッションの作成・照合・失効<br/>有効アカウント数の集計"]
    Connection["infrastructure/postgres.ts<br/>接続プール"]
    Environment["infrastructure/env.ts<br/>実行時設定"]
    Database[("PostgreSQL<br/>accounts / sessions")]

    Routes --> Http
    Routes --> UseCases
    MeRoute --> Http
    MeRoute --> UseCases
    SampleRoute --> Http
    SampleRoute --> CategorySamples
    CountRoute --> Http
    CountRoute --> ActiveAccountCount
    CategorySamples -->|有効なセッションと本人区分の取得| UseCases
    CategorySamples -->|許可されたメモの本文| CategorySampleTexts
    ActiveAccountCount -->|形式確認とハッシュ化| SessionToken
    ActiveAccountCount -->|本人区分の照合と集計| SessionRepository
    Http -->|オリジン設定| Environment
    UseCases --> Password
    UseCases --> SessionToken
    UseCases --> AccountRepository
    UseCases --> SessionRepository
    AccountRepository --> Connection
    SessionRepository --> Connection
    Connection -->|DB 接続設定| Environment
    Connection --> Database
```

各 Route Handler が HTTP の入出力を扱い、対応するユースケースを呼び出す。 [登録](../src/app/api/accounts/route.ts)、[ログイン](../src/app/api/login/route.ts)、[本人情報・区分変更・本人削除](../src/app/api/me/route.ts)、[ログアウト](../src/app/api/logout/route.ts)

ユースケースが認証処理を組み立て、リポジトリが SQL を実行する。 [認証ユースケース](../src/features/auth/server/use-cases.ts)、[アカウントのリポジトリ](../src/features/auth/server/repositories/account-repository.ts)、[セッションのリポジトリ](../src/features/auth/server/repositories/session-repository.ts)、[初期スキーマ](../db/schema.sql)

区分変更と本人削除では、Route Handler が現在の本人情報と `If-Match` を照合する。
アカウント用のリポジトリは、アカウント行と操作元セッション行を順にロックして本人情報と有効期限を再確認する。 [本人アカウントの書き込み前の照合](./auth-design.md#本人アカウントの書き込み前の照合)

メモ取得では、Route Handler が渡す Cookie から本人の区分を取得し、取得先と一致した場合だけメモを返す。
メモの日本語本文を `server/messages.ja.ts` に定義し、`category-samples.ts` が区分と種類に対応付ける。 [区分の照合とメモの選択](../src/features/auth/server/category-samples.ts) · [サーバー専用の文言](../src/features/auth/server/messages.ja.ts)

件数取得では、セッションの有効性と本人区分を照合し、許可できる場合に同じ SQL 文で有効アカウント数を集計する。 [件数取得の認可](../src/features/auth/server/active-account-count.ts) · [有効アカウント数の取得の設計](./auth-design.md#有効アカウント数の取得)

## ログインから本人情報を表示するまで

パスワードの照合から Cookie の発行、その Cookie による本人情報の取得までの呼び出し順と応答を示す。

```mermaid
sequenceDiagram
    participant UI as 画面・Hook
    participant Client as auth-api.ts
    participant Route as Route Handler
    participant Auth as 認証処理・リポジトリ
    participant DB as PostgreSQL

    UI->>Client: LoginForm が requestLogin を呼ぶ
    Client->>Route: POST /api/login<br/>ユーザー名とパスワード
    Note over Route: Origin と入力形式を確認
    Route->>Auth: logInWithPassword
    Auth->>DB: 有効なアカウントを取得
    DB-->>Auth: アカウント ID とパスワードハッシュ
    Note over Auth: パスワードを照合し、セッショントークンを生成
    Auth->>DB: アカウントの期限を再確認し、<br/>セッショントークンのハッシュを保存
    DB-->>Auth: セッション作成結果
    Auth-->>Route: セッショントークン
    Route-->>Client: 204 と Set-Cookie
    Note over Client: Cookie はブラウザが保存する
    Client-->>UI: ログイン成功

    Note over UI: /account に遷移し、<br/>useCurrentAccount が確認を開始
    UI->>Client: getCurrentAccount
    Client->>Route: GET /api/me（Cookie 付き）
    Route->>Auth: getAuthenticatedAccount
    opt Cookie のトークンが所定の形式
        Auth->>DB: トークンのハッシュと<br/>セッション・アカウントの期限を照合
        DB-->>Auth: 有効な行があればユーザー名と区分
    end
    Auth-->>Route: 本人情報の照合結果
    alt 有効なセッションを確認できた
        Note over Route: 本人情報とセッションに対応する ETag を生成
        Route-->>Client: 200 と本人のユーザー名、区分、ETag
        Client-->>UI: 応答の形式を確認して本人情報と ETag を渡す
        Note over UI: SignedInPanel に区分名と対応する操作色を表示
    else Cookie の欠落・形式不正、または有効な行なし
        Route-->>Client: 401
        Client-->>UI: 未ログイン
        Note over UI: /login へ遷移
    end
```

通信失敗、サーバーエラー、形式が合わない成功応答では、画面はセッションを確認できない状態を表示し、再試行を案内する。 [認証クライアント API](../src/features/auth/client/auth-api.ts)、[本人情報画面の表示制御](../src/app/account/_components/account-screen.tsx)

## 区分変更から本人情報を再表示するまで

本人情報画面からの区分変更リクエストと、書き込みが成功した場合の再取得を示す。

```mermaid
sequenceDiagram
    participant UI as SignedInPanel / AccountScreen
    participant Client as auth-api.ts
    participant Route as /api/me の Route Handler
    participant Auth as 認証処理・リポジトリ
    participant DB as PostgreSQL

    UI->>Client: 変更先の区分と表示中の ETag
    Client->>Route: PATCH /api/me（Cookie と If-Match 付き）
    Note over Route: Origin を確認
    Route->>Auth: 有効なセッションと本人情報を取得
    Auth->>DB: セッションと本人アカウントを照合
    DB-->>Auth: 本人のユーザー名と区分
    Auth-->>Route: 照合結果
    Note over Route: 変更先の区分と If-Match を確認
    Route->>Auth: 照合した本人情報と変更先を渡す
    Auth->>DB: アカウント行、操作元セッション行を順にロック
    Auth->>DB: 本人情報と双方の有効期限を再確認
    alt 本人情報が一致し、双方が有効
        Auth->>DB: 区分を変更してコミット
        Auth-->>Route: 変更完了
        Route-->>Client: 204
        Client-->>UI: 本人情報の再取得を開始
        UI->>Client: getCurrentAccount
        Client->>Route: GET /api/me（同じ Cookie）
        Route->>Auth: 保存後の本人情報を取得
        Auth->>DB: セッションと本人アカウントを照合
        DB-->>Auth: 新区分を含む本人情報
        Auth-->>Route: 照合結果
        Route-->>Client: 200 と本人情報、ETag
        Client-->>UI: 新区分で画面を表示
    else 本人情報が不一致、またはセッション・アカウントが無効
        Auth-->>Route: 拒否理由
        Route-->>Client: 412 または 401
        Client-->>UI: 本人情報の再確認
    end
```

同じアカウントの別セッションでも、変更が確定した後に送るメモ・件数の取得は新区分で認可する。 [本人によるアカウント区分変更](./auth-design.md#本人によるアカウント区分変更)
