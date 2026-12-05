BEGIN;

CREATE TABLE IF NOT EXISTS accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    -- 検索と一意性制約の両方で、英字の大文字と小文字を区別する。
    username text COLLATE "C" NOT NULL UNIQUE CHECK (username ~ '^[A-Za-z0-9]{3,16}$'),
    category text NOT NULL CHECK (category IN ('a', 'b')),
    password_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at timestamptz NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '24 hours')
);

CREATE TABLE IF NOT EXISTS sessions (
    -- Cookie で受け取る値の SHA-256 ハッシュを、16 進数の文字列として保存する。
    token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at timestamptz NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '1 hour')
);

COMMIT;
