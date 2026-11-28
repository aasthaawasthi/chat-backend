-- Users and chat membership live in MySQL.
-- Messages, read receipts and last-seen pointers live in Firestore.

CREATE TABLE IF NOT EXISTS users (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chats (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type        ENUM('direct', 'group') NOT NULL DEFAULT 'direct',
  -- For direct chats: the two user IDs sorted and joined, e.g. '3_7'.
  -- UNIQUE makes "create or get" safe even if both users start a chat at the same time.
  -- NULL for group chats (MySQL allows many NULLs in a UNIQUE column).
  direct_key  VARCHAR(64) NULL UNIQUE,
  name        VARCHAR(100) NULL,          -- group chats only
  created_by  BIGINT UNSIGNED NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_chats_created_by FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS chat_members (
  chat_id     BIGINT UNSIGNED NOT NULL,
  user_id     BIGINT UNSIGNED NOT NULL,
  role        ENUM('admin', 'member') NOT NULL DEFAULT 'member',
  joined_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (chat_id, user_id),
  INDEX idx_chat_members_user (user_id),   -- for GET /user/:userId/chats
  CONSTRAINT fk_members_chat FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE,
  CONSTRAINT fk_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Sample users so the APIs can be tried straight away
INSERT INTO users (name) VALUES ('Alice'), ('Bob'), ('Charlie'), ('Diana');
