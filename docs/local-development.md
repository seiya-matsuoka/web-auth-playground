# ローカル開発手順

[環境構築](./project-plan.md#環境構築) で用意したアプリと PostgreSQL を、リポジトリ直下から起動・確認する手順である。
コマンド例は Windows PowerShell 用である。

## 前提と依存関係

Node.js 24 系と npm、Linux コンテナを実行できる Docker Desktop と Docker Compose を使用する。
Node.js の基準バージョンは [.node-version](../.node-version) に記載し、GitHub Actions でも同じファイルを参照する。
`npm.cmd ci` で [package-lock.json](../package-lock.json) に従って依存関係を復元する。

Windows では、開発サーバーが依存ファイルを使用していると `npm ci` で置き換えられない場合がある。
開発サーバーを起動している場合は、依存関係を復元する前に停止する。 [アプリの起動と停止](#アプリの起動と停止)

```powershell
node --version
npm.cmd --version
docker compose version
npm.cmd ci
```

## PostgreSQL の起動と疎通確認

Compose の `db` サービスは `postgres:18.6-bookworm` を使用する。
DB データは、このプロジェクトの名前付きボリューム `pgdata` に保存する。 [Compose 設定](../compose.yaml)

`.env` が未作成の場合は、`.env.example` を複製する。

```powershell
Copy-Item -LiteralPath .env.example -Destination .env
```

`POSTGRES_PASSWORD` を英数字からなるローカル専用の値に変更し、`DATABASE_URL` のパスワード部分もそろえる。
ホスト側の接続先は既定で `127.0.0.1:15433` とする。
ポートを変える場合は、`POSTGRES_PORT` と `DATABASE_URL` の両方を更新する。
DB 名とユーザー名は `web_auth_playground` を使う。
`.env` は Git の管理対象外とする。

```powershell
docker compose up -d --wait db
docker compose ps db
npm.cmd run db:check
```

Compose のヘルスチェックは PostgreSQL が接続を受け付けられるか確認する。
`db:check` は `DATABASE_URL` を使い、Windows 側の Node.js から Postgres.js で `SELECT 1` を実行して、接続先と認証設定が合うかを確認する。
`db:check` が受け付ける接続先のホストは `127.0.0.1` に限る。

### 認証用テーブルの作成

DB の起動と疎通確認の後に、`db` サービス内の空の開発用 DB に [初期スキーマ](../db/schema.sql) を適用する。
区分列を含む `accounts` と `sessions` を作成してからアプリを起動する。

既存のボリュームを再利用する場合は、疎通確認に加え、テーブル定義が現行の初期スキーマと一致していることを確認する。
初期スキーマの `CREATE TABLE IF NOT EXISTS` は、すでに存在するテーブルの作成を省くため、再適用しても既存の列定義が残る。
旧スキーマのテーブルがある場合は、空の開発用 DB を用意して初期スキーマを適用する。

```powershell
Get-Content -LiteralPath db/schema.sql -Raw |
  docker compose exec -T db psql -X -v ON_ERROR_STOP=1 -U web_auth_playground -d web_auth_playground
```

## アプリの起動と停止

`.env` に、ブラウザで使うアプリのオリジンを `APP_ORIGIN` として設定する。
既定のポートを使うときは `APP_ORIGIN=http://127.0.0.1:3000` を設定する。
アプリのポートを変えるときは、ブラウザで開く URL のオリジンに合わせてこの設定も更新する。

`dev` は Next.js 開発サーバーの待受先を `127.0.0.1` に限定する。
Next.js のテレメトリーを無効にする環境変数を設定してから起動する。

```powershell
$env:NEXT_TELEMETRY_DISABLED = '1'
npm.cmd run dev
```

既定の URL は `http://127.0.0.1:3000/` である。
ターミナルに表示された URL をブラウザで開き、`/account` でセッションを確認する。
ログイン済みの場合は本人情報が表示され、未ログインの場合は `/login` に移る。
起動後の画面、API、DB の確認手順は [認証・認可のローカル確認](./auth-design.md#ローカルでの確認方法) を参照する。
本人による削除の操作と影響範囲は [アカウント削除の確認](./auth-design.md#アカウント削除の確認) に沿って確かめる。
区分の登録とメモ取得の許可・拒否は [アカウント区分による認可の確認](./auth-design.md#アカウント区分による認可の確認) に沿って確かめる。

ビルド済みのアプリをローカルで確認する場合は、開発サーバーを停止してから次のコマンドを実行する。
`start` にはローカルでのみ待ち受けるようにホストを指定する。

```powershell
$env:NEXT_TELEMETRY_DISABLED = '1'
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1
```

アプリを停止するには、起動したターミナルで `Ctrl+C` を押す。

DB は次のコマンドで停止する。
停止後もデータはこのプロジェクトの Docker ボリュームに残る。
同じボリュームを使う間は、初期化時に設定したユーザー名とパスワードで接続する。

```powershell
docker compose stop db
docker compose ps --all db
```

`db` サービスの状態が `Exited` になったことを確認する。

## 書式・lint・型チェック・ビルド

書式をそろえるときは `npm.cmd run format` を実行する。
ファイルを書き換えずに確認するときは `npm.cmd run format:check` を実行する。
コード、設定、計画書・設計書などの Markdown が対象で、`AGENTS.md`、`.env*`、生成ファイルなどは `.prettierignore` で除外する。
Markdown の文章の改行は維持し、Tailwind CSS のクラスは `src/app/globals.css` の定義を参照して整列する。

`npm.cmd run check` は、書式チェック、lint、Next.js のルート型の生成を含む型チェックを順に実行する。
ビルドも確認するときは `npm.cmd run verify` を実行する。

```powershell
$env:NEXT_TELEMETRY_DISABLED = '1'
npm.cmd run verify
```

`main` 向け PR の GitHub Actions も、`npm ci` の後に同じ `npm run verify` を実行する。
DB への疎通は、[PostgreSQL の起動と疎通確認](#postgresql-の起動と疎通確認) の手順でローカル環境から確認する。

ローカルの一括検証が、今回の変更に関係しない Git 管理外の実行環境用ファイルだけに対する書式や lint の指摘で止まる場合は、追跡対象と今回追加したファイルに絞って書式と lint を確認する。
型チェックと標準ビルドは `npm.cmd run typecheck` と `npm.cmd run build` で個別に実行する。
一括検証が止まった理由と、個別に確認した範囲・結果を記録する。

Windows で標準の Turbopack ビルドが `argon2` のジャンクション作成時にアクセス拒否となる場合は、`npm.cmd run check` と `npm.cmd run build -- --webpack` で切り分ける。
標準ビルド、Webpack での代替ビルド、GitHub Actions の結果は、それぞれの実行結果を報告する。

## VS Code のワークスペース設定

リポジトリのフォルダーを開くと、`.vscode/settings.json` の設定が適用される。
Prettier 拡張機能で保存時に整形し、改行コードを LF にそろえる。
明示的に保存すると、ESLint 拡張機能が自動修正し、JavaScript・TypeScript・TSX の import を VS Code が整理する。
TypeScript のバージョンを選ぶときは、`node_modules/typescript/lib` を参照するワークスペース版を使用する。
Tailwind CSS IntelliSense 拡張機能を使うと、`src/app/globals.css` を Tailwind CSS の言語モードで扱える。
SQL ファイルを整形する場合は、ワークスペース設定で指定した `ReneSaarsoo.sql-formatter-vsc` 拡張機能を PostgreSQL 方言で使用する。
PostgreSQL 拡張機能の Copilot 連携は、ワークスペース設定の `pgsql.copilot.enable` で無効にしている。
Git では [.gitattributes](../.gitattributes) に従い、対象のソースコード、設定、SQL、Markdown ファイルなどの改行コードを LF にそろえる。
