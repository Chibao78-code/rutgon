-- Bảng link rút gọn. Mã ngắn là khóa chính nên database chặn mã trùng kể cả khi 2 request đến cùng lúc.
CREATE TABLE links (
  code       text PRIMARY KEY CHECK (code ~ '^[A-Za-z0-9_-]{3,32}$'),
  url        text NOT NULL CHECK (char_length(url) <= 2048),
  clicks     bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX links_created_at_idx ON links (created_at DESC);
